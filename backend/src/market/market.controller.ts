import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Controller,
  DefaultValuePipe,
  Get,
  MessageEvent,
  Param,
  ParseIntPipe,
  Query,
  Sse,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { concat, defer, filter, finalize, from, map, merge, Observable, of, switchMap } from 'rxjs';
import { AlertsService } from '../alerts/alerts.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { SessionsService } from '../auth/sessions.service';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { OrdersService } from '../orders/orders.service';
import { PortfolioService } from '../portfolio/portfolio.service';
import { PrismaService } from '../prisma/prisma.service';
import { WatchlistService } from '../watchlist/watchlist.service';
import { AssetsService } from './assets.service';
import { CATALOG, INDEXES, isIndex, MOVERS_UNIVERSE, TICKER_RE } from './catalog';
import {
  AssetDetailDto,
  AssetDto,
  CandleSeriesDto,
  DailyCloseDto,
  MarketInfoDto,
  MoversDto,
  QuoteDto,
} from './dto/market.dto';
import { MarketService } from './market.service';
import { CANDLE_RANGES, CandleRange, Quote } from './providers/market-provider';

/** Streams SSE abertos por usuário: cada um consulta banco e provedor a cada tick. */
const MAX_STREAMS_PER_USER = 4;

function parseTickers(raw?: string, max = 40): string[] {
  if (!raw) return [];
  const list = [
    ...new Set(
      raw
        .split(',')
        .map((t) => t.trim().toUpperCase())
        .filter(Boolean),
    ),
  ];
  if (list.length > max) throw new BadRequestException(`Máximo de ${max} tickers por consulta`);
  for (const t of list) if (!TICKER_RE.test(t) && !isIndex(t)) throw new BadRequestException(`Ticker inválido: ${t}`);
  return list;
}

@ApiTags('market')
@ApiBearerAuth('JWT')
@ApiUnauthorizedResponse({ description: 'Token ausente, inválido ou expirado' })
@UseGuards(JwtAuthGuard)
@Controller('market')
export class MarketController {
  private moversCache?: { at: number; data: MoversDto };
  private readonly openStreams = new Map<string, number>();

  constructor(
    private readonly market: MarketService,
    private readonly assets: AssetsService,
    private readonly portfolio: PortfolioService,
    private readonly alerts: AlertsService,
    private readonly orders: OrdersService,
    private readonly watchlist: WatchlistService,
    private readonly prisma: PrismaService,
    private readonly sessions: SessionsService,
  ) {}

  @Get('info')
  @ApiOperation({ summary: 'Provedor de cotações ativo, intervalo de atualização e índices de referência' })
  @ApiOkResponse({ type: MarketInfoDto })
  info(): MarketInfoDto {
    return {
      provider: this.market.providerName,
      tickMs: this.market.tickIntervalMs,
      openUniverse: this.market.openUniverse,
      indexes: this.market.indexes(),
    };
  }

  @Get('assets')
  @ApiOperation({ summary: 'Busca de ativos por ticker ou nome (com Yahoo: toda a B3)' })
  @ApiQuery({ name: 'q', required: false, example: 'PETR' })
  @ApiOkResponse({ type: [AssetDto] })
  list(@Query('q') q?: string): Promise<AssetDto[]> {
    return this.assets.list(q?.slice(0, 40));
  }

