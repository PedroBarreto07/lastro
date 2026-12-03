import { Logger } from '@nestjs/common';
import { dayKey } from '../../common/dates';
import { INDEXES, inferAssetType, sectorFromYahoo, TICKER_RE } from '../catalog';
import {
  AssetProfile,
  buildQuote,
  Candle,
  CandleRange,
  CandleSeries,
  DailyClose,
  MarketDataProvider,
  Quote,
} from './market-provider';
import { SimulatedMarketProvider } from './simulated.provider';

const toCents = (v: number) => Math.round(v * 100);

interface ChartMeta {
  symbol: string;
  regularMarketPrice?: number;
  chartPreviousClose?: number;
  previousClose?: number;
  regularMarketTime?: number;
  firstTradeDate?: number;
  longName?: string;
  shortName?: string;
  instrumentType?: string;
}

interface ChartResult {
  meta: ChartMeta;
  timestamp?: number[];
  indicators: {
    quote: { open: (number | null)[]; high: (number | null)[]; low: (number | null)[]; close: (number | null)[]; volume: (number | null)[] }[];
  };
}

interface SearchQuote {
  symbol: string;
  exchange?: string;
  quoteType?: string;
  shortname?: string;
  longname?: string;
  sector?: string;
}

/** Intervalo de cada período: granularidade suficiente sem estourar o número de pontos. */
const INTERVAL: Record<CandleRange, string> = {
  '1d': '5m',
  '5d': '15m',
  '1mo': '1h',
  '6mo': '1d',
  ytd: '1d',
  '1y': '1d',
  '5y': '1d',
  // diário desde o primeiro pregão: dá para dar zoom em qualquer dia da história
  max: '1d',
};

/**
 * Cotações e histórico REAIS da B3 via Yahoo Finance (endpoints públicos, sem token).
 *  - cotações em lote (spark), com ~15 min de atraso, cacheadas por `quoteTtlMs`
 *  - histórico completo desde a estreia do ativo na bolsa (range=max)
 *  - busca de qualquer ação, FII ou ETF listado em São Paulo
 * É uma API não oficial: se falhar, os ativos do catálogo caem para o simulado
 * e os demais usam a última cotação válida (fonte STALE).
 */
export class YahooMarketProvider implements MarketDataProvider {
  readonly name = 'yahoo' as const;
  private readonly logger = new Logger('YahooProvider');
  private readonly quoteCache = new Map<string, { at: number; quote: Quote }>();
  private readonly lastGood = new Map<string, Quote>();
  private readonly chartCache = new Map<string, { at: number; data: ChartResult }>();
  private readonly profileCache = new Map<string, AssetProfile | null>();
  private readonly inflight = new Map<string, Promise<unknown>>();

  constructor(
    private readonly fallback: SimulatedMarketProvider,
    private readonly quoteTtlMs = 15_000,
    private readonly baseUrl = 'https://query1.finance.yahoo.com',
    private readonly searchUrl = 'https://query2.finance.yahoo.com',
  ) {}

  /** PETR4 → PETR4.SA ; IBOV → ^BVSP */
  static symbol(ticker: string): string {
    return INDEXES.find((i) => i.ticker === ticker)?.yahoo ?? `${ticker}.SA`;
  }

  static ticker(symbol: string): string {
    return INDEXES.find((i) => i.yahoo === symbol)?.ticker ?? symbol.replace(/\.SA$/, '');
  }

