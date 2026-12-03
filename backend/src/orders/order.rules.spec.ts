import { checkOrder, isMarketable, maxAffordable } from './order.rules';

const base = { ticker: 'PETR4', priceCents: 4_000, availableCents: 0, heldQuantity: 0, reservedQuantity: 0 };

describe('checkOrder', () => {
  it('aceita compra que cabe no saldo, somando 0,03% de taxas', () => {
    const v = checkOrder({ ...base, side: 'BUY', quantity: 100, availableCents: 400_120 });
    expect(v).toEqual({ ok: true, grossCents: 400_000, feesCents: 120, totalCents: 400_120 });
  });

  it('recusa compra acima do saldo e informa quanto daria para comprar', () => {
    const v = checkOrder({ ...base, side: 'BUY', quantity: 100, availableCents: 400_000 });
    expect(v.ok).toBe(false);
    if (!v.ok) {
      expect(v.code).toBe('INSUFFICIENT_FUNDS');
      expect(v.message).toMatch(/Saldo insuficiente/);
      expect(v.limit).toBe(99);
    }
  });

  it('recusa venda de ativo que o usuário não tem (sem venda a descoberto)', () => {
    const v = checkOrder({ ...base, side: 'SELL', quantity: 1 });
    expect(v).toMatchObject({ ok: false, code: 'NO_POSITION' });
  });

  it('recusa venda maior que a posição livre, descontando ordens de venda abertas', () => {
    const v = checkOrder({ ...base, side: 'SELL', quantity: 80, heldQuantity: 100, reservedQuantity: 30 });
    expect(v).toMatchObject({ ok: false, code: 'INSUFFICIENT_SHARES', limit: 70 });
    if (!v.ok) expect(v.message).toContain('30 já em ordens de venda abertas');
  });

  it('aceita venda dentro da posição e devolve o líquido (valor − taxas)', () => {
    const v = checkOrder({ ...base, side: 'SELL', quantity: 100, heldQuantity: 100 });
    expect(v).toEqual({ ok: true, grossCents: 400_000, feesCents: 120, totalCents: 399_880 });
  });
});

describe('helpers', () => {
  it('maxAffordable considera as taxas', () => {
    expect(maxAffordable(400_120, 4_000)).toBe(100);
    expect(maxAffordable(400_119, 4_000)).toBe(99);
    expect(maxAffordable(0, 4_000)).toBe(0);
  });

  it('isMarketable: compra limitada acima do preço e venda abaixo executam na hora', () => {
    expect(isMarketable('BUY', 4_100, 4_000)).toBe(true);
    expect(isMarketable('BUY', 3_900, 4_000)).toBe(false);
    expect(isMarketable('SELL', 3_900, 4_000)).toBe(true);
    expect(isMarketable('SELL', 4_100, 4_000)).toBe(false);
  });
});
