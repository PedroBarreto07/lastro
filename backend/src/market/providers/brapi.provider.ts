import { Logger } from '@nestjs/common';
import { addDays, dayKey } from '../../common/dates';
import { buildQuote, DailyClose, MarketDataProvider, Quote } from './market-provider';
import { SimulatedMarketProvider } from './simulated.provider';

interface BrapiQuoteResult {
  symbol: string;
  regularMarketPrice: number;
  regularMarketPreviousClose: number;
  regularMarketTime?: string;
  historicalDataPrice?: { date: number; close: number | null }[];
}

const toCents = (v: number) => Math.round(v * 100);

/**
 * Cotações reais da B3 via brapi.dev (plano gratuito: 1 ativo por requisição,
 * cotações com atraso de ~15 min). Cache em memória para respeitar a cota mensal.
 * Se a API falhar, cai para o provedor simulado e marca a fonte como SIMULATED_FALLBACK.
 */
export class BrapiMarketProvider implements MarketDataProvider {
  readonly name = 'brapi' as const;
  private readonly logger = new Logger('BrapiProvider');
  private readonly quoteCache = new Map<string, { at: number; quote: Quote }>();
  private readonly historyCache = new Map<string, { at: number; data: DailyClose[] }>();

  constructor(
    private readonly token: string | undefined,
    private readonly fallback: SimulatedMarketProvider,
    private readonly quoteTtlMs = 60_000,
    private readonly baseUrl = 'https://brapi.dev/api',
  ) {}

  private async fetchQuote(ticker: string, query = ''): Promise<BrapiQuoteResult> {
    const res = await fetch(`${this.baseUrl}/quote/${encodeURIComponent(ticker)}${query}`, {
      headers: this.token ? { Authorization: `Bearer ${this.token}` } : {},
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) throw new Error(`brapi respondeu ${res.status}`);
    const body = (await res.json()) as { results?: BrapiQuoteResult[] };
    const result = body.results?.[0];
    if (!result) throw new Error('brapi não retornou resultados');
    return result;
  }

  async quote(ticker: string): Promise<Quote> {
    const cached = this.quoteCache.get(ticker);
    if (cached && Date.now() - cached.at < this.quoteTtlMs) return cached.quote;
    try {
      const r = await this.fetchQuote(ticker);
      const quote = buildQuote(
        ticker,
        toCents(r.regularMarketPrice),
        toCents(r.regularMarketPreviousClose),
        'BRAPI',
        r.regularMarketTime ? new Date(r.regularMarketTime) : new Date(),
      );
      this.quoteCache.set(ticker, { at: Date.now(), quote });
      return quote;
    } catch (err) {
      this.logger.warn(`Falha ao consultar ${ticker} na brapi: ${(err as Error).message}`);
      const q = await this.fallback.quote(ticker);
      return { ...q, source: 'SIMULATED_FALLBACK' };
    }
  }

  async history(ticker: string, from: Date, to: Date): Promise<DailyClose[]> {
    const key = `${ticker}:${dayKey(from)}:${dayKey(to)}`;
    const cached = this.historyCache.get(key);
    if (cached && Date.now() - cached.at < 6 * 3600_000) return cached.data;
    try {
      const days = (to.getTime() - from.getTime()) / 86_400_000;
      const range = days <= 31 ? '1mo' : days <= 92 ? '3mo' : days <= 185 ? '6mo' : days <= 366 ? '1y' : '5y';
      const r = await this.fetchQuote(ticker, `?range=${range}&interval=1d`);
      const data = (r.historicalDataPrice ?? [])
        .filter((p) => p.close !== null)
        .map((p) => ({ day: dayKey(new Date(p.date * 1000)), closeCents: toCents(p.close as number) }))
        .filter((p) => p.day >= dayKey(from) && p.day <= dayKey(to));
      if (data.length === 0) throw new Error('histórico vazio');
      this.historyCache.set(key, { at: Date.now(), data });
      return data;
    } catch (err) {
      // Plano gratuito limita o histórico: completa com a série simulada
      this.logger.warn(`Histórico de ${ticker} indisponível na brapi: ${(err as Error).message}`);
      return this.fallback.history(ticker, from, addDays(to, 0));
    }
  }
}
