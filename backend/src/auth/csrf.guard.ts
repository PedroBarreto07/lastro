import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';

export const CSRF_HEADER = 'x-requested-with';
export const CSRF_HEADER_VALUE = 'lastro';

/**
 * Defesa CSRF para as rotas que usam o cookie de sessão (refresh/logout), em camadas:
 *  1. SameSite=Strict no cookie;
 *  2. header customizado obrigatório — formulários e <img> de outro site não conseguem enviá-lo,
 *     e fetch cross-origin com ele dispara preflight, barrado pelo CORS;
 *  3. Origin/Referer, quando presentes, precisam estar na lista de origens permitidas.
 */
@Injectable()
export class CsrfGuard implements CanActivate {
  private readonly allowed: Set<string>;

  constructor(config: ConfigService) {
    this.allowed = new Set(
      (config.get<string>('FRONTEND_URL') ?? '')
        .split(',')
        .map((o) => o.trim().replace(/\/$/, ''))
        .filter(Boolean),
    );
  }

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    if (req.headers[CSRF_HEADER] !== CSRF_HEADER_VALUE) {
      throw new ForbiddenException('Requisição bloqueada (CSRF)');
    }
    const origin = req.headers.origin ?? this.originOf(req.headers.referer);
    if (origin !== undefined && !this.allowed.has(origin)) {
      throw new ForbiddenException('Origem não permitida');
    }
    return true;
  }

  private originOf(referer?: string): string | undefined {
    if (!referer) return undefined;
    try {
      return new URL(referer).origin;
    } catch {
      return 'null';
    }
  }
}
