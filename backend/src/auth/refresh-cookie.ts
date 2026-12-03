import type { Request, Response } from 'express';

export const REFRESH_COOKIE = 'lastro_rt';
/** O cookie só viaja para as rotas de sessão — nunca para o resto da API. */
const COOKIE_PATH = '/api/auth';

/** Lê um cookie do header (sem dependência de cookie-parser). */
export function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.cookie;
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    if (part.slice(0, idx).trim() === name) {
      const value = part.slice(idx + 1).trim();
      // tokens são base64url: qualquer outra coisa é descartada
      return /^[A-Za-z0-9_-]{20,128}$/.test(value) ? value : undefined;
    }
  }
  return undefined;
}

/**
 * HttpOnly: JavaScript (e portanto um XSS) não lê o token.
 * SameSite=Strict: o navegador não o envia em requisições vindas de outros sites (CSRF).
 * Secure em produção: só trafega por HTTPS. Prefixo __Host- exige Secure + Path=/, por isso não é usado.
 */
export function setRefreshCookie(res: Response, token: string, maxAgeSeconds: number, secure: boolean): void {
  res.cookie(REFRESH_COOKIE, token, {
    httpOnly: true,
    secure,
    sameSite: 'strict',
    path: COOKIE_PATH,
    maxAge: maxAgeSeconds * 1000,
  });
}

export function clearRefreshCookie(res: Response, secure: boolean): void {
  res.clearCookie(REFRESH_COOKIE, { httpOnly: true, secure, sameSite: 'strict', path: COOKIE_PATH });
}
