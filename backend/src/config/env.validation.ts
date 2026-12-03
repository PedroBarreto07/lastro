import { plainToInstance, Transform } from 'class-transformer';
import {
  IsIn,
  IsOptional,
  IsInt,
  IsString,
  Matches,
  Max,
  Min,
  MinLength,
  validateSync,
} from 'class-validator';

const toOptionalInt = ({ value }: { value: unknown }) =>
  value === undefined || value === '' ? undefined : Number(value);

/**
 * Valida as variáveis de ambiente na inicialização (fail-fast).
 * Se algo estiver errado, a API nem sobe — evitando rodar com segredos fracos.
 */
export class EnvironmentVariables {
  @IsIn(['development', 'production', 'test'])
  NODE_ENV: 'development' | 'production' | 'test' = 'development';

  @Transform(({ value }) => Number(value))
  @IsInt()
  PORT = 3000;

  @IsString()
  DATABASE_URL: string;

  @IsString()
  FRONTEND_URL = 'http://localhost:5173';

  @IsString()
  @MinLength(32, { message: 'JWT_SECRET precisa ter pelo menos 32 caracteres' })
  JWT_SECRET: string;

  /** Validade do access token. Curta de propósito: a sessão é mantida pelo refresh token. */
  @IsString()
  @Matches(/^\d{1,4}[smh]$/, { message: 'JWT_EXPIRES_IN deve ser como 15m, 900s ou 1h' })
  JWT_EXPIRES_IN = '15m';

  @IsOptional()
  @Transform(toOptionalInt)
  @IsInt()
  @Min(1)
  @Max(90)
  REFRESH_TOKEN_TTL_DAYS?: number;

  @Matches(/^[0-9a-fA-F]{64}$/, {
    message: 'ENCRYPTION_KEY precisa ter exatamente 64 caracteres hexadecimais (32 bytes)',
  })
  ENCRYPTION_KEY: string;

  /** Custo do scrypt (N = 2^SCRYPT_LOG_N). 15 = 32 MiB por hash. */
  @IsOptional()
  @Transform(toOptionalInt)
  @IsInt()
  @Min(14)
  @Max(18)
  SCRYPT_LOG_N?: number;

  /** Mantido por compatibilidade (hashes bcrypt antigos ainda são aceitos e migrados no login). */
  @IsOptional()
  @Transform(toOptionalInt)
  @IsInt()
  @Min(10)
  @Max(15)
  BCRYPT_ROUNDS?: number;

  /** Nº de proxies reversos confiáveis à frente da API (para o IP real no rate limit). 0 = nenhum. */
  @IsOptional()
  @Transform(toOptionalInt)
  @IsInt()
  @Min(0)
  @Max(5)
  TRUST_PROXY?: number;

  /** Swagger fica desligado em produção, a menos que SWAGGER_ENABLED=true. */
  @IsOptional()
  @IsIn(['true', 'false'])
  SWAGGER_ENABLED?: 'true' | 'false';

  @IsIn(['simulated', 'yahoo', 'brapi'])
  MARKET_DATA_PROVIDER: 'simulated' | 'yahoo' | 'brapi' = 'simulated';

  @IsOptional()
  @IsString()
  BRAPI_TOKEN?: string;

  @IsOptional()
  @Transform(toOptionalInt)
  @IsInt()
  @Min(500)
  @Max(600_000)
  MARKET_TICK_MS?: number;
}

/** Entropia aproximada (bits) pela variedade de caracteres — pega segredos tipo "aaaa…" ou "1234…". */
function distinctChars(s: string): number {
  return new Set(s).size;
}

export function validateEnv(config: Record<string, unknown>): EnvironmentVariables {
  const validated = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: false,
  });
  const errors = validateSync(validated, { skipMissingProperties: false });
  if (errors.length > 0) {
    const details = errors
      .map((e) => `  • ${e.property}: ${Object.values(e.constraints ?? {}).join(', ')}`)
      .join('\n');
    throw new Error(`Configuração de ambiente inválida:\n${details}`);
  }

  const problems: string[] = [];
  const isTest = validated.NODE_ENV === 'test';
  const isProd = validated.NODE_ENV === 'production';

  if (!isTest) {
    if (distinctChars(validated.ENCRYPTION_KEY.toLowerCase()) < 10) {
      problems.push('ENCRYPTION_KEY parece um valor de exemplo/previsível — gere com crypto.randomBytes(32)');
    }
    if (distinctChars(validated.JWT_SECRET) < 12 || /troque|change.?me|secret|segredo/i.test(validated.JWT_SECRET)) {
      problems.push('JWT_SECRET parece um valor de exemplo/previsível — gere com crypto.randomBytes(48)');
    }
    if (validated.JWT_SECRET.toLowerCase().includes(validated.ENCRYPTION_KEY.toLowerCase().slice(0, 16))) {
      problems.push('JWT_SECRET e ENCRYPTION_KEY devem ser segredos independentes');
    }
  }

  if (isProd) {
    const origins = validated.FRONTEND_URL.split(',').map((o) => o.trim());
    for (const o of origins) {
      if (o === '*' || !/^https:\/\/[^\s/]+$/.test(o)) {
        problems.push(`FRONTEND_URL em produção deve listar origens HTTPS exatas (recebido "${o}")`);
      }
    }
    if (validated.JWT_SECRET.length < 48) problems.push('JWT_SECRET em produção precisa de pelo menos 48 caracteres');
  }

  if (problems.length) {
    throw new Error(`Configuração de ambiente insegura:\n${problems.map((p) => `  • ${p}`).join('\n')}`);
  }
  return validated;
}
