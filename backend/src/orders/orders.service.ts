import {
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { Asset, Order } from '@prisma/client';
import { Subject, Subscription } from 'rxjs';
import { AccountService } from '../account/account.service';
import { b3Fees, buyReserve } from '../account/cash';
import { CryptoService } from '../common/crypto/crypto.service';
import { todayB3 } from '../common/dates';
import { withUserLock } from '../common/user-lock';
import { AssetsService } from '../market/assets.service';
import { MarketService } from '../market/market.service';
import { runPortfolioEngine } from '../portfolio/engine/portfolio.engine';
import { TradesService } from '../portfolio/trades.service';
import { PrismaService } from '../prisma/prisma.service';
import { OrderDto, PlaceOrderDto } from './dto/order.dto';
import { checkOrder, isMarketable, OrderSide } from './order.rules';

type OrderWithAsset = Order & { asset: Asset };

export interface OrderEvent {
  userId: string;
  order: OrderDto;
}

const STATUSES = ['PENDING', 'FILLED', 'CANCELLED', 'REJECTED'] as const;

/**
 * Mesa de operações da corretora simulada.
 *  - Ordem a mercado: executa na hora pela cotação atual.
 *  - Ordem limitada: executa na hora se já "cruzar" o preço; senão fica aberta,
 *    reservando saldo (compra) ou ações (venda), e é avaliada a cada tick do mercado.
 * Toda ordem é validada no servidor contra saldo e posição reais, sob trava por usuário.
 */
@Injectable()
export class OrdersService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(OrdersService.name);
  private sub?: Subscription;
  private matching = false;
  /** ordens executadas/rejeitadas fora da requisição do usuário (vão para o stream SSE) */
  readonly events$ = new Subject<OrderEvent>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly assets: AssetsService,
    private readonly market: MarketService,
    private readonly account: AccountService,
    private readonly trades: TradesService,
    private readonly crypto: CryptoService,
  ) {}

  onModuleInit(): void {
    this.sub = this.market.ticks$.subscribe(() => {
      void this.matchPending().catch((err) => this.logger.error(`Falha ao casar ordens: ${(err as Error).message}`));
    });
  }

  onModuleDestroy(): void {
    this.sub?.unsubscribe();
    this.events$.complete();
  }

  async list(userId: string, status?: string): Promise<OrderDto[]> {
    const rows = await this.prisma.order.findMany({
      where: { userId, ...(status && (STATUSES as readonly string[]).includes(status) ? { status } : {}) },
      include: { asset: true },
      orderBy: { createdAt: 'desc' },
      take: 300,
    });
    return rows.map(OrdersService.toDto);
  }

  async pendingTickers(userId: string): Promise<string[]> {
    const rows = await this.prisma.order.findMany({
      where: { userId, status: 'PENDING' },
      select: { asset: { select: { ticker: true } } },
    });
    return rows.map((r) => r.asset.ticker);
  }

  async place(userId: string, dto: PlaceOrderDto): Promise<OrderDto> {
    const asset = await this.assets.byTicker(dto.ticker);
    return withUserLock(userId, async () => {
      const quote = await this.market.quote(asset.ticker);
      const limit = dto.type === 'LIMIT' ? dto.limitPriceCents! : null;
      const executeNow = limit === null || isMarketable(dto.side, limit, quote.priceCents);
      // ordem aberta é validada pelo preço limite (é o que ela pode custar)
      const refPrice = executeNow ? quote.priceCents : limit!;
      await this.assertAcceptable(userId, asset, dto.side, dto.quantity, refPrice);

      if (!executeNow) {
        const row = await this.prisma.order.create({
          data: {
            userId,
            assetId: asset.id,
            side: dto.side,
            type: 'LIMIT',
            quantity: dto.quantity,
            limitPriceCents: limit,
            status: 'PENDING',
            feesCents: b3Fees(limit! * dto.quantity),
          },
          include: { asset: true },
        });
        return OrdersService.toDto(row);
      }
      return this.execute(userId, asset, dto.side, dto.quantity, quote.priceCents, {
        type: dto.type,
        limitPriceCents: limit,
        note: dto.note,
      });
    });
  }

  async cancel(userId: string, id: string): Promise<OrderDto> {
    return withUserLock(userId, async () => {
      const { count } = await this.prisma.order.updateMany({
        where: { id, userId, status: 'PENDING' },
        data: { status: 'CANCELLED' },
      });
      const row = await this.prisma.order.findFirst({ where: { id, userId }, include: { asset: true } });
      if (!row) throw new NotFoundException('Ordem não encontrada');
      if (count === 0) throw new UnprocessableEntityException('Só é possível cancelar ordens abertas');
      return OrdersService.toDto(row);
    });
  }

  /** Avalia todas as ordens limitadas abertas contra as cotações do tick. */
  async matchPending(): Promise<void> {
    if (this.matching) return;
    this.matching = true;
    try {
      const pending = await this.prisma.order.findMany({ where: { status: 'PENDING' }, include: { asset: true } });
      if (pending.length === 0) return;
      const quotes = await this.market.quoteMap([...new Set(pending.map((o) => o.asset.ticker))]);
      for (const o of pending) {
        const q = quotes.get(o.asset.ticker);
        if (!q || !isMarketable(o.side as OrderSide, o.limitPriceCents ?? 0, q.priceCents)) continue;
        await withUserLock(o.userId, async () => {
          const still = await this.prisma.order.findFirst({ where: { id: o.id, status: 'PENDING' } });
          if (!still) return;
          try {
            await this.assertAcceptable(o.userId, o.asset, o.side as OrderSide, o.quantity, q.priceCents, o);
            const dto = await this.execute(o.userId, o.asset, o.side as OrderSide, o.quantity, q.priceCents, { existing: o });
            this.events$.next({ userId: o.userId, order: dto });
          } catch (err) {
            if (!(err instanceof UnprocessableEntityException)) throw err;
            const reason = (err.getResponse() as { message?: string }).message ?? 'Ordem recusada';
            const row = await this.prisma.order.update({
              where: { id: o.id },
              data: { status: 'REJECTED', rejectReason: reason },
              include: { asset: true },
            });
            this.events$.next({ userId: o.userId, order: OrdersService.toDto(row) });
          }
        });
      }
    } finally {
      this.matching = false;
    }
  }

  /**
   * Verifica saldo (compra) ou ações livres (venda). `self` é a própria ordem aberta
   * sendo executada: o que ela já reservava volta a contar como disponível.
   */
  private async assertAcceptable(
    userId: string,
    asset: Asset,
    side: OrderSide,
    quantity: number,
    priceCents: number,
    self?: Order,
  ): Promise<void> {
    let availableCents = 0;
    let heldQuantity = 0;
    let reservedQuantity = 0;
    if (side === 'BUY') {
      const balance = await this.account.balance(userId);
      availableCents = balance.availableCents + (self ? buyReserve(self.quantity, self.limitPriceCents ?? 0) : 0);
    } else {
      const { positions } = runPortfolioEngine(await this.trades.engineTrades(userId));
      heldQuantity = positions.get(asset.ticker)?.quantity ?? 0;
      const agg = await this.prisma.order.aggregate({
        where: { userId, assetId: asset.id, status: 'PENDING', side: 'SELL', ...(self ? { id: { not: self.id } } : {}) },
        _sum: { quantity: true },
      });
      reservedQuantity = agg._sum.quantity ?? 0;
    }
    const verdict = checkOrder({ ticker: asset.ticker, side, quantity, priceCents, availableCents, heldQuantity, reservedQuantity });
    if (!verdict.ok) {
      throw new UnprocessableEntityException({
        statusCode: 422,
        error: 'Unprocessable Entity',
        code: verdict.code,
        message: verdict.message,
        maxQuantity: verdict.limit,
      });
    }
  }

  /** Grava a operação e marca a ordem como executada, numa única transação. */
  private async execute(
    userId: string,
    asset: Asset,
    side: OrderSide,
    quantity: number,
    priceCents: number,
    opts: { existing?: Order; type?: 'MARKET' | 'LIMIT'; limitPriceCents?: number | null; note?: string },
  ): Promise<OrderDto> {
    const feesCents = b3Fees(priceCents * quantity);
    const note = opts.note?.trim() ? this.crypto.encrypt(opts.note.trim(), userId) : null;
    const now = new Date();
    const row = await this.prisma.$transaction(async (tx) => {
      const trade = await tx.trade.create({
        data: {
          userId,
          assetId: asset.id,
          side,
          quantity,
          priceCents,
          feesCents,
          tradedAt: todayB3(),
          noteCipher: note?.ciphertext,
          noteIv: note?.iv,
          noteAuthTag: note?.authTag,
        },
      });
      const data = { status: 'FILLED', filledPriceCents: priceCents, feesCents, tradeId: trade.id, filledAt: now };
      return opts.existing
        ? tx.order.update({ where: { id: opts.existing.id }, data, include: { asset: true } })
        : tx.order.create({
            data: {
              userId,
              assetId: asset.id,
              side,
              type: opts.type ?? 'MARKET',
              quantity,
              limitPriceCents: opts.limitPriceCents ?? null,
              ...data,
            },
            include: { asset: true },
          });
    });
    this.logger.log(`Ordem executada: ${side} ${quantity} ${asset.ticker} @ ${priceCents} (usuário ${userId.slice(0, 6)}…)`);
    return OrdersService.toDto(row);
  }

  static toDto(o: OrderWithAsset): OrderDto {
    const price = o.filledPriceCents ?? o.limitPriceCents ?? 0;
    const gross = price * o.quantity;
    return {
      id: o.id,
      ticker: o.asset.ticker,
      assetName: o.asset.name,
      side: o.side as 'BUY' | 'SELL',
      type: o.type as 'MARKET' | 'LIMIT',
      quantity: o.quantity,
      limitPriceCents: o.limitPriceCents,
      status: o.status as OrderDto['status'],
      filledPriceCents: o.filledPriceCents,
      feesCents: o.feesCents,
      totalCents: o.side === 'BUY' ? gross + o.feesCents : gross - o.feesCents,
      rejectReason: o.rejectReason,
      tradeId: o.tradeId,
      createdAt: o.createdAt,
      filledAt: o.filledAt,
    };
  }
}
