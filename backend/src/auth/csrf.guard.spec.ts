import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CsrfGuard } from './csrf.guard';

const guard = new CsrfGuard({ get: () => 'http://localhost:5173, https://app.lastro.dev' } as unknown as ConfigService);
const ctx = (headers: Record<string, string>) =>
  ({ switchToHttp: () => ({ getRequest: () => ({ headers }) }) }) as unknown as ExecutionContext;

describe('CsrfGuard', () => {
  it('aceita o header anti-CSRF vindo de uma origem permitida', () => {
    expect(guard.canActivate(ctx({ 'x-requested-with': 'lastro', origin: 'https://app.lastro.dev' }))).toBe(true);
  });

  it('aceita clientes sem Origin (curl, testes) desde que mandem o header', () => {
    expect(guard.canActivate(ctx({ 'x-requested-with': 'lastro' }))).toBe(true);
  });

  it('bloqueia requisição sem o header (formulário de outro site)', () => {
    expect(() => guard.canActivate(ctx({ origin: 'http://localhost:5173' }))).toThrow(ForbiddenException);
  });

  it('bloqueia origem desconhecida, Origin "null" e Referer de outro site', () => {
    expect(() => guard.canActivate(ctx({ 'x-requested-with': 'lastro', origin: 'https://evil.example' }))).toThrow(ForbiddenException);
    expect(() => guard.canActivate(ctx({ 'x-requested-with': 'lastro', origin: 'null' }))).toThrow(ForbiddenException);
    expect(() =>
      guard.canActivate(ctx({ 'x-requested-with': 'lastro', referer: 'https://evil.example/pagina' })),
    ).toThrow(ForbiddenException);
  });
});
