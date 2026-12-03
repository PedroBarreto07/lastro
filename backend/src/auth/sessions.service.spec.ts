import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CryptoService } from '../common/crypto/crypto.service';
import { PrismaService } from '../prisma/prisma.service';
import { SessionsService } from './sessions.service';

describe('SessionsService (refresh token)', () => {
  let session: Record<string, jest.Mock>;
  let service: SessionsService;
  const future = new Date(Date.now() + 86_400_000);

  beforeEach(() => {
    session = {
      create: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
      findUnique: jest.fn(),
      findUniqueOrThrow: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      deleteMany: jest.fn(),
    };
    service = new SessionsService(
      { session } as unknown as PrismaService,
      { get: () => undefined } as unknown as ConfigService,
    );
  });

  it('guarda só o hash do refresh token, nunca o token', async () => {
    session.create.mockImplementation(({ data }) => Promise.resolve({ id: 's1', ...data }));
    const { refreshToken } = await service.create('u1');
    const data = session.create.mock.calls[0][0].data;
    expect(data.tokenHash).toBe(CryptoService.hashToken(refreshToken));
    expect(JSON.stringify(data)).not.toContain(refreshToken);
  });

  it('gira o token: o novo é diferente e o anterior vira prevTokenHash', async () => {
    session.findUnique.mockResolvedValueOnce({ id: 's1', userId: 'u1', revokedAt: null, expiresAt: future });
    session.findUniqueOrThrow.mockResolvedValue({ id: 's1', userId: 'u1' });
    const { refreshToken } = await service.rotate('token-antigo-aaaaaaaaaaaa');
    expect(refreshToken).not.toBe('token-antigo-aaaaaaaaaaaa');
    expect(session.updateMany.mock.calls[0][0].data.prevTokenHash).toBe(CryptoService.hashToken('token-antigo-aaaaaaaaaaaa'));
  });

  it('reuso de token já girado revoga a sessão inteira (roubo detectado)', async () => {
    session.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 's1', userId: 'u1', revokedAt: null, lastUsedAt: new Date(Date.now() - 60_000) });
    await expect(service.rotate('token-roubado-aaaaaaaaaaa')).rejects.toBeInstanceOf(UnauthorizedException);
    expect(session.update).toHaveBeenCalledWith(expect.objectContaining({ data: { revokedAt: expect.any(Date) } }));
  });

  it('duas abas renovando ao mesmo tempo não derrubam a sessão', async () => {
    session.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 's1', userId: 'u1', revokedAt: null, lastUsedAt: new Date() });
    await expect(service.rotate('token-da-outra-aba-aaaaa')).rejects.toBeInstanceOf(UnauthorizedException);
    expect(session.update).not.toHaveBeenCalled();
  });

  it('recusa sessão revogada ou expirada', async () => {
    session.findUnique.mockResolvedValueOnce({ id: 's1', userId: 'u1', revokedAt: new Date(), expiresAt: future });
    await expect(service.rotate('x'.repeat(30))).rejects.toBeInstanceOf(UnauthorizedException);
    session.findUnique.mockResolvedValueOnce({ id: 's1', userId: 'u1', revokedAt: null, expiresAt: new Date(0) });
    await expect(service.rotate('x'.repeat(30))).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('isActive confere dono, revogação e validade', async () => {
    session.findUnique.mockResolvedValueOnce({ userId: 'u1', revokedAt: null, expiresAt: future });
    await expect(service.isActive('s1', 'u1')).resolves.toBe(true);
    session.findUnique.mockResolvedValueOnce({ userId: 'u2', revokedAt: null, expiresAt: future });
    await expect(service.isActive('s1', 'u1')).resolves.toBe(false);
    session.findUnique.mockResolvedValueOnce(null);
    await expect(service.isActive('s1', 'u1')).resolves.toBe(false);
  });
});
