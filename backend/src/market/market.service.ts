import { Injectable, Logger, OnModuleDestroy, OnModuleInit, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Subject } from 'rxjs';
import { addDays, dayKey, todayB3 } from '../common/dates';
import { CATALOG, INDEXES, isIndex } from './catalog';
import { BrapiMarketProvider } from './providers/brapi.provider';
import {
  AssetProfile,
  CandleRange,
  CandleSeries,
  candlesFromDaily,
  DailyClose,
  MarketDataProvider,
  Quote,
} from './providers/market-provider';
import { SimulatedMarketProvider } from './providers/simulated.provider';
import { YahooMarketProvider } from './providers/yahoo.provider';

export type ProviderName = 'simulated' | 'brapi' | 'yahoo';

const DEFAULT_TICK: Record<ProviderName, number> = { simulated: 2_000, yahoo: 15_000, brapi: 60_000 };

/**
 * Fachada de dados de mercado. Escolhe o provedor (simulado, Yahoo ou brapi) pelo .env,
 * mantém um "relógio" de ticks e publica um evento a cada atualização.
 */
@Injectable()
export class MarketService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(MarketService.name);
  private readonly simulated = new SimulatedMarketProvider();
  private readonly provider: MarketDataProvider;
  private readonly tickMs: number;
  private timer?: NodeJS.Timeout;
  /** tickers observados recentemente (por streams abertos) */
  private readonly watched = new Map<string, number>();
  /** tickers que existem no catálogo do banco (inclui os incluídos sob demanda pela busca) */
  private readonly known = new Set<string>(CATALOG.map((a) => a.ticker));
  readonly ticks$ = new Subject<number>();

  constructor(config: ConfigService) {
    const kind = (config.get<string>('MARKET_DATA_PROVIDER') ?? 'simulated') as ProviderName;
    this.provider =
      kind === 'yahoo'
        ? new YahooMarketProvider(this.simulated)
        : kind === 'brapi'
          ? new BrapiMarketProvider(config.get<string>('BRAPI_TOKEN') || undefined, this.simulated)
          : this.simulated;
    // vazio ou inválido no .env → padrão do provedor (nunca um intervalo de 0 ms)
    const configured = Number(config.get('MARKET_TICK_MS'));
    this.tickMs = Number.isFinite(configured) && configured >= 500 ? configured : DEFAULT_TICK[this.provider.name];
  }

  get providerName(): ProviderName {
    return this.provider.name;
  }

  get tickIntervalMs(): number {
    return this.tickMs;
  }

  /** O provedor consegue cotar ativos fora do catálogo fixo? */
  get openUniverse(): boolean {
    return this.provider.name === 'yahoo';
  }

  onModuleInit(): void {
    this.logger.log(`Provedor de cotações: ${this.provider.name} (tick a cada ${this.tickMs} ms)`);
    this.timer = setInterval(() => {
      const now = Date.now();
      for (const [t, at] of this.watched) if (now - at > 5 * 60_000) this.watched.delete(t);
      if (this.provider.name === 'simulated') this.simulated.tick([...this.watched.keys()]);
      this.ticks$.next(now);
    }, this.tickMs);
    this.timer.unref?.();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
    this.ticks$.complete();
  }

  /** Registra tickers do catálogo do banco (chamado pelo AssetsService). */
  register(tickers: string[]): void {
    for (const t of tickers) this.known.add(t);
  }

  isKnown(ticker: string): boolean {
    if (isIndex(ticker)) return true;
    if (this.provider.name === 'simulated') return this.simulated.has(ticker);
    return this.known.has(ticker);
  }

  watch(tickers: string[]): void {
    const now = Date.now();
    for (const t of tickers) if (this.isKnown(t)) this.watched.set(t, now);
  }

  /** Cotações dos tickers conhecidos. Um ticker sem cotação fica de fora (não derruba os demais). */
  async quotes(tickers: string[]): Promise<Quote[]> {
    const unique = [...new Set(tickers)].filter((t) => this.isKnown(t));
    this.watch(unique);
    if (unique.length === 0) return [];
    if (this.provider.quotes) return this.provider.quotes(unique);
    const settled = await Promise.allSettled(unique.map((t) => this.provider.quote(t)));
    return settled.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
  }

  async quote(ticker: string): Promise<Quote> {
    const [q] = await this.quotes([ticker]);
    if (!q) throw new ServiceUnavailableException(`Cotação de ${ticker} indisponível no momento. Tente de novo em instantes.`);
    return q;
  }

  async quoteMap(tickers: string[]): Promise<Map<string, Quote>> {
    return new Map((await this.quotes(tickers)).map((q) => [q.ticker, q]));
  }

  history(ticker: string, days: number): Promise<DailyClose[]> {
    const to = todayB3();
    return this.provider.history(ticker, addDays(to, -days), to);
  }

  historyRange(ticker: string, from: Date, to: Date): Promise<DailyClose[]> {
    return this.provider.history(ticker, from, to);
  }

  async candles(ticker: string, range: CandleRange): Promise<CandleSeries> {
    if (this.provider.candles) {
      try {
        return await this.provider.candles(ticker, range);
      } catch (err) {
        this.logger.warn(`Candles de ${ticker} (${range}) indisponíveis: ${(err as Error).message}`);
        if (!this.simulated.has(ticker)) throw new ServiceUnavailableException('Histórico indisponível no momento');
        return this.simulated.candles(ticker, range);
      }
    }
    // brapi: monta candles a partir dos fechamentos diários
    const days = { '1d': 5, '5d': 7, '1mo': 31, '6mo': 183, ytd: 366, '1y': 366, '5y': 1830, max: 1830 }[range];
    return candlesFromDaily(ticker, range, await this.history(ticker, days), null);
  }

  search(q: string): Promise<AssetProfile[]> {
    return this.provider.search?.(q) ?? Promise.resolve([]);
  }

  lookup(ticker: string): Promise<AssetProfile | null> {
    return this.provider.lookup?.(ticker) ?? Promise.resolve(null);
  }

  indexes() {
    return INDEXES.map(({ ticker, name, unit }) => ({ ticker, name, unit }));
  }

  /** Fechamento em um dia (ou o último dia útil anterior) a partir de uma série. */
  static closeAt(series: DailyClose[], day: Date): number | undefined {
    const key = dayKey(day);
    let found: number | undefined;
    for (const p of series) {
      if (p.day <= key) found = p.closeCents;
      else break;
    }
    return found;
  }
}
