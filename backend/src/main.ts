import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import type { Server } from 'node:http';
import { AppModule } from './app.module';
import { CSRF_HEADER } from './auth/csrf.guard';
import { cacheControlFor, isApiPath, loadFrontend, shouldServeIndex } from './web/frontend';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: ['error', 'warn', 'log'],
  });
  const config = app.get(ConfigService);
  const logger = new Logger('Bootstrap');
  const isProd = config.get<string>('NODE_ENV') === 'production';
  const swaggerEnabled = config.get<string>('SWAGGER_ENABLED') === 'true' || (!isProd && config.get('SWAGGER_ENABLED') !== 'false');

  app.disable('x-powered-by');
  // IP real atrás de proxy reverso (rate limit por IP). Nunca "true": confiar em qualquer
  // X-Forwarded-For deixaria o atacante escolher o próprio IP e furar o limite.
  app.set('trust proxy', Number(config.get('TRUST_PROXY') ?? 0));
  app.useBodyParser('json', { limit: '64kb' }); // evita payloads gigantes (DoS)
  app.useBodyParser('urlencoded', { limit: '16kb', extended: false });

  // Headers de segurança. A API só serve JSON: CSP fechada (nada carrega, nada embute).
  const strict = helmet({
    contentSecurityPolicy: {
      useDefaults: false,
      directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"], baseUri: ["'none'"], formAction: ["'none'"] },
    },
    crossOriginResourcePolicy: { policy: 'same-site' },
    referrerPolicy: { policy: 'no-referrer' },
    strictTransportSecurity: { maxAge: 63_072_000, includeSubDomains: true, preload: true },
  });
  // Só a UI do Swagger precisa de scripts/estilos inline.
  const docs = helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
        frameAncestors: ["'none'"],
      },
    },
    referrerPolicy: { policy: 'no-referrer' },
  });
  // Front (frontend/dist) servido pelo mesmo processo, se o build existir.
  const web = loadFrontend();
  app.use((req: Request, res: Response, next: NextFunction) => {
    // Páginas do app: os mesmos headers/CSP do vite.config.ts (CSP com o hash do script inline).
    if (web && !isApiPath(req.path)) {
      for (const [name, value] of Object.entries(web.headers)) res.setHeader(name, value);
      res.setHeader('Cache-Control', cacheControlFor(req.path));
      return next();
    }
    const isDocs = req.path.startsWith('/api/docs');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()');
    // Dados financeiros e pessoais não devem ficar em cache de navegador, proxy ou CDN.
    if (!isDocs) {
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Pragma', 'no-cache');
    }
    (isDocs ? docs : strict)(req, res, next);
  });
  if (web) {
    // index: false → "/" também passa pelo fallback abaixo (mesmos headers, mesmo arquivo)
    app.useStaticAssets(web.dir, { index: false, dotfiles: 'ignore' });
    app.use((req: Request, res: Response, next: NextFunction) => {
      if (!shouldServeIndex(req.method, req.path)) return next();
      res.sendFile(web.indexHtml); // Cache-Control já definido acima (o send não sobrescreve)
    });
    logger.log(`🖥️  Front servido de ${web.dir}`);
  }

  const origins = (config.get<string>('FRONTEND_URL') ?? '')
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean);
  app.enableCors({
    origin: (origin, cb) => cb(null, !origin || origins.includes(origin)),
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', CSRF_HEADER],
    credentials: true, // cookie HttpOnly do refresh token (apenas para as origens acima)
    maxAge: 600,
  });

  app.setGlobalPrefix('api');

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // remove campos não declarados nos DTOs
      forbidNonWhitelisted: true, // e rejeita a requisição se vierem
      forbidUnknownValues: true,
      transform: true,
      stopAtFirstError: false,
      // não devolve o objeto/valor recebido nos erros (evita refletir dados sensíveis)
      validationError: { target: false, value: false },
    }),
  );

  if (swaggerEnabled) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('Lastro API')
      .setDescription(
        'Gestão de carteira de ações da B3: operações com preço médio, cotações em tempo real (SSE), ' +
          'apuração mensal de IR, alertas de preço e distribuição de aportes por metas.\n\n' +
          'Valores monetários em **centavos** (inteiros). Nome, e-mail, notas e teses são cifrados com AES-256-GCM.\n\n' +
          `As rotas /api/auth exigem o header \`${CSRF_HEADER}: lastro\`.\n\n` +
          '1. Faça login em **POST /api/auth/login** (demo@lastro.dev / Demo@2026) ou crie uma conta\n' +
          '2. Clique em **Authorize** e cole o `accessToken` (válido por 15 min; renove em /api/auth/refresh).',
      )
      .setVersion('1.0.0')
      .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }, 'JWT')
      .build();
    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, document, {
      customSiteTitle: 'Lastro — API Docs',
      // não guarda o token no localStorage do navegador
      swaggerOptions: { persistAuthorization: false },
    });
  }

  app.enableShutdownHooks();
  const port = config.get<number>('PORT') ?? 3000;
  await app.listen(port);

  // Anti-slowloris: limita o tempo para receber headers/corpo. O SSE não é afetado
  // (o limite vale para a requisição chegar, não para a resposta).
  const server = app.getHttpServer() as Server;
  server.headersTimeout = 20_000;
  server.requestTimeout = 30_000;
  server.keepAliveTimeout = 5_000;

  logger.log(`🚀 API em http://localhost:${port}/api`);
  if (swaggerEnabled) logger.log(`📚 Swagger em http://localhost:${port}/api/docs`);
}

void bootstrap();