  @Get('assets/:ticker')
  @ApiOperation({ summary: 'Ativo com cotação, estatísticas do pregão, 52 semanas e data de estreia na bolsa' })
  @ApiQuery({ name: 'days', required: false, example: 90 })
  @ApiOkResponse({ type: AssetDetailDto })
  async detail(
    @Param('ticker') ticker: string,
    @Query('days', new DefaultValuePipe(0), ParseIntPipe) days: number,
  ): Promise<AssetDetailDto> {
    const asset = await this.assets.byTicker(ticker);
    const [quote, day, year, history] = await Promise.all([
      this.market.quote(asset.ticker),
      this.market.candles(asset.ticker, '1d').catch(() => null),
      this.market.candles(asset.ticker, '1y').catch(() => null),
      days > 0 ? this.market.history(asset.ticker, Math.min(Math.max(days, 7), 1100)) : Promise.resolve(undefined),
    ]);
    const dc = day?.candles ?? [];
    const yc = year?.candles ?? [];
    return {
      ticker: asset.ticker,
      name: asset.name,
      sector: asset.sector,
      type: asset.type,
      quote,
      history,
      stats: {
        openCents: dc[0]?.o ?? null,
        dayHighCents: dc.length ? Math.max(...dc.map((c) => c.h)) : null,
        dayLowCents: dc.length ? Math.min(...dc.map((c) => c.l)) : null,
        volume: dc.reduce((a, c) => a + c.v, 0),
        week52HighCents: yc.length ? Math.max(...yc.map((c) => c.h), quote.priceCents) : null,
        week52LowCents: yc.length ? Math.min(...yc.map((c) => c.l), quote.priceCents) : null,
        firstTradeDay: year?.firstTradeDay ?? null,
      },
    };
  }

  @Get('candles/:ticker')
  @ApiOperation({ summary: 'Candles OHLCV do período (1d até max = desde a estreia na bolsa). Aceita IBOV.' })
  @ApiQuery({ name: 'range', required: false, enum: CANDLE_RANGES })
  @ApiOkResponse({ type: CandleSeriesDto })
  async candles(@Param('ticker') raw: string, @Query('range') range = '1y'): Promise<CandleSeriesDto> {
    if (!(CANDLE_RANGES as readonly string[]).includes(range)) throw new BadRequestException('Período inválido');
    const ticker = raw.toUpperCase();
    if (!isIndex(ticker)) await this.assets.byTicker(ticker);
    return this.market.candles(ticker, range as CandleRange);
  }

  @Get('quotes')
  @ApiOperation({ summary: 'Cotações de vários tickers (aceita IBOV e USDBRL)' })
  @ApiQuery({ name: 'tickers', example: 'PETR4,VALE3,IBOV' })
  @ApiOkResponse({ type: [QuoteDto] })
  quotes(@Query('tickers') tickers: string): Promise<QuoteDto[]> {
    return this.market.quotes(parseTickers(tickers));
  }

  @Get('sparklines')
  @ApiOperation({ summary: 'Últimos ~30 fechamentos de cada ticker (mini-gráficos da watchlist)' })
  @ApiQuery({ name: 'tickers', example: 'PETR4,VALE3' })
  async sparklines(@Query('tickers') tickers: string): Promise<Record<string, number[]>> {
    const list = parseTickers(tickers, 30).filter((t) => this.market.isKnown(t));
    const entries = await Promise.all(
      list.map(async (t) => [t, (await this.market.history(t, 45)).slice(-30).map((p) => p.closeCents)] as const),
    );
    return Object.fromEntries(entries);
  }

  @Get('movers')
  @ApiOperation({ summary: 'Maiores altas, baixas e índices de referência (cache de 60 s)' })
  @ApiOkResponse({ type: MoversDto })
  async movers(): Promise<MoversDto> {
    if (this.moversCache && Date.now() - this.moversCache.at < 60_000) return this.moversCache.data;
    const universe = this.market.openUniverse ? MOVERS_UNIVERSE : CATALOG.map((a) => a.ticker);
    this.market.register(universe);
    const [quotes, names] = await Promise.all([
      this.market.quotes([...universe, ...INDEXES.map((i) => i.ticker)]),
      this.prisma.asset.findMany({ where: { ticker: { in: universe } }, select: { ticker: true, name: true } }),
    ]);
    const nameOf = new Map(names.map((n) => [n.ticker, n.name]));
    const stocks = quotes.filter((q) => !isIndex(q.ticker)).map((q) => ({ ...q, name: nameOf.get(q.ticker) ?? q.ticker }));
    const byChange = [...stocks].sort((a, b) => b.changePct - a.changePct);
    const data: MoversDto = {
      gainers: byChange.filter((q) => q.changePct > 0).slice(0, 6),
      losers: byChange.filter((q) => q.changePct < 0).reverse().slice(0, 6),
      indexes: INDEXES.map((i) => ({ ...i, quote: quotes.find((q) => q.ticker === i.ticker) ?? null })).map(
        ({ ticker, name, unit, quote }) => ({ ticker, name, unit, quote }),
      ),
      universeSize: stocks.length,
      asOf: new Date().toISOString(),
    };
    this.moversCache = { at: Date.now(), data };
    return data;
  }

