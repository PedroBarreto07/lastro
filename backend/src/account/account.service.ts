import { Injectable, Logger, OnModuleInit, UnprocessableEntityException } from '@nestjs/common';
import type { Prisma, PrismaClient } from '@prisma/client';
import { dayKey } from '../common/dates';
import { withUserLock } from '../common/user-lock';
import { PrismaService } from '../prisma/prisma.service';
import { buyReserve, CashTrade, requiredOpeningDeposit, tradeCashFlow } from './cash';
import { BalanceDto, StatementEntryDto } from './dto/account.dto';

type Db = PrismaClient | Prisma.TransactionClient;

export const brl = (cents: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100).replace(/ /g, ' ');

const asCash = (t: { side: string; quantity: number; priceCents: number; feesCents: number }): CashTrade => ({
  side: t.side as 'BUY' | 'SELL',
  quantity: t.quantity,
  priceCents: t.priceCents,
  feesCents: t.feesCents,
});

/** Hora em que a operação aconteceu: a do registro, se foi no mesmo dia; senão, meio do pregão. */
function tradeMoment(t: { tradedAt: Date; createdAt: Date }): Date {
  return dayKey(t.createdAt) === dayKey(t.tradedAt) ? t.createdAt : new Date(t.tradedAt.getTime() + 16 * 3600_000);
}

@Injectable()
export class AccountService implements OnModuleInit {
  private readonly logger = new Logger(AccountService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Migração de contas antigas: quem já tinha operações antes de existir saldo
   * recebe um "saldo inicial" que cobre exatamente o histórico (o caixa nunca fica negativo).
   */
  async onModuleInit(): Promise<void> {
    const users = await this.prisma.user.findMany({
      where: { trades: { some: {} }, movements: { none: {} } },
      select: { id: true },
    });
    for (const { id } of users) {
      const trades = await this.prisma.trade.findMany({ where: { userId: id } });
      const needed = requiredOpeningDeposit(trades.map((t) => ({ at: tradeMoment(t), amountCents: tradeCashFlow(asCash(t)) })));
      const first = trades.reduce((min, t) => (t.tradedAt < min ? t.tradedAt : min), trades[0].tradedAt);
      if (needed > 0) {
        await this.prisma.cashMovement.create({
          data: {
            userId: id,
            kind: 'DEPOSIT',
            amountCents: needed,
            description: 'Saldo inicial (migração da carteira)',
            occurredAt: first,
          },
        });
      }
    }
    if (users.length) this.logger.log(`Saldo inicial criado para ${users.length} conta(s) com histórico`);
  }

  async balance(userId: string, db: Db = this.prisma): Promise<BalanceDto> {
    const [movements, trades, pendingBuys] = await Promise.all([
      db.cashMovement.groupBy({ by: ['kind'], where: { userId }, _sum: { amountCents: true } }),
      db.trade.findMany({ where: { userId }, select: { side: true, quantity: true, priceCents: true, feesCents: true } }),
      db.order.findMany({
        where: { userId, status: 'PENDING', side: 'BUY' },
        select: { quantity: true, limitPriceCents: true },
      }),
    ]);
    const sum = (kind: string) => movements.find((m) => m.kind === kind)?._sum.amountCents ?? 0;
    const depositedCents = sum('DEPOSIT');
    const withdrawnCents = sum('WITHDRAWAL');
    const tradesNet = trades.reduce((acc, t) => acc + tradeCashFlow(asCash(t)), 0);
    const cashCents = depositedCents - withdrawnCents + tradesNet;
    const reservedCents = pendingBuys.reduce((acc, o) => acc + buyReserve(o.quantity, o.limitPriceCents ?? 0), 0);
    return { cashCents, reservedCents, availableCents: cashCents - reservedCents, depositedCents, withdrawnCents };
  }

  deposit(userId: string, amountCents: number): Promise<BalanceDto> {
    return withUserLock(userId, async () => {
      const current = await this.balance(userId);
      if (current.cashCents + amountCents > 10_000_000_000) {
        throw new UnprocessableEntityException('O saldo da conta simulada é limitado a R$ 100 milhões');
      }
      await this.prisma.cashMovement.create({
        data: { userId, kind: 'DEPOSIT', amountCents, description: 'Depósito via Pix' },
      });
      return this.balance(userId);
    });
  }

  withdraw(userId: string, amountCents: number): Promise<BalanceDto> {
    return withUserLock(userId, async () => {
      const current = await this.balance(userId);
      if (amountCents > current.availableCents) {
        const available = brl(Math.max(0, current.availableCents));
        throw new UnprocessableEntityException({
          statusCode: 422,
          error: 'Unprocessable Entity',
          message:
            current.reservedCents > 0
              ? `Saldo disponível para saque: ${available} (${brl(current.reservedCents)} reservados em ordens abertas).`
              : `Saldo insuficiente: você tem ${available} disponível.`,
          availableCents: current.availableCents,
        });
      }
      await this.prisma.cashMovement.create({
        data: { userId, kind: 'WITHDRAWAL', amountCents, description: 'Resgate para conta bancária' },
      });
      return this.balance(userId);
    });
  }

  /** Movimentações de caixa (para a série de patrimônio). */
  movements(userId: string) {
    return this.prisma.cashMovement.findMany({ where: { userId }, orderBy: { occurredAt: 'asc' } });
  }

  /** Extrato: depósitos, saques e liquidações das operações, com saldo após cada lançamento. */
  async statement(userId: string): Promise<StatementEntryDto[]> {
    const [movements, trades] = await Promise.all([
      this.prisma.cashMovement.findMany({ where: { userId } }),
      this.prisma.trade.findMany({ where: { userId }, include: { asset: true } }),
    ]);
    const entries = [
      ...movements.map((m) => ({
        id: m.id,
        kind: m.kind as 'DEPOSIT' | 'WITHDRAWAL',
        description: m.description,
        amountCents: m.kind === 'DEPOSIT' ? m.amountCents : -m.amountCents,
        at: m.occurredAt,
        ticker: undefined as string | undefined,
      })),
      ...trades.map((t) => ({
        id: t.id,
        kind: t.side as 'BUY' | 'SELL',
        description: `${t.side === 'BUY' ? 'Compra' : 'Venda'} de ${t.quantity.toLocaleString('pt-BR')} ${t.asset.ticker} a ${brl(t.priceCents)}`,
        amountCents: tradeCashFlow(asCash(t)),
        at: tradeMoment(t),
        ticker: t.asset.ticker as string | undefined,
      })),
    ].sort((a, b) => a.at.getTime() - b.at.getTime() || b.amountCents - a.amountCents);

    let running = 0;
    const out: StatementEntryDto[] = entries.map((e) => {
      running += e.amountCents;
      return { ...e, at: e.at.toISOString(), balanceAfterCents: running };
    });
    return out.reverse();
  }
}

export { tradeMoment };
