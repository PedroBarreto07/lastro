import { b3Fees, buyReserve, requiredOpeningDeposit, tradeCashFlow } from './cash';

describe('regras de caixa', () => {
  it('cobra 0,03% de emolumentos, com mínimo de 1 centavo', () => {
    expect(b3Fees(1_000_000)).toBe(300); // R$ 10.000 → R$ 3,00
    expect(b3Fees(100)).toBe(1);
    expect(b3Fees(0)).toBe(0);
  });

  it('compra tira valor + taxas do caixa; venda devolve valor − taxas', () => {
    expect(tradeCashFlow({ side: 'BUY', quantity: 100, priceCents: 3_000, feesCents: 90 })).toBe(-300_090);
    expect(tradeCashFlow({ side: 'SELL', quantity: 100, priceCents: 3_000, feesCents: 90 })).toBe(299_910);
  });

  it('reserva da compra limitada inclui as taxas estimadas', () => {
    expect(buyReserve(100, 3_000)).toBe(300_000 + 90);
  });

  it('calcula o depósito inicial mínimo para o caixa nunca ficar negativo', () => {
    const d = (s: string) => new Date(`${s}T00:00:00Z`);
    expect(
      requiredOpeningDeposit([
        { at: d('2025-01-02'), amountCents: -50_000 },
        { at: d('2025-02-03'), amountCents: 20_000 },
        { at: d('2025-03-03'), amountCents: -40_000 },
      ]),
    ).toBe(70_000);
    expect(requiredOpeningDeposit([{ at: d('2025-01-02'), amountCents: 10_000 }])).toBe(0);
    expect(requiredOpeningDeposit([])).toBe(0);
  });
});
