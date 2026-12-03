import type { RealizedEvent } from '../portfolio/engine/portfolio.engine';
import { computeTaxReport, STOCK_EXEMPTION_CENTS } from './tax.engine';

const ev = (month: string, gainReais: number, saleReais: number, over: Partial<RealizedEvent> = {}): RealizedEvent => ({
  day: `${month}-10`,
  month,
  ticker: 'VALE3',
  assetType: 'ACAO',
  kind: 'SWING',
  quantity: 100,
  saleGrossCents: Math.round(saleReais * 100),
  costCents: Math.round((saleReais - gainReais) * 100),
  gainCents: Math.round(gainReais * 100),
  ...over,
});

describe('Motor de IR — renda variável', () => {
  it('isenta ganho com ações quando vendas do mês ≤ R$ 20 mil', () => {
    const { months } = computeTaxReport([ev('2026-01', 5_000, 20_000)]);
    expect(months[0]).toMatchObject({ exempt: true, exemptGainCents: 500_000, darfCents: 0, status: 'EXEMPT' });
  });

  it('tributa TODO o ganho a 15% quando vendas passam de R$ 20 mil', () => {
    const { months } = computeTaxReport([ev('2026-02', 10_000, 25_000)]);
    expect(months[0].exempt).toBe(false);
    expect(months[0].buckets.common.taxCents).toBe(150_000);
    expect(months[0]).toMatchObject({ darfCents: 150_000, dueDate: '2026-03-31', status: 'DARF' });
  });

  it('limite é sobre VENDAS, não sobre lucro (R$ 20.000,01 já tributa)', () => {
    const { months } = computeTaxReport([ev('2026-02', 100, STOCK_EXEMPTION_CENTS / 100 + 0.01)]);
    expect(months[0].exempt).toBe(false);
    expect(months[0].buckets.common.taxCents).toBe(1_500);
  });

  it('acumula prejuízo (inclusive em mês isento) e compensa só ganho tributável', () => {
    const { months, carry } = computeTaxReport([
      ev('2026-01', -4_000, 10_000), // prejuízo em mês isento → acumula
      ev('2026-02', 3_000, 15_000), // ganho isento → NÃO consome prejuízo
      ev('2026-03', 10_000, 30_000), // tributável → compensa os 4 mil
    ]);
    expect(months[0]).toMatchObject({ status: 'LOSS' });
    expect(months[1].buckets.common.carryOutCents).toBe(400_000);
    expect(months[1].status).toBe('EXEMPT');
    expect(months[2].buckets.common).toMatchObject({ compensatedCents: 400_000, baseCents: 600_000, taxCents: 90_000 });
    expect(carry.common).toBe(0);
  });

  it('day trade: 20%, sem isenção, e prejuízo não compensa operação comum', () => {
    const { months } = computeTaxReport([
      ev('2026-04', -1_000, 5_000, { kind: 'DAY' }),
      ev('2026-05', 2_000, 30_000), // comum tributável — não usa prejuízo de day trade
      ev('2026-06', 3_000, 4_000, { kind: 'DAY' }), // day trade usa o próprio prejuízo
    ]);
    expect(months[1].buckets.common.taxCents).toBe(30_000);
    expect(months[1].buckets.day.carryOutCents).toBe(100_000);
    expect(months[2].buckets.day).toMatchObject({ compensatedCents: 100_000, baseCents: 200_000, taxCents: 40_000 });
  });

  it('FII: 20% sem isenção, mesmo com vendas pequenas', () => {
    const { months } = computeTaxReport([ev('2026-07', 500, 3_000, { assetType: 'FII', ticker: 'HGLG11' })]);
    expect(months[0].buckets.fii.taxCents).toBe(10_000);
    expect(months[0].exempt).toBe(false);
  });

  it('ETF não tem isenção de R$ 20 mil', () => {
    const { months } = computeTaxReport([ev('2026-08', 1_000, 5_000, { assetType: 'ETF', ticker: 'BOVA11' })]);
    expect(months[0].buckets.common.taxCents).toBe(15_000);
  });

  it('DARF abaixo de R$ 10 é acumulado para o mês seguinte', () => {
    const { months } = computeTaxReport([
      ev('2026-09', 40, 500, { assetType: 'ETF' }), // 15% de 40 = R$ 6
      ev('2026-10', 40, 500, { assetType: 'ETF' }), // + R$ 6 = R$ 12 → paga
    ]);
    expect(months[0]).toMatchObject({ status: 'BELOW_MINIMUM', darfCents: 0, deferredOutCents: 600 });
    expect(months[1]).toMatchObject({ status: 'DARF', deferredInCents: 600, darfCents: 1_200 });
  });

  it('isenção considera só ações: venda de ETF não conta para o limite', () => {
    const { months } = computeTaxReport([
      ev('2026-11', 2_000, 15_000),
      ev('2026-11', 100, 10_000, { assetType: 'ETF', ticker: 'BOVA11' }),
    ]);
    expect(months[0]).toMatchObject({ stockSwingSalesCents: 1_500_000, exempt: true, exemptGainCents: 200_000 });
    expect(months[0].buckets.common.taxCents).toBe(1_500); // só o ETF
  });
});
