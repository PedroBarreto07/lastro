import { UnprocessableEntityException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Subject } from 'rxjs';
import { AccountService } from '../account/account.service';
import { CryptoService } from '../common/crypto/crypto.service';
import { AssetsService } from '../market/assets.service';
import { MarketService } from '../market/market.service';
import { EngineTrade } from '../portfolio/engine/portfolio.engine';
import { TradesService } from '../portfolio/trades.service';
import { PrismaService } from '../prisma/prisma.service';
import { OrdersService } from './orders.service';

const PETR = { id: 1, ticker: 'PETR4', name: 'Petrobras PN', sector: 'Energia', type: 'ACAO', basePriceCents: 4000 };
const quote = (priceCents: number) => ({
  ticker: 'PETR4',
  priceCents,
  prevCloseCents: priceCents,
  changeCents: 0,
  changePct: 0,
  updatedAt: new Date().toISOString(),
  source: 'SIMULATED' as const,
});

const buy = (quantity: number): EngineTrade => ({
  id: 't1',
  ticker: 'PETR4',
  assetType: 'ACAO',
  sector: 'Energia',
  side: 'BUY',
  quantity,
  priceCents: 3_000,
  feesCents: 0,
  tradedAt: new Date('2026-01-05T00:00:00Z'),
});

describe('OrdersService', () => {
  let prisma: {
    order: Record<string, jest.Mock>;
    trade: Record<string, jest.Mock>;
    $transaction: jest.Mock;
  };
  let account: { balance: jest.Mock };
  let trades: { engineTrades: jest.Mock };
  let market: { quote: jest.Mock; quoteMap: jest.Mock; ticks$: Subject<number> };
  let service: OrdersService;

  beforeEach(() => {
    const created = (data: Record<string, unknown>) => ({ id: 'o1', createdAt: new Date(), filledAt: null, rejectReason: null, ...data, asset: PETR });
    prisma = {
      order: {
        create: jest.fn().mockImplementation(({ data }: { data: Record<string, unknown> }) => Promise.resolve(created(data))),
        update: jest.fn().mockImplementation(({ data }: { data: Record<string, unknown> }) => Promise.resolve(created(data))),
        aggregate: jest.fn().mockResolvedValue({ _sum: { quantity: 0 } }),
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn(),
        updateMany: jest.fn(),
      },
      trade: { create: jest.fn().mockResolvedValue({ id: 'trade1' }) },
      $transaction: jest.fn(),
    };
    prisma.$transaction.mockImplementation((fn: (tx: unknown) => unknown) => fn(prisma));
    account = { balance: jest.fn().mockResolvedValue({ availableCents: 1_000_000, cashCents: 1_000_000, reservedCents: 0 }) };
    trades = { engineTrades: jest.fn().mockResolvedValue([buy(100)]) };
    market = { quote: jest.fn().mockResolvedValue(quote(4_000)), quoteMap: jest.fn(), ticks$: new Subject() };
    const assets = { byTicker: jest.fn().mockResolvedValue(PETR) } as unknown as AssetsService;
    const crypto = new CryptoService({ getOrThrow: () => 'c'.repeat(64) } as unknown as ConfigService);
    service = new OrdersService(
      prisma as unknown as PrismaService,
      assets,
      market as unknown as MarketService,
      account as unknown as AccountService,
      trades as unknown as TradesService,
      crypto,
    );
  });

  const order = { ticker: 'PETR4', type: 'MARKET' as const };

  it('executa compra a mercado pela cotação atual, com taxas da B3', async () => {
    const dto = await service.place('u1', { ...order, side: 'BUY', quantity: 100 });
    expect(dto).toMatchObject({ status: 'FILLED', filledPriceCents: 4_000, feesCents: 120, totalCents: 400_120 });
    expect(prisma.trade.create.mock.calls[0][0].data).toMatchObject({ side: 'BUY', quantity: 100, priceCents: 4_000, feesCents: 120 });
  });

  it('recusa compra sem saldo (422) e não grava nada', async () => {
    account.balance.mockResolvedValue({ availableCents: 100_000, cashCents: 100_000, reservedCents: 0 });
    await expect(service.place('u1', { ...order, side: 'BUY', quantity: 100 })).rejects.toBeInstanceOf(
      UnprocessableEntityException,
    );
    expect(prisma.trade.create).not.toHaveBeenCalled();
  });

  it('recusa venda de ativo que o usuário não tem', async () => {
    trades.engineTrades.mockResolvedValue([]);
    await expect(service.place('u1', { ...order, side: 'SELL', quantity: 1 })).rejects.toThrow(/não tem PETR4/);
  });

  it('recusa venda acima da posição livre (ações já reservadas em ordem aberta)', async () => {
    prisma.order.aggregate.mockResolvedValue({ _sum: { quantity: 60 } });
    await expect(service.place('u1', { ...order, side: 'SELL', quantity: 50 })).rejects.toThrow(/40 PETR4 disponíveis/);
  });

  it('ordem limitada fora do preço fica aberta e não gera operação', async () => {
    const dto = await service.place('u1', { ...order, type: 'LIMIT', side: 'BUY', quantity: 100, limitPriceCents: 3_800 });
    expect(dto.status).toBe('PENDING');
    expect(prisma.trade.create).not.toHaveBeenCalled();
  });

  it('ordem limitada que já cruza o preço executa na hora pelo preço atual (melhor)', async () => {
    const dto = await service.place('u1', { ...order, type: 'LIMIT', side: 'BUY', quantity: 10, limitPriceCents: 4_200 });
    expect(dto).toMatchObject({ status: 'FILLED', filledPriceCents: 4_000, type: 'LIMIT' });
  });

  it('casa ordem aberta quando o preço atinge o limite e avisa pelo stream', async () => {
    const pending = {
      id: 'p1',
      userId: 'u1',
      assetId: 1,
      side: 'BUY',
      type: 'LIMIT',
      quantity: 100,
      limitPriceCents: 3_900,
      status: 'PENDING',
      feesCents: 117,
      asset: PETR,
    };
    prisma.order.findMany.mockResolvedValue([pending]);
    prisma.order.findFirst.mockResolvedValue(pending);
    market.quoteMap.mockResolvedValue(new Map([['PETR4', quote(3_890)]]));
    // o saldo disponível já desconta a reserva da própria ordem
    account.balance.mockResolvedValue({ availableCents: 0, cashCents: 390_117, reservedCents: 390_117 });
    const events: unknown[] = [];
    service.events$.subscribe((e) => events.push(e));

    await service.matchPending();

    expect(prisma.order.update.mock.calls[0][0].data).toMatchObject({ status: 'FILLED', filledPriceCents: 3_890 });
    expect(events).toHaveLength(1);
  });
});
