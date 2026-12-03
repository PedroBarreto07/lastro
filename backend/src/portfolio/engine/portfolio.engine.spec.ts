import { parseDay } from '../../common/dates';
import { EngineTrade, holdingsTimeline, InsufficientPositionError, runPortfolioEngine } from './portfolio.engine';

let seq = 0;
const t = (
  side: 'BUY' | 'SELL',
  quantity: number,
  price: number,
  day: string,
  opts: Partial<EngineTrade> = {},
): EngineTrade => ({
  id: `t${++seq}`,
  ticker: 'PETR4',
  assetType: 'ACAO',
  sector: 'Energia',
  side,
  quantity,
  priceCents: Math.round(price * 100),
  feesCents: 0,
  tradedAt: parseDay(day),
  ...opts,
});

describe('Motor de carteira (preço médio)', () => {
  it('calcula preço médio incluindo taxas de corretagem', () => {
    const { positions } = runPortfolioEngine([
      t('BUY', 100, 30, '2026-01-05', { feesCents: 500 }),
      t('BUY', 100, 40, '2026-01-10', { feesCents: 500 }),
    ]);
    const p = positions.get('PETR4')!;
    expect(p.quantity).toBe(200);
    expect(p.costCents).toBe(700_000 + 1_000);
    expect(p.avgPriceCents).toBe(3505); // R$ 35,05
  });

  it('venda parcial realiza lucro contra o preço médio e não altera o médio', () => {
    const { positions, events } = runPortfolioEngine([
      t('BUY', 100, 30, '2026-01-05'),
      t('BUY', 100, 40, '2026-01-06'),
      t('SELL', 50, 50, '2026-02-02', { feesCents: 200 }),
    ]);
    const p = positions.get('PETR4')!;
    expect(p.quantity).toBe(150);
    expect(p.avgPriceCents).toBe(3500);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      kind: 'SWING',
      month: '2026-02',
      saleGrossCents: 250_000,
      costCents: 175_000,
      gainCents: 250_000 - 200 - 175_000,
    });
  });

  it('venda total zera custo e permite recomeçar com novo preço médio', () => {
    const { positions } = runPortfolioEngine([
      t('BUY', 10, 10, '2026-01-05'),
      t('SELL', 10, 12, '2026-01-06'),
      t('BUY', 10, 20, '2026-01-07'),
    ]);
    expect(positions.get('PETR4')).toMatchObject({ quantity: 10, avgPriceCents: 2000, realizedCents: 2000 });
  });

  it('separa day trade (mesmo dia) de operação comum', () => {
    const { events, positions } = runPortfolioEngine([
      t('BUY', 100, 20, '2026-03-02'),
      // no dia 03: compra 50 a 22 e vende 80 a 25 → 50 day trade + 30 comum
      t('BUY', 50, 22, '2026-03-03'),
      t('SELL', 80, 25, '2026-03-03'),
    ]);
    const day = events.find((e) => e.kind === 'DAY')!;
    const swing = events.find((e) => e.kind === 'SWING')!;
    expect(day).toMatchObject({ quantity: 50, gainCents: 50 * 300 });
    expect(swing).toMatchObject({ quantity: 30, gainCents: 30 * 500, saleGrossCents: 30 * 2500 });
    expect(positions.get('PETR4')!.quantity).toBe(70);
  });

  it('impede venda a descoberto', () => {
    expect(() =>
      runPortfolioEngine([t('BUY', 10, 10, '2026-01-05'), t('SELL', 11, 10, '2026-01-06')]),
    ).toThrow(InsufficientPositionError);
  });

  it('processa em ordem cronológica, independentemente da ordem de entrada', () => {
    const { positions } = runPortfolioEngine([t('SELL', 5, 15, '2026-01-10'), t('BUY', 10, 10, '2026-01-05')]);
    expect(positions.get('PETR4')!.quantity).toBe(5);
  });

  it('linha do tempo de quantidades por dia', () => {
    const tl = holdingsTimeline(
      [t('BUY', 10, 10, '2026-01-05'), t('SELL', 4, 10, '2026-01-07')],
      ['2026-01-04', '2026-01-05', '2026-01-08'].map(parseDay),
    );
    expect(tl.get('2026-01-04')!.get('PETR4')).toBeUndefined();
    expect(tl.get('2026-01-05')!.get('PETR4')).toBe(10);
    expect(tl.get('2026-01-08')!.get('PETR4')).toBe(6);
  });
});
