import { ConflictException, HttpException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';
import { LoginAttemptsService } from './login-attempts.service';
import { PasswordService } from './password.service';
import { SessionsService } from './sessions.service';

describe('AuthService', () => {
  const user = {
    id: 'u1',
    emailHash: 'h',
    emailEnc: 'v1.x.y.z',
    nameEnc: 'v1.x.y.z',
    passwordHash: 'hash',
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  const dto = { id: 'u1', name: 'Ana', email: 'ana@x.dev', createdAt: user.createdAt };

  let users: Record<string, jest.Mock>;
  let passwords: Record<string, jest.Mock>;
  let sessions: Record<string, jest.Mock>;
  let attempts: Record<string, jest.Mock>;
  let jwt: { signAsync: jest.Mock };
  let service: AuthService;

  beforeEach(() => {
    users = {
      findByEmail: jest.fn(),
      findById: jest.fn(),
      create: jest.fn(),
      emailHash: jest.fn().mockReturnValue('email-hash'),
      toDto: jest.fn().mockReturnValue(dto),
      updatePasswordHash: jest.fn(),
    };
    passwords = {
      hash: jest.fn().mockResolvedValue('hashed'),
      verify: jest.fn(),
      needsRehash: jest.fn().mockReturnValue(false),
    };
    sessions = {
      create: jest.fn().mockResolvedValue({ session: { id: 's1', userId: 'u1' }, refreshToken: 'rt-1' }),
      rotate: jest.fn(),
      revokeByToken: jest.fn(),
      revokeAll: jest.fn().mockResolvedValue(2),
    };
    attempts = {
      assertNotLocked: jest.fn(),
      registerFailure: jest.fn(),
      reset: jest.fn(),
      prune: jest.fn().mockResolvedValue(undefined),
    };
    jwt = { signAsync: jest.fn().mockResolvedValue('jwt.token.here') };
    service = new AuthService(
      users as unknown as UsersService,
      passwords as unknown as PasswordService,
      jwt as unknown as JwtService,
      { get: () => '15m' } as unknown as ConfigService,
      sessions as unknown as SessionsService,
      attempts as unknown as LoginAttemptsService,
    );
  });

  it('cadastra usuário com senha em hash, abre sessão e não expõe o hash', async () => {
    users.findByEmail.mockResolvedValue(null);
    users.create.mockResolvedValue(user);
    const res = await service.register({ name: 'Ana', email: 'ana@x.dev', password: 'Carteira@2026' });
    expect(passwords.hash).toHaveBeenCalledWith('Carteira@2026');
    expect(users.create).toHaveBeenCalledWith(expect.objectContaining({ passwordHash: 'hashed' }));
    expect(res.body.accessToken).toBe('jwt.token.here');
    expect(res.refreshToken).toBe('rt-1');
    expect(res.body.user).not.toHaveProperty('passwordHash');
  });

  it('não coloca dados pessoais no JWT (só id do usuário e da sessão)', async () => {
    users.findByEmail.mockResolvedValue(user);
    passwords.verify.mockResolvedValue(true);
    await service.login({ email: 'ana@x.dev', password: 'ok' });
    expect(jwt.signAsync).toHaveBeenCalledWith({ sub: 'u1', sid: 's1' });
  });

  it('impede cadastro duplicado (409)', async () => {
    users.findByEmail.mockResolvedValue(user);
    await expect(
      service.register({ name: 'Ana', email: 'ana@x.dev', password: 'Carteira@2026' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('faz login com credenciais válidas e zera o contador de falhas', async () => {
    users.findByEmail.mockResolvedValue(user);
    passwords.verify.mockResolvedValue(true);
    await expect(service.login({ email: 'ana@x.dev', password: 'ok' })).resolves.toMatchObject({
      body: { tokenType: 'Bearer' },
    });
    expect(attempts.reset).toHaveBeenCalledWith('email-hash');
  });

  it('regrava o hash da senha quando o algoritmo é antigo (bcrypt → scrypt)', async () => {
    users.findByEmail.mockResolvedValue(user);
    passwords.verify.mockResolvedValue(true);
    passwords.needsRehash.mockReturnValue(true);
    await service.login({ email: 'ana@x.dev', password: 'ok' });
    expect(users.updatePasswordHash).toHaveBeenCalledWith('u1', 'hashed');
  });

  it('rejeita senha errada com mensagem genérica e conta a falha', async () => {
    users.findByEmail.mockResolvedValue(user);
    passwords.verify.mockResolvedValue(false);
    await expect(service.login({ email: 'ana@x.dev', password: 'x' })).rejects.toThrow(
      new UnauthorizedException('E-mail ou senha incorretos'),
    );
    expect(attempts.registerFailure).toHaveBeenCalledWith('email-hash');
  });

  it('ainda executa a verificação de hash quando o e-mail não existe (anti-timing)', async () => {
    users.findByEmail.mockResolvedValue(null);
    passwords.verify.mockResolvedValue(false);
    await expect(service.login({ email: 'nao@existe.dev', password: 'x' })).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(passwords.verify).toHaveBeenCalledTimes(1);
    expect(attempts.registerFailure).toHaveBeenCalled();
  });

  it('não verifica a senha enquanto o e-mail está bloqueado', async () => {
    attempts.assertNotLocked.mockRejectedValue(new HttpException('bloqueado', 429));
    await expect(service.login({ email: 'ana@x.dev', password: 'ok' })).rejects.toBeInstanceOf(HttpException);
    expect(passwords.verify).not.toHaveBeenCalled();
  });

  it('refresh sem cookie retorna 401', async () => {
    await expect(service.refresh(undefined)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('refresh gira o token e emite novo access token', async () => {
    sessions.rotate.mockResolvedValue({ session: { id: 's1', userId: 'u1' }, refreshToken: 'rt-2' });
    users.findById.mockResolvedValue(user);
    const res = await service.refresh('rt-1');
    expect(res.refreshToken).toBe('rt-2');
    expect(res.body.accessToken).toBe('jwt.token.here');
  });
});
