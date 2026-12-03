import { computeRebalance } from './rebalance';

describe('Distribuição de aporte por metas', () => {
  const holdings = [
    { sector: 'Financeiro', valueCents: 600_000 },
    { sector: 'Energia', valueCents: 400_000 },
  ];
  const targets = [
    { sector: 'Financeiro', targetBps: 4000 },
    { sector: 'Energia', targetBps: 4000 },
    { sector: 'Utilidade Pública', targetBps: 2000 },
  ];

  it('direciona o aporte para os setores abaixo da meta, somando exatamente o aporte', () => {
    const r = computeRebalance(holdings, targets, 500_000);
    const by = Object.fromEntries(r.rows.map((x) => [x.sector, x]));
    // total após = 1.5M; metas: Fin 600k, Ene 600k, Util 300k
    expect(by['Financeiro'].suggestedCents).toBe(0);
    expect(by['Energia'].suggestedCents).toBe(200_000);
    expect(by['Utilidade Pública'].suggestedCents).toBe(300_000);
    expect(r.rows.reduce((a, x) => a + x.suggestedCents, 0)).toBe(500_000);
  });

  it('com aporte menor que as lacunas, divide proporcionalmente', () => {
    const r = computeRebalance(holdings, targets, 100_000);
    const by = Object.fromEntries(r.rows.map((x) => [x.sector, x.suggestedCents]));
    expect(by['Energia'] + by['Utilidade Pública']).toBe(100_000);
    expect(by['Utilidade Pública']).toBeGreaterThan(by['Energia']);
  });

  it('nunca sugere valores negativos (não vende)', () => {
    const r = computeRebalance(holdings, [{ sector: 'Energia', targetBps: 10000 }], 50_000);
    expect(r.rows.every((x) => x.suggestedCents >= 0)).toBe(true);
  });

  it('calcula pesos atuais em basis points', () => {
    const r = computeRebalance(holdings, targets, 0);
    expect(r.rows.find((x) => x.sector === 'Financeiro')!.currentBps).toBe(6000);
  });
});
