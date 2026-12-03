import { BadRequestException, ConflictException, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CryptoService } from '../common/crypto/crypto.service';
import { addDays, dayKey, todayB3 } from '../common/dates';
import { AssetsService } from '../market/assets.service';
import { PrismaService } from '../prisma/prisma.service';
import { TradesService } from './trades.service';

const PETR = { id: 1, ticker: 'PETR4', name: 'Petrobras PN', sector: 'Energia', type: 'ACAO', basePriceCents: 3650 };

/** último dia útil antes de hoje */
function lastWeekday(): Date {
  let d = addDays(todayB3(), -1);
  while ([0, 6].includes(d.getUTCDay())) d = addDays(d, -1);
  return d;
}

describe('TradesService', () => {
  const crypto = new CryptoService({ getOrThrow: () => 'c'.repeat(64) } as unknown as ConfigService);
  let prisma: { trade: Record<string, jest.Mock> };
  let service: TradesService;
  const existingBuy = {
    id: 'b1',
    userId: 'u1',
    assetId: 1,
    side: 'BUY',
    quantity: 100,
    priceCents: 3000,
    feesCents: 0,
    tradedAt: addDays(lastWeekday(), -7),
    noteCipher: null,
    noteIv: null,
    noteAuthTag: null,
    createdAt: new Date(),
    asset: PETR,
  };

  beforeEach(() => {
    prisma = {
      trade: {
        findMany: jest.fn().mockResolvedValue([existingBuy]),
        findFirst: jest.fn(),
        create: jest.fn().mockImplementation(({ data }) => Promise.resolve({ id: 'n1', createdAt: new Date(), ...data, asset: PETR })),
        delete: jest.fn(),
      },
    };
    const assets = { byTicker: jest.fn().mockResolvedValue(PETR) } as unknown as AssetsService;
    service = new TradesService(prisma as unknown as PrismaService, crypto, assets);
  });

  const base = { ticker: 'PETR4', priceCents: 3500, tradedAt: dayKey(lastWeekday()) };

  it('registra venda dentro da posição e cifra a nota', async () => {
    const dto = await service.create('u1', { ...base, side: 'SELL', quantity: 40, note: 'realizando lucro' });
    const data = prisma.trade.create.mock.calls[0][0].data;
    expect(data.noteCipher).toBeDefined();
    expect(data.noteCipher).not.toContain('realizando');
    expect(crypto.decrypt({ ciphertext: data.noteCipher, iv: data.noteIv, authTag: data.noteAuthTag }, 'u1')).toBe(
      'realizando lucro',
    );
    expect(dto).toMatchObject({ side: 'SELL', quantity: 40, totalCents: 140_000, hasNote: true });
    expect(dto.note).toBeUndefined();
  });

  it('bloqueia venda maior que a posição (422)', async () => {
    await expect(service.create('u1', { ...base, side: 'SELL', quantity: 101 })).rejects.toBeInstanceOf(
      UnprocessableEntityException,
    );
    expect(prisma.trade.create).not.toHaveBeenCalled();
  });

  it('bloqueia data futura e fim de semana (400)', async () => {
    await expect(
      service.create('u1', { ...base, side: 'BUY', quantity: 1, tradedAt: dayKey(addDays(todayB3(), 3)) }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.create('u1', { ...base, side: 'BUY', quantity: 1, tradedAt: '2026-11-29' })).rejects.toThrow(
      /sábados e domingos/,
    );
  });

  it('impede excluir uma compra que sustenta uma venda posterior (409)', async () => {
    const sell = { ...existingBuy, id: 's1', side: 'SELL', quantity: 50, tradedAt: lastWeekday() };
    prisma.trade.findMany.mockResolvedValue([existingBuy, sell]);
    prisma.trade.findFirst.mockResolvedValue(existingBuy);
    await expect(service.remove('u1', 'b1')).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.trade.delete).not.toHaveBeenCalled();
  });

  it('não encontra operação de outro usuário (404, anti-IDOR)', async () => {
    prisma.trade.findFirst.mockResolvedValue(null);
    await expect(service.findOne('intruso', 'b1')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.trade.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'b1', userId: 'intruso' } }));
  });
});
