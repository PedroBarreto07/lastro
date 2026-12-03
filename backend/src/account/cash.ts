/**
 * Regras puras de caixa da corretora simulada (centavos inteiros).
 * Saldo = depósitos − saques − compras (valor + taxas) + vendas (valor − taxas).
 */

/** Emolumentos + taxa de liquidação da B3 ≈ 0,03% do volume. Corretagem: zero. */
export const B3_FEE_BPS = 3;

export function b3Fees(grossCents: number): number {
  if (grossCents <= 0) return 0;
  return Math.max(1, Math.round((grossCents * B3_FEE_BPS) / 10_000));
}

export interface CashTrade {
  side: 'BUY' | 'SELL';
  quantity: number;
  priceCents: number;
  feesCents: number;
}

/** Efeito de uma operação no caixa (negativo = saída). */
export function tradeCashFlow(t: CashTrade): number {
  const gross = t.priceCents * t.quantity;
  return t.side === 'BUY' ? -(gross + t.feesCents) : gross - t.feesCents;
}

/** Quanto uma ordem limitada de compra pendente reserva do saldo. */
export function buyReserve(quantity: number, limitPriceCents: number): number {
  const gross = quantity * limitPriceCents;
  return gross + b3Fees(gross);
}

export interface DatedFlow {
  at: Date;
  amountCents: number;
}

/**
 * Menor depósito inicial que mantém o caixa ≥ 0 em toda a história.
 * Usado para migrar contas antigas (operações registradas antes de existir saldo).
 */
export function requiredOpeningDeposit(flows: DatedFlow[]): number {
  let running = 0;
  let lowest = 0;
  for (const f of [...flows].sort((a, b) => a.at.getTime() - b.at.getTime() || b.amountCents - a.amountCents)) {
    running += f.amountCents;
    lowest = Math.min(lowest, running);
  }
  return lowest === 0 ? 0 : -lowest;
}