  /** Deduplica requisições idênticas em andamento (vários streams pedindo o mesmo ticker). */
  private async getJson<T>(url: string): Promise<T> {
    const running = this.inflight.get(url);
    if (running) return running as Promise<T>;
    const p = (async () => {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; LastroSimulator/1.0)', Accept: 'application/json' },
        signal: AbortSignal.timeout(9_000),
      });
      if (!res.ok) throw new Error(`Yahoo respondeu ${res.status}`);
      return (await res.json()) as T;
    })();
    this.inflight.set(url, p);
    try {
      return await p;
    } finally {
      this.inflight.delete(url);
    }
  }

  private async chart(ticker: string, query: string, ttlMs: number): Promise<ChartResult> {
    const url = `${this.baseUrl}/v8/finance/chart/${encodeURIComponent(YahooMarketProvider.symbol(ticker))}?${query}`;
    const cached = this.chartCache.get(url);
    if (cached && Date.now() - cached.at < ttlMs) return cached.data;
    const body = await this.getJson<{ chart: { result?: ChartResult[]; error?: { description?: string } } }>(url);
    const result = body.chart.result?.[0];
    if (!result) throw new Error(body.chart.error?.description ?? 'sem dados');
    this.chartCache.set(url, { at: Date.now(), data: result });
    if (this.chartCache.size > 500) this.chartCache.delete(this.chartCache.keys().next().value as string);
    return result;
  }

  private fromMeta(ticker: string, meta: ChartMeta): Quote | null {
    if (typeof meta.regularMarketPrice !== 'number') return null;
    const prev = meta.chartPreviousClose ?? meta.previousClose ?? meta.regularMarketPrice;
    return buildQuote(
      ticker,
      toCents(meta.regularMarketPrice),
      toCents(prev),
      'YAHOO',
      meta.regularMarketTime ? new Date(meta.regularMarketTime * 1000) : new Date(),
    );
  }

  private async degrade(ticker: string, err: unknown): Promise<Quote> {
    const stale = this.lastGood.get(ticker);
    if (stale) return { ...stale, source: 'STALE' };
    if (this.fallback.has(ticker)) return { ...(await this.fallback.quote(ticker)), source: 'SIMULATED_FALLBACK' };
    throw new Error(`Cotação de ${ticker} indisponível: ${(err as Error).message}`);
  }

  async quote(ticker: string): Promise<Quote> {
    const [q] = await this.quotes([ticker]);
    if (!q) throw new Error(`Cotação de ${ticker} indisponível`);
    return q;
  }

  /** Cotações em lote pelo endpoint spark (até 20 símbolos por chamada). */
  async quotes(tickers: string[]): Promise<Quote[]> {
    const now = Date.now();
    const fresh = new Map<string, Quote>();
    const missing: string[] = [];
    for (const t of new Set(tickers)) {
      const c = this.quoteCache.get(t);
      if (c && now - c.at < this.quoteTtlMs) fresh.set(t, c.quote);
      else missing.push(t);
    }
    for (let i = 0; i < missing.length; i += 20) {
      const chunk = missing.slice(i, i + 20);
      const symbols = chunk.map(YahooMarketProvider.symbol).map(encodeURIComponent).join(',');
      try {
        const body = await this.getJson<{ spark: { result?: { symbol: string; response?: { meta: ChartMeta }[] }[] } }>(
          `${this.baseUrl}/v7/finance/spark?symbols=${symbols}&range=1d&interval=5m`,
        );
        for (const r of body.spark.result ?? []) {
          const meta = r.response?.[0]?.meta;
          const t = YahooMarketProvider.ticker(r.symbol);
          const q = meta ? this.fromMeta(t, meta) : null;
          if (q) {
            fresh.set(t, q);
            this.quoteCache.set(t, { at: Date.now(), quote: q });
            this.lastGood.set(t, q);
          }
        }
      } catch (err) {
        this.logger.warn(`Falha no lote de cotações (${chunk.join(',')}): ${(err as Error).message}`);
      }
      for (const t of chunk) {
        if (fresh.has(t)) continue;
        try {
          fresh.set(t, await this.degrade(t, new Error('sem cotação no lote')));
        } catch {
          /* ticker sem cotação: fica de fora */
        }
      }
    }
    return tickers.map((t) => fresh.get(t)).filter((q): q is Quote => !!q);
  }

  async history(ticker: string, from: Date, to: Date): Promise<DailyClose[]> {
    try {
      // janela alinhada ao dia para reaproveitar o cache entre chamadas
      const p1 = Math.floor(from.getTime() / 1000) - 86_400 * 3;
      const p2 = Math.floor(to.getTime() / 1000) + 86_400;
      const r = await this.chart(ticker, `period1=${p1}&period2=${p2}&interval=1d`, 30 * 60_000);
      const closes = r.indicators.quote[0]?.close ?? [];
      const out: DailyClose[] = [];
      const fromKey = dayKey(from);
      const toKey = dayKey(to);
      (r.timestamp ?? []).forEach((ts, i) => {
        const c = closes[i];
        if (c === null || c === undefined) return;
        const day = dayKey(new Date((ts - 3 * 3600) * 1000)); // horário de Brasília
        if (day < fromKey || day > toKey) return;
        const point = { day, closeCents: toCents(c) };
        if (out[out.length - 1]?.day === day) out[out.length - 1] = point;
        else out.push(point);
      });
      if (out.length === 0) throw new Error('histórico vazio');
      return out;
    } catch (err) {
      if (this.fallback.has(ticker)) return this.fallback.history(ticker, from, to);
      this.logger.warn(`Histórico de ${ticker} indisponível: ${(err as Error).message}`);
      return [];
    }
  }

  async candles(ticker: string, range: CandleRange): Promise<CandleSeries> {
    const interval = INTERVAL[range];
    const intraday = /m$|h$/.test(interval);
    const ttl = intraday ? 60_000 : range === 'max' || range === '5y' ? 6 * 3600_000 : 30 * 60_000;
    // range=max no Yahoo rebaixa para candles mensais; period1=0 mantém a granularidade pedida
    // (period2 arredondado a 10 min para a URL — e o cache — ficarem estáveis)
    const window = range === 'max' ? `period1=0&period2=${Math.floor(Date.now() / 600_000) * 600}` : `range=${range}`;
    const r = await this.chart(ticker, `${window}&interval=${interval}&includePrePost=false`, ttl);
    const q = r.indicators.quote[0];
    const candles: Candle[] = [];
    (r.timestamp ?? []).forEach((t, i) => {
      const o = q?.open[i];
      const h = q?.high[i];
      const l = q?.low[i];
      const c = q?.close[i];
      if ([o, h, l, c].some((v) => v === null || v === undefined)) return;
      candles.push({ t, o: toCents(o!), h: toCents(h!), l: toCents(l!), c: toCents(c!), v: q?.volume[i] ?? 0 });
    });
    // o último candle acompanha a cotação mais recente
    const live = this.fromMeta(ticker, r.meta);
    const last = candles[candles.length - 1];
    if (live && last) {
      last.c = live.priceCents;
      last.h = Math.max(last.h, live.priceCents);
      last.l = Math.min(last.l, live.priceCents);
    }
    return {
      ticker,
      range,
      interval,
      intraday,
      firstTradeDay: r.meta.firstTradeDate ? dayKey(new Date(r.meta.firstTradeDate * 1000)) : null,
      candles,
    };
  }

  async search(q: string): Promise<AssetProfile[]> {
    const term = q.trim();
    if (term.length < 2) return [];
    try {
      const body = await this.getJson<{ quotes?: SearchQuote[] }>(
        `${this.searchUrl}/v1/finance/search?q=${encodeURIComponent(term)}&quotesCount=15&newsCount=0&listsCount=0&lang=pt-BR&region=BR`,
      );
      const out: AssetProfile[] = [];
      for (const s of body.quotes ?? []) {
        if (s.exchange !== 'SAO' || !s.symbol.endsWith('.SA')) continue;
        const ticker = YahooMarketProvider.ticker(s.symbol);
        if (!TICKER_RE.test(ticker)) continue;
        const profile = YahooMarketProvider.profileOf(ticker, s);
        this.profileCache.set(ticker, profile);
        out.push(profile);
      }
      return out;
    } catch (err) {
      this.logger.warn(`Busca "${term}" falhou: ${(err as Error).message}`);
      return [];
    }
  }

  async lookup(ticker: string): Promise<AssetProfile | null> {
    if (this.profileCache.has(ticker)) return this.profileCache.get(ticker)!;
    const found = (await this.search(ticker)).find((p) => p.ticker === ticker);
    if (found) return found;
    // a busca às vezes não lista o ticker exato: confirma pelo gráfico
    try {
      const r = await this.chart(ticker, 'range=1d&interval=1d', 60_000);
      const name = r.meta.longName ?? r.meta.shortName ?? ticker;
      const type = inferAssetType(ticker, `${name} ${r.meta.shortName ?? ''}`);
      const profile = { ticker, name: YahooMarketProvider.tidy(name), sector: sectorFromYahoo(undefined, type), type };
      this.profileCache.set(ticker, profile);
      return profile;
    } catch {
      return null;
    }
  }

  private static profileOf(ticker: string, s: SearchQuote): AssetProfile {
    const name = s.longname ?? s.shortname ?? ticker;
    const type = inferAssetType(ticker, `${name} ${s.shortname ?? ''}`, s.quoteType);
    return { ticker, name: YahooMarketProvider.tidy(name), sector: sectorFromYahoo(s.sector, type), type };
  }

  /** "Petróleo Brasileiro S.A. - Petrobras" fica; espaços repetidos do shortname somem. */
  private static tidy(name: string): string {
    return name.replace(/\s+/g, ' ').trim().slice(0, 80);
  }
}
