export type QuoteSource = 'SIMULATED' | 'BRAPI' | 'YAHOO' | 'SIMULATED_FALLBACK' | 'STALE';

export interface Quote {
  ticker: string;
  priceCents: number;
  prevCloseCents: number;
  changeCents: number;
  changePct: number; // ex.: 1.23 = +1,23%
  updatedAt: string; // ISO
  source: QuoteSource;
}

export interface DailyClose {
  day: string; // YYYY-MM-DD
  closeCents: number;
}

/** Períodos aceitos pelo gráfico profissional. */
export const CANDLE_RANGES = ['1d', '5d', '1mo', '6mo', 'ytd', '1y', '5y', 'max'] as const;
export type CandleRange = (typeof CANDLE_RANGES)[number];

export interface Candle {
  /** início do candle em segundos Unix (UTC) */
  t: number;
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
}

export interface CandleSeries {
  ticker: string;
  range: CandleRange;
  interval: string;
  intraday: boolean;
  /** primeiro pregão conhecido do ativo (YYYY-MM-DD), quando o provedor informa */
  firstTradeDay: string | null;
  candles: Candle[];
}

/** Resultado de busca/consulta de um ativo fora do catálogo local. */
export interface AssetProfile {
  ticker: string;
  name: string;
  sector: string;
  type: 'ACAO' | 'FII' | 'ETF';
}

export interface MarketDataProvider {
  readonly name: 'simulated' | 'brapi' | 'yahoo';
  quote(ticker: string): Promise<Quote>;
  /** várias cotações de uma vez (provedores com endpoint em lote) */
  quotes?(tickers: string[]): Promise<Quote[]>;
  /** fechamentos diários (dias úteis) entre from e to, inclusive */
  history(ticker: string, from: Date, to: Date): Promise<DailyClose[]>;
  candles?(ticker: string, range: CandleRange): Promise<CandleSeries>;
  /** busca ativos da B3 que não estão no catálogo local */
  search?(q: string): Promise<AssetProfile[]>;
  /** perfil de um ticker exato (para incluir no catálogo sob demanda) */
  lookup?(ticker: string): Promise<AssetProfile | null>;
}

export function buildQuote(
  ticker: string,
  priceCents: number,
  prevCloseCents: number,
  source: QuoteSource,
  updatedAt = new Date(),
): Quote {
  const changeCents = priceCents - prevCloseCents;
  return {
    ticker,
    priceCents,
    prevCloseCents,
    changeCents,
    changePct: prevCloseCents > 0 ? Math.round((changeCents / prevCloseCents) * 10_000) / 100 : 0,
    updatedAt: updatedAt.toISOString(),
    source,
  };
}

/** Agrega fechamentos diários em candles (usado pelo simulado e como fallback). */
export function candlesFromDaily(
  ticker: string,
  range: CandleRange,
  daily: DailyClose[],
  firstTradeDay: string | null,
): CandleSeries {
  const weekly = range === '5y' || range === 'max';
  const out: Candle[] = [];
  let prev = daily[0]?.closeCents ?? 0;
  for (const d of daily) {
    const t = Math.floor(Date.parse(`${d.day}T13:00:00Z`) / 1000);
    const o = prev;
    const c = d.closeCents;
    // pavio determinístico a partir dos próprios valores
    const wiggle = Math.max(1, Math.round(Math.abs(c - o) * 0.6 + c * 0.004));
    const candle: Candle = { t, o, h: Math.max(o, c) + wiggle, l: Math.max(1, Math.min(o, c) - wiggle), c, v: 0 };
    const last = out[out.length - 1];
    if (weekly && last && isoWeek(last.t) === isoWeek(t)) {
      last.h = Math.max(last.h, candle.h);
      last.l = Math.min(last.l, candle.l);
      last.c = c;
    } else out.push(candle);
    prev = c;
  }
  return { ticker, range, interval: weekly ? '1wk' : '1d', intraday: false, firstTradeDay, candles: out };
}

function isoWeek(t: number): number {
  // segunda-feira como início da semana
  return Math.floor((t / 86_400 + 3) / 7);
}
