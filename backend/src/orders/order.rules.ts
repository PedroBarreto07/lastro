/**
 * Regras puras de aceitação de ordens da corretora simulada.
 * O servidor é a fonte da verdade: a boleta do front faz a mesma conta só para avisar antes.
 */
import { b3Fees } from '../account/cash';

export type OrderSide = 'BUY' | 'SELL';
export type OrderType = 'MARKET' | 'LIMIT';

export interface OrderCheck {
  ticker: string;
  side: OrderSide;
  quantity: number;
  /** preço de execução (mercado) ou preço limite (ordem pendente) */
  priceCents: number;
  /** saldo disponível = em conta − reservado por outras ordens de compra */
  availableCents: number;
  /** quantidade do ativo em carteira */
  heldQuantity: number;
  /** quantidade já comprometida em outras ordens de venda abertas do mesmo ativo */
  reservedQuantity: number;
}

export type OrderVerdict =
  | { ok: true; grossCents: number; feesCents: number; totalCents: number }
  | { ok: false; code: 'INSUFFICIENT_FUNDS' | 'NO_POSITION' | 'INSUFFICIENT_SHARES'; message: string; limit: number };

const brl = (cents: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100).replace(/ /g, ' ');
const int = (n: number) => n.toLocaleString('pt-BR');

export function checkOrder(o: OrderCheck): OrderVerdict {
  const grossCents = o.priceCents * o.quantity;
  const feesCents = b3Fees(grossCents);

  if (o.side === 'BUY') {
    const totalCents = grossCents + feesCents;
    if (totalCents > o.availableCents) {
      return {
        ok: false,
        code: 'INSUFFICIENT_FUNDS',
        message: `Saldo insuficiente: a ordem custa ${brl(totalCents)} e você tem ${brl(Math.max(0, o.availableCents))} disponível.`,
        limit: maxAffordable(o.availableCents, o.priceCents),
      };
    }
    return { ok: true, grossCents, feesCents, totalCents };
  }

  const free = o.heldQuantity - o.reservedQuantity;
  if (o.heldQuantity <= 0) {
    return {
      ok: false,
      code: 'NO_POSITION',
      message: `Você não tem ${o.ticker} em carteira. Venda a descoberto não é permitida.`,
      limit: 0,
    };
  }
  if (o.quantity > free) {
    const reserved = o.reservedQuantity > 0 ? ` (${int(o.reservedQuantity)} já em ordens de venda abertas)` : '';
    return {
      ok: false,
      code: 'INSUFFICIENT_SHARES',
      message: `Você tem ${int(Math.max(0, free))} ${o.ticker} disponíveis para venda${reserved} e tentou vender ${int(o.quantity)}.`,
      limit: Math.max(0, free),
    };
  }
  return { ok: true, grossCents, feesCents, totalCents: grossCents - feesCents };
}

/** Maior quantidade que cabe no saldo, já contando as taxas. */
export function maxAffordable(availableCents: number, priceCents: number): number {
  if (priceCents <= 0 || availableCents <= 0) return 0;
  let q = Math.floor(availableCents / priceCents);
  while (q > 0 && q * priceCents + b3Fees(q * priceCents) > availableCents) q--;
  return q;
}

/** Uma ordem limitada já "cruza" o preço atual (executa na hora, com preço igual ou melhor)? */
export function isMarketable(side: OrderSide, limitCents: number, priceCents: number): boolean {
  return side === 'BUY' ? priceCents <= limitCents : priceCents >= limitCents;
}
