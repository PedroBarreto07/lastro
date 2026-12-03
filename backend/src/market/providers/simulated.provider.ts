import { addDays, dayKey, isWeekday, parseDay, todayB3 } from '../../common/dates';
import { CATALOG, CatalogAsset, INDEXES } from '../catalog';
import {
  buildQuote,
  Candle,
  CandleRange,
  CandleSeries,
  candlesFromDaily,
  DailyClose,
  MarketDataProvider,
  Quote,
} from './market-provider';

/** PRNG determinístico (mulberry32) — mesma semente, mesma série, sempre. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function gaussian(rand: () => number): number {
  const u = Math.max(rand(), 1e-12);
  const v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

const VOL: Record<CatalogAsset['type'], number> = { ACAO: 0.017, FII: 0.007, ETF: 0.01 };
export const SIM_START = parseDay('2023-01-02');

/** Índices entram no simulado como pseudo-ativos (volatilidade de ETF). */
const SIM_UNIVERSE: CatalogAsset[] = [
  ...CATALOG,
  ...INDEXES.map((i) => ({ ticker: i.ticker, name: i.name, sector: '', type: 'ETF' as const, basePriceCents: i.basePriceCents })),
];

const RANGE_DAYS: Record<CandleRange, number> = { '1d': 1, '5d': 7, '1mo': 31, '6mo': 183, ytd: 0, '1y': 366, '5y': 1830, max: 100_000 };

/**
 * Provedor SIMULADO: funciona offline e é determinístico.
 * - Histórico diário: passeio aleatório com reversão à média em torno do preço de referência,
 *   gerado a partir de uma semente por ticker (o passado nunca muda).
 * - Intraday: preço "vivo" que oscila a cada tick a partir do fechamento anterior.
 */
export class SimulatedMarketProvider implements MarketDataProvider {
  readonly name = 'simulated' as const;
  private readonly series = new Map<string, Map<string, number>>();
  private readonly live = new Map<string, number>();
  private readonly liveRand = mulberry32(Date.now() & 0xffffffff);

  constructor(private readonly catalog: CatalogAsset[] = SIM_UNIVERSE) {}

  has(ticker: string): boolean {
    return this.catalog.some((c) => c.ticker === ticker);
  }

  private asset(ticker: string): CatalogAsset {
    const a = this.catalog.find((c) => c.ticker === ticker);
    if (!a) throw new Error(`Ticker desconhecido: ${ticker}`);
    return a;
  }

  /** Série diária até `until` (memoizada e estendida sob demanda). */
  private dailySeries(ticker: string, until: Date): Map<string, number> {
    const existing = this.series.get(ticker);
    const lastKey = existing ? [...existing.keys()].pop() : undefined;
    if (existing && lastKey && lastKey >= dayKey(until)) return existing;

    const a = this.asset(ticker);
    const rand = mulberry32(hash(ticker));
    const out = new Map<string, number>();
    let logDev = 0;
    for (let d = SIM_START; d <= until; d = addDays(d, 1)) {
      if (!isWeekday(d)) continue;
      // reversão à média mantém o preço numa faixa plausível
      logDev = logDev * 0.985 + gaussian(rand) * VOL[a.type] + 0.0002;
      out.set(dayKey(d), Math.max(1, Math.round(a.basePriceCents * Math.exp(logDev))));
    }
    this.series.set(ticker, out);
    return out;
  }

  closeOn(ticker: string, day: Date): number {
    const s = this.dailySeries(ticker, day);
    for (let d = day; d >= SIM_START; d = addDays(d, -1)) {
      const v = s.get(dayKey(d));
      if (v !== undefined) return v;
    }
    return this.asset(ticker).basePriceCents;
  }

  private previousClose(ticker: string): number {
    return this.closeOn(ticker, addDays(todayB3(), -1));
  }

  async quote(ticker: string): Promise<Quote> {
    const prev = this.previousClose(ticker);
    const price = this.live.get(ticker) ?? prev;
    return buildQuote(ticker, price, prev, 'SIMULATED');
  }

  /** Avança o preço vivo de todos os tickers um passo. */
  tick(tickers: string[]): void {
    for (const t of tickers) {
      const a = this.asset(t);
      const prev = this.previousClose(t);
      const current = this.live.get(t) ?? prev;
      const drift = Math.log(prev / current) * 0.02; // puxa de volta ao fechamento anterior
      const shock = gaussian(this.liveRand) * VOL[a.type] * 0.12;
      this.live.set(t, Math.max(1, Math.round(current * Math.exp(drift + shock))));
    }
  }

  async history(ticker: string, from: Date, to: Date): Promise<DailyClose[]> {
    const s = this.dailySeries(ticker, to);
    const out: DailyClose[] = [];
    for (let d = from; d <= to; d = addDays(d, 1)) {
      const v = s.get(dayKey(d));
      if (v !== undefined) out.push({ day: dayKey(d), closeCents: v });
    }
    // o "hoje" usa o preço vivo
    const todayKey = dayKey(todayB3());
    if (dayKey(to) >= todayKey && this.live.has(ticker) && isWeekday(todayB3())) {
      const last = out[out.length - 1];
      if (last?.day === todayKey) last.closeCents = this.live.get(ticker)!;
    }
    return out;
  }

  async candles(ticker: string, range: CandleRange): Promise<CandleSeries> {
    const today = todayB3();
    if (range === '1d') return { ...(await this.intraday(ticker)), range };
    const from =
      range === 'ytd'
        ? parseDay(`${dayKey(today).slice(0, 4)}-01-01`)
        : new Date(Math.max(SIM_START.getTime(), addDays(today, -RANGE_DAYS[range]).getTime()));
    return candlesFromDaily(ticker, range, await this.history(ticker, from, today), dayKey(SIM_START));
  }

  /** Pregão de hoje em candles de 5 min, do fechamento anterior até o preço vivo. */
  private async intraday(ticker: string): Promise<CandleSeries> {
    const { priceCents, prevCloseCents } = await this.quote(ticker);
    const today = dayKey(todayB3());
    const rand = mulberry32(hash(`${ticker}:${today}`));
    const open = Date.parse(`${today}T13:00:00Z`) / 1000; // 10:00 em São Paulo
    const elapsed = Math.floor((Date.now() / 1000 - open) / 300);
    const n = Math.max(12, Math.min(84, elapsed));
    const out: Candle[] = [];
    let last = prevCloseCents;
    for (let i = 0; i < n; i++) {
      // ponte browniana: termina exatamente no preço vivo
      const target = prevCloseCents + ((priceCents - prevCloseCents) * (i + 1)) / n;
      const c = Math.max(1, Math.round(target + gaussian(rand) * prevCloseCents * 0.0012));
      const wig = Math.max(1, Math.round(prevCloseCents * 0.0008 * rand()));
      out.push({ t: open + i * 300, o: last, h: Math.max(last, c) + wig, l: Math.max(1, Math.min(last, c) - wig), c, v: Math.round(5_000 + rand() * 40_000) });
      last = c;
    }
    const tail = out[out.length - 1];
    tail.c = priceCents;
    tail.h = Math.max(tail.h, priceCents);
    tail.l = Math.min(tail.l, priceCents);
    return { ticker, range: '1d', interval: '5m', intraday: true, firstTradeDay: dayKey(SIM_START), candles: out };
  }
}
