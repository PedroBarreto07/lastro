/**
 * Motor de carteira — funções puras, sem I/O.
 *
 * Método do PREÇO MÉDIO (padrão da Receita Federal):
 *  - Compras somam quantidade e custo (preço × qtd + taxas).
 *  - Vendas realizam lucro/prejuízo contra o preço médio; o preço médio não muda na venda.
 *  - Day trade: no mesmo dia e ativo, a quantidade comprada E vendida é casada entre si
 *    (custo médio das compras do dia × preço médio das vendas do dia) e apurada à parte.
 *    O que sobra de compras entra na posição; o que sobra de vendas é operação comum.
 *
 * Todos os valores em CENTAVOS (inteiros).
 */
import { dayKey, monthKey } from '../../common/dates';

export type Side = 'BUY' | 'SELL';
export type AssetType = 'ACAO' | 'FII' | 'ETF';
export type OperationKind = 'SWING' | 'DAY';

export interface EngineTrade {
  id: string;
  ticker: string;
  assetType: AssetType;
  sector: string;
  side: Side;
  quantity: number;
  priceCents: number;
  feesCents: number;
  tradedAt: Date;
}

export interface PositionState {
  ticker: string;
  assetType: AssetType;
  sector: string;
  quantity: number;
  costCents: number;
  avgPriceCents: number;
  realizedCents: number;
}

export interface RealizedEvent {
  day: string; // YYYY-MM-DD
  month: string; // YYYY-MM
  ticker: string;
  assetType: AssetType;
  kind: OperationKind;
  quantity: number;
  /** valor bruto de venda (preço × qtd) — base da regra dos R$ 20 mil */
  saleGrossCents: number;
  costCents: number;
  /** resultado líquido (venda − taxas − custo) */
  gainCents: number;
}

export class InsufficientPositionError extends Error {
  constructor(
    public readonly ticker: string,
    public readonly day: string,
    public readonly available: number,
    public readonly requested: number,
  ) {
    super(
      `Venda de ${requested} ${ticker} em ${day} excede a posição disponível (${available}). ` +
        'Venda a descoberto não é suportada.',
    );
    this.name = 'InsufficientPositionError';
  }
}

const prorate = (total: number, part: number, whole: number) =>
  whole === 0 ? 0 : Math.round((total * part) / whole);

export interface EngineResult {
  positions: Map<string, PositionState>;
  events: RealizedEvent[];
}

export function runPortfolioEngine(trades: EngineTrade[]): EngineResult {
  const positions = new Map<string, PositionState>();
  const events: RealizedEvent[] = [];

  // Agrupa por dia → ativo (ordem cronológica)
  const byDay = new Map<string, Map<string, EngineTrade[]>>();
  for (const t of [...trades].sort((a, b) => a.tradedAt.getTime() - b.tradedAt.getTime())) {
    const day = dayKey(t.tradedAt);
    const tickers = byDay.get(day) ?? new Map<string, EngineTrade[]>();
    const list = tickers.get(t.ticker) ?? [];
    list.push(t);
    tickers.set(t.ticker, list);
    byDay.set(day, tickers);
  }

  for (const [day, tickers] of byDay) {
    for (const [ticker, list] of tickers) {
      const first = list[0];
      const pos =
        positions.get(ticker) ??
        ({
          ticker,
          assetType: first.assetType,
          sector: first.sector,
          quantity: 0,
          costCents: 0,
          avgPriceCents: 0,
          realizedCents: 0,
        } satisfies PositionState);

      let bq = 0,
        bCost = 0,
        sq = 0,
        sGross = 0,
        sFees = 0;
      for (const t of list) {
        if (t.side === 'BUY') {
          bq += t.quantity;
          bCost += t.priceCents * t.quantity + t.feesCents;
        } else {
          sq += t.quantity;
          sGross += t.priceCents * t.quantity;
          sFees += t.feesCents;
        }
      }
      const sNet = sGross - sFees;
      const month = day.slice(0, 7);

      // 1) Day trade: casa compras e vendas do mesmo dia
      const matched = Math.min(bq, sq);
      let matchedBuyCost = 0,
        matchedSaleGross = 0,
        matchedSaleNet = 0;
      if (matched > 0) {
        matchedBuyCost = prorate(bCost, matched, bq);
        matchedSaleGross = prorate(sGross, matched, sq);
        matchedSaleNet = prorate(sNet, matched, sq);
        const gain = matchedSaleNet - matchedBuyCost;
        pos.realizedCents += gain;
        events.push({
          day,
          month,
          ticker,
          assetType: pos.assetType,
          kind: 'DAY',
          quantity: matched,
          saleGrossCents: matchedSaleGross,
          costCents: matchedBuyCost,
          gainCents: gain,
        });
      }

      // 2) Sobra de compras → entra na posição
      const remBuy = bq - matched;
      if (remBuy > 0) {
        pos.quantity += remBuy;
        pos.costCents += bCost - matchedBuyCost;
      }

      // 3) Sobra de vendas → operação comum contra o preço médio
      const remSell = sq - matched;
      if (remSell > 0) {
        if (remSell > pos.quantity) {
          throw new InsufficientPositionError(ticker, day, pos.quantity, remSell);
        }
        const costOut = prorate(pos.costCents, remSell, pos.quantity);
        const saleGross = sGross - matchedSaleGross;
        const gain = sNet - matchedSaleNet - costOut;
        pos.quantity -= remSell;
        pos.costCents -= costOut;
        pos.realizedCents += gain;
        events.push({
          day,
          month,
          ticker,
          assetType: pos.assetType,
          kind: 'SWING',
          quantity: remSell,
          saleGrossCents: saleGross,
          costCents: costOut,
          gainCents: gain,
        });
      }

      if (pos.quantity === 0) pos.costCents = 0;
      pos.avgPriceCents = pos.quantity > 0 ? Math.round(pos.costCents / pos.quantity) : 0;
      positions.set(ticker, pos);
    }
  }

  return { positions, events };
}

/** Quantidade de cada ativo ao FIM de cada dia informado (para a série de patrimônio). */
export function holdingsTimeline(trades: EngineTrade[], days: Date[]): Map<string, Map<string, number>> {
  const sorted = [...trades].sort((a, b) => a.tradedAt.getTime() - b.tradedAt.getTime());
  const out = new Map<string, Map<string, number>>();
  const qty = new Map<string, number>();
  let i = 0;
  for (const day of days) {
    while (i < sorted.length && sorted[i].tradedAt.getTime() <= day.getTime()) {
      const t = sorted[i];
      qty.set(t.ticker, (qty.get(t.ticker) ?? 0) + (t.side === 'BUY' ? t.quantity : -t.quantity));
      i++;
    }
    out.set(dayKey(day), new Map(qty));
  }
  return out;
}

/** Capital líquido investido até cada dia (compras − valor de vendas). */
export function investedTimeline(trades: EngineTrade[], days: Date[]): Map<string, number> {
  const sorted = [...trades].sort((a, b) => a.tradedAt.getTime() - b.tradedAt.getTime());
  const out = new Map<string, number>();
  let invested = 0;
  let i = 0;
  for (const day of days) {
    while (i < sorted.length && sorted[i].tradedAt.getTime() <= day.getTime()) {
      const t = sorted[i];
      const value = t.priceCents * t.quantity;
      invested += t.side === 'BUY' ? value + t.feesCents : -(value - t.feesCents);
      i++;
    }
    out.set(dayKey(day), invested);
  }
  return out;
}

export { monthKey };