  @Get('history/:ticker')
  @ApiOperation({ summary: 'Fechamentos diários do ativo' })
  @ApiOkResponse({ type: [DailyCloseDto] })
  async history(
    @Param('ticker') ticker: string,
    @Query('days', new DefaultValuePipe(90), ParseIntPipe) days: number,
  ): Promise<DailyCloseDto[]> {
    const asset = await this.assets.byTicker(ticker);
    return this.market.history(asset.ticker, Math.min(Math.max(days, 7), 1100));
  }

  /**
   * Server-Sent Events: a cada tick envia `quotes` (posições, favoritos, alertas, ordens abertas,
   * índices e tickers pedidos); `alert` quando um alerta dispara; `order` quando uma ordem
   * limitada é executada ou recusada.
   */
  @Sse('stream')
  @ApiOperation({ summary: 'Stream SSE de cotações, alertas e ordens (text/event-stream)' })
  @ApiProduces('text/event-stream')
  @ApiQuery({ name: 'tickers', required: false, example: 'BOVA11,WEGE3' })
  stream(@CurrentUser() user: AuthUser, @Query('tickers') tickers?: string): Observable<MessageEvent> {
    const extra = parseTickers(tickers);
    const open = this.openStreams.get(user.id) ?? 0;
    if (open >= MAX_STREAMS_PER_USER) {
      throw new HttpException('Muitas conexões de cotações abertas. Feche outras abas.', HttpStatus.TOO_MANY_REQUESTS);
    }
    this.openStreams.set(user.id, open + 1);
    const release = () => {
      const n = (this.openStreams.get(user.id) ?? 1) - 1;
      if (n <= 0) this.openStreams.delete(user.id);
      else this.openStreams.set(user.id, n);
    };
    const universe = async () => {
      const [held, watched, favorites, pending] = await Promise.all([
        this.portfolio.heldTickers(user.id),
        this.alerts.watchedTickers(user.id),
        this.watchlist.tickers(user.id),
        this.orders.pendingTickers(user.id),
      ]);
      return [...new Set([...INDEXES.map((i) => i.ticker), ...held, ...watched, ...favorites, ...pending, ...extra])];
    };

    const snapshot = defer(async () => {
      // logout/revogação encerra também os streams já abertos
      if (!(await this.sessions.isActive(user.sessionId, user.id))) throw new UnauthorizedException('Sessão encerrada');
      const list = await universe();
      const quotes: Quote[] = await this.market.quotes(list);
      const triggered = await this.alerts.evaluate(user.id, quotes);
      return { quotes, triggered };
    });

    // primeiro snapshot imediato; depois um a cada tick do mercado
    const quotes$ = concat(of(0), this.market.ticks$).pipe(
      switchMap(() => snapshot),
      switchMap(({ quotes, triggered }) => {
        const events: MessageEvent[] = [{ type: 'quotes', data: { quotes, at: new Date().toISOString() } }];
        for (const alert of triggered) events.push({ type: 'alert', data: alert });
        return from(events);
      }),
    );
    const orders$ = this.orders.events$.pipe(
      filter((e) => e.userId === user.id),
      map((e): MessageEvent => ({ type: 'order', data: e.order })),
    );
    return merge(quotes$, orders$).pipe(finalize(release));
  }
}
