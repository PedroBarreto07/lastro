import { BadRequestException, Injectable } from '@nestjs/common';
import { runPortfolioEngine } from '../portfolio/engine/portfolio.engine';
import { TradesService } from '../portfolio/trades.service';
import { TaxReportDto } from './dto/tax.dto';
import { computeTaxReport, DARF_CODE } from './tax.engine';

export const TAX_DISCLAIMER =
  'Estimativa para apoio à declaração. Não deduz o IRRF ("dedo-duro") retido pela corretora e não ' +
  'considera BDRs, opções, subscrições, bonificações, desdobramentos nem feriados no prazo do DARF. ' +
  'Confira com um contador antes de pagar.';

@Injectable()
export class TaxService {
  constructor(private readonly trades: TradesService) {}

  async report(userId: string, year: number): Promise<TaxReportDto> {
    if (!Number.isInteger(year) || year < 2000 || year > 2100) throw new BadRequestException('Ano inválido');
    const { events } = runPortfolioEngine(await this.trades.engineTrades(userId));
    // A apuração roda desde a primeira operação: prejuízos de anos anteriores entram no saldo.
    const { months } = computeTaxReport(events);
    const prefix = String(year);
    const inYear = months.filter((m) => m.month.startsWith(prefix));
    const before = months.filter((m) => m.month < `${prefix}-01`).pop();
    const carryAtStart = before
      ? {
          common: before.buckets.common.carryOutCents,
          day: before.buckets.day.carryOutCents,
          fii: before.buckets.fii.carryOutCents,
        }
      : { common: 0, day: 0, fii: 0 };
    const last = inYear[inYear.length - 1];
    const carryAtEnd = last
      ? {
          common: last.buckets.common.carryOutCents,
          day: last.buckets.day.carryOutCents,
          fii: last.buckets.fii.carryOutCents,
        }
      : carryAtStart;

    const years = [...new Set(months.map((m) => Number(m.month.slice(0, 4))))].sort();
    return {
      year,
      availableYears: years,
      darfCode: DARF_CODE,
      months: inYear,
      carryAtStart,
      carryAtEnd,
      totals: {
        salesCents: inYear.reduce((a, m) => a + m.totalSalesCents, 0),
        exemptGainCents: inYear.reduce((a, m) => a + m.exemptGainCents, 0),
        darfCents: inYear.reduce((a, m) => a + m.darfCents, 0),
      },
      disclaimer: TAX_DISCLAIMER,
    };
  }
}
