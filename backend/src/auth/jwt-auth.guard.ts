import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import type { AuthUser } from '../common/decorators/current-user.decorator';
import { SessionsService } from './sessions.service';

interface JwtPayload {
  sub: string;
  sid: string;
}

/**
 * Valida `Authorization: Bearer <jwt>` (assinatura HS256, emissor, audiência, expiração)
 * e confere no banco se a sessão do token continua ativa — logout e "sair de todos os
 * dispositivos" invalidam o access token na hora.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly sessions: SessionsService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const header = request.headers.authorization;
    const match = typeof header === 'string' ? /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/.exec(header) : null;
    if (!match) throw new UnauthorizedException('Token de acesso ausente');
    let payload: JwtPayload;
    try {
      payload = await this.jwt.verifyAsync<JwtPayload>(match[1], { algorithms: ['HS256'] });
    } catch {
      throw new UnauthorizedException('Token inválido ou expirado');
    }
    if (typeof payload.sub !== 'string' || typeof payload.sid !== 'string') {
      throw new UnauthorizedException('Token inválido ou expirado');
    }
    if (!(await this.sessions.isActive(payload.sid, payload.sub))) {
      throw new UnauthorizedException('Sessão encerrada. Entre novamente.');
    }
    request.user = { id: payload.sub, sessionId: payload.sid };
    return true;
  }
}
