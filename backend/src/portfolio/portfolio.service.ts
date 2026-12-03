import { BadRequestException, Injectable } from '@nestjs/common';
import { AccountService } from '../account/account.service';
import { tradeCashFlow } from '../account/cash';
import { addDays, dayKey, todayB3, weekdaysBetween } from '../common/dates';
import { SECTORS } from '../market/catalog';
import { MarketService } from '../market/market.service';
import { DailyClose } from '../market/providers/market-provider';
import { PrismaService } from '../prisma/prisma.service';
import { AllocationDto, PerformanceDto, PositionDto, RebalanceDto, SummaryDto, TargetDto } from './dto/portfolio.dto';
import { holdingsTimeline, runPortfolioEngine } from './engine/portfolio.engine';
import { computeRebalance } from './engine/rebalance';
import { TradesService } from './trades.service';

const pct = (part: number, whole: number) => (whole !== 0 ? Math.round((part / whole) * 10_000) / 100 : 0);
const bps = (part: number, whole: number) => (whole > 0 ? Math.round((part * 10_000) / whole) : 0);

@Injectable()
export class PortfolioService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly trades: TradesService,
    private readonly market: MarketService,
    private readonly account: AccountService,
  ) {}

  async heldTickers(userId: string): Promise<string[]> {
    const { positions } = runPortfolioEngine(await this.trades.engineTrades(userId));
    return [...positions.values()].filter((p) => p.quantity > 0).map((p) => p.ticker);
  }

  async summary(userId: string): Promise<SummaryDto> {
    const engineTrades = await this.trades.engineTrades(userId);
    const { positions } = runPortfolioEngine(engineTrades);
    const open = [...positions.values()].filter((p) => p.quantity > 0);
    const [quotes, assets, balance] = await Promise.all([
      this.market.quoteMap(open.map((p) => p.ticker)),
      this.prisma.asset.findMany({ where: { ticker: { in: open.map((p) => p.ticker) } } }),
      this.account.balance(userId),
    ]);
    const nameOf = new Map(assets.map((a) => [a.ticker, a.name]));
    const realizedCents = [...positions.values()].reduce((a, p) => a + p.realizedCents, 0);

    let totalValue = 0,
      totalCost = 0,
      dayChange = 0;
    const rows = open.map((p) => {
      // sem cotação (provedor fora do ar): avalia pelo preço médio, sem variação no dia
      const q = quotes.get(p.ticker) ?? { priceCents: p.avgPriceCents, changeCents: 0, changePct: 0 };
      const value = q.priceCents * p.quantity;
      const dc = q.changeCents * p.quantity;
      totalValue += value;
      totalCost += p.costCents;
      dayChange += dc;
      return {
        ticker: p.ticker,
        name: nameOf.get(p.ticker) ?? p.ticker,
        sector: p.sector,
        type: p.assetType,
        quantity: p.quantity,
        avgPriceCents: p.avgPriceCents,
        costCents: p.costCents,
        priceCents: q.priceCents,
        marketValueCents: value,
        unrealizedCents: value - p.costCents,
        unrealizedPct: pct(value - p.costCents, p.costCents),
        dayChangeCents: dc,
        dayChangePct: q.changePct,
        weightBps: 0,
        realizedCents: p.realizedCents,
      } satisfies PositionDto;
    });
    for (const r of rows) r.weightBps = bps(r.marketValueCents, totalValue);
    rows.sort((a, b) => b.marketValueCents - a.marketValueCents);

    const targets = await this.getTargets(userId);
    const targetMap = new Map(targets.map((t) => [t.sector, t.targetBps]));
    const bySector = new Map<string, number>();
    for (const r of rows) bySector.set(r.sector, (bySector.get(r.sector) ?? 0) + r.marketValueCents);
    for (const t of targets) if (!bySector.has(t.sector)) bySector.set(t.sector, 0);
    const allocation: AllocationDto[] = [...bySector.entries()]
      .map(([sector, valueCents]) => ({
        sector,
        valueCents,
        weightBps: bps(valueCents, totalValue),
        targetBps: targetMap.get(sector) ?? null,
      }))
      .sort((a, b) => b.valueCents - a.valueCents);

    const prevValue = totalValue - dayChange;
    return {
      totalValueCents: totalValue,
      totalCostCents: totalCost,
      unrealizedCents: totalValue - totalCost,
      unrealizedPct: pct(totalValue - totalCost, totalCost),
      realizedCents,
      dayChangeCents: dayChange,
      dayChangePct: pct(dayChange, prevValue),
      positions: rows,
      allocation,
      cashCents: balance.cashCents,
      availableCents: balance.availableCents,
      reservedCents: balance.reservedCents,
      equityCents: totalValue + balance.cashCents,
      provider: this.market.providerName,
      asOf: new Date().toISOString(),
    };
  }

  /**
   * Série diária do patrimônio total (ações + saldo em conta) e dos depósitos líquidos.
   * O ganho do período desconta depósitos e saques: mostra só o que o mercado rendeu.
   */
  async performance(userId: string, days: number): Promise<PerformanceDto> {
    const [trades, movements] = await Promise.all([this.trades.engineTrades(userId), this.account.movements(userId)]);
    const today = todayB3();
    if (trades.length === 0 && movements.length === 0) {
      return { points: [], startValueCents: 0, endValueCents: 0, gainCents: 0 };
    }

    const localDay = (d: Date) => dayKey(todayB3(d));
    const firstDates = [...trades.map((t) => t.tradedAt), ...movements.map((m) => todayB3(m.occurredAt))];
    const first = firstDates.reduce((min, d) => (d < min ? d : min), firstDates[0]);
    const start = new Date(Math.max(addDays(today, -days).getTime(), first.getTime()));
    const calendar = weekdaysBetween(start, today);
    // depósito num sábado também precisa aparecer: o último ponto é sempre "hoje"
    if (calendar.length === 0 || dayKey(calendar[calendar.length - 1]) !== dayKey(today)) calendar.push(today);
    const tickers = [...new Set(trades.map((t) => t.ticker))];

    const histories = new Map<string, DailyClose[]>();
    await Promise.all(
      tickers.map(async (t) => histories.set(t, await this.market.historyRange(t, addDays(start, -10), today))),
    );
    const live = await this.market.quoteMap(tickers);
    const holdings = holdingsTimeline(trades, calendar);

    // fluxos de caixa por dia (ordem cronológica) para acumular com um ponteiro
    const flows = [
      ...movements.map((m) => ({
        day: localDay(m.occurredAt),
        cash: m.kind === 'DEPOSIT' ? m.amountCents : -m.amountCents,
        invested: m.kind === 'DEPOSIT' ? m.amountCents : -m.amountCents,
      })),
      ...trades.map((t) => ({ day: dayKey(t.tradedAt), cash: tradeCashFlow(t), invested: 0 })),
    ].sort((a, b) => a.day.localeCompare(b.day));
    let fi = 0;
    let cash = 0;
    let invested = 0;
    const todayKey = dayKey(today);

    const points = calendar.map((day) => {
      const key = dayKey(day);
      while (fi < flows.length && flows[fi].day <= key) {
        cash += flows[fi].cash;
        invested += flows[fi].invested;
        fi++;
      }
      let value = 0;
      for (const [ticker, qty] of holdings.get(key) ?? []) {
        if (qty <= 0) continue;
        const price =
          key === todayKey
            ? live.get(ticker)?.priceCents ?? MarketService.closeAt(histories.get(ticker) ?? [], day)
            : MarketService.closeAt(histories.get(ticker) ?? [], day);
        value += qty * (price ?? 0);
      }
      return { day: key, valueCents: value + cash, investedCents: invested };
    });

    const firstPoint = points[0];
    const last = points[points.length - 1];
    const gain = last.valueCents - firstPoint.valueCents - (last.investedCents - firstPoint.investedCents);
    return { points, startValueCents: firstPoint.valueCents, endValueCents: last.valueCents, gainCents: gain };
  }

  async getTargets(userId: string): Promise<TargetDto[]> {
    const rows = await this.prisma.allocationTarget.findMany({ where: { userId }, orderBy: { targetBps: 'desc' } });
    return rows.map(({ sector, targetBps }) => ({ sector, targetBps }));
  }

  async setTargets(userId: string, targets: TargetDto[]): Promise<TargetDto[]> {
    const nonZero = targets.filter((t) => t.targetBps > 0);
    const known = new Set([
      ...SECTORS,
      ...(await this.prisma.asset.findMany({ select: { sector: true }, distinct: ['sector'] })).map((a) => a.sector),
    ]);
    const sectors = new Set<string>();
    for (const t of nonZero) {
      if (!known.has(t.sector)) throw new BadRequestException(`Setor desconhecido: ${t.sector}`);
      if (sectors.has(t.sector)) throw new BadRequestException(`Setor repetido: ${t.sector}`);
      sectors.add(t.sector);
    }
    const sum = nonZero.reduce((a, t) => a + t.targetBps, 0);
    if (nonZero.length > 0 && sum !== 10_000) {
      throw new BadRequestException(`As metas precisam somar 100% (soma atual: ${(sum / 100).toFixed(2)}%)`);
    }
    await this.prisma.$transaction([
      this.prisma.allocationTarget.deleteMany({ where: { userId } }),
      ...nonZero.map((t) =>
        this.prisma.allocationTarget.create({ data: { userId, sector: t.sector, targetBps: t.targetBps } }),
      ),
    ]);
    return this.getTargets(userId);
  }

  async rebalance(userId: string, contributionCents: number): Promise<RebalanceDto> {
    if (!Number.isInteger(contributionCents) || contributionCents < 0 || contributionCents > 100_000_000_00) {
      throw new BadRequestException('Aporte inválido');
    }
    const targets = await this.getTargets(userId);
    if (targets.length === 0) throw new BadRequestException('Defina suas metas por setor antes de calcular o aporte');
    const summary = await this.summary(userId);
    const result = computeRebalance(
      summary.allocation.map((a) => ({ sector: a.sector, valueCents: a.valueCents })),
      targets,
      contributionCents,
    );
    return {
      ...result,
      disclaimer:
        'Cálculo aritmético baseado nas metas que você definiu. Não é recomendação de investimento.',
    };
  }
}
