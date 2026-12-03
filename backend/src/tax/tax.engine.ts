/**
 * Motor de apuração mensal de IR sobre renda variável (pessoa física) — funções puras.
 *
 * Regras implementadas (vigentes em 2026):
 *  - Ações, operações comuns: ISENTAS se o total de VENDAS de ações no mês ≤ R$ 20.000.
 *    Acima disso, todo o ganho do mês é tributado a 15%.
 *  - ETFs (operações comuns): 15%, sem isenção.
 *  - Day trade (ações/ETFs): 20%, sem isenção.
 *  - FIIs: 20%, sem isenção.
 *  - Prejuízos acumulam e só compensam ganhos TRIBUTÁVEIS da mesma categoria
 *    (comum × day trade × FII). Prejuízo em mês isento também acumula; ganho isento
 *    não consome prejuízo acumulado.
 *  - DARF (código 6015) vence no último dia útil do mês seguinte; valores abaixo de
 *    R$ 10,00 são acumulados para o mês seguinte.
 *
 * Fora do escopo (avisado na interface): IRRF "dedo-duro", BDRs, opções, subscrições,
 * bonificações, desdobramentos e feriados no prazo do DARF.
 */
import { darfDueDate, dayKey } from '../common/dates';
import type { RealizedEvent } from '../portfolio/engine/portfolio.engine';

export const STOCK_EXEMPTION_CENTS = 2_000_000; // R$ 20.000,00
export const MIN_DARF_CENTS = 1_000; // R$ 10,00
export const RATES = { common: 0.15, day: 0.2, fii: 0.2 } as const;
export const DARF_CODE = '6015';

export type Bucket = keyof typeof RATES;

export interface BucketResult {
  resultCents: number;
  carryInCents: number;
  compensatedCents: number;
  baseCents: number;
  taxCents: number;
  carryOutCents: number;
}

export type MonthStatus = 'DARF' | 'BELOW_MINIMUM' | 'EXEMPT' | 'LOSS' | 'NO_TAX';

export interface MonthTax {
  month: string;
  stockSwingSalesCents: number;
  totalSalesCents: number;
  exempt: boolean;
  exemptGainCents: number;
  buckets: Record<Bucket, BucketResult>;
  grossTaxCents: number;
  deferredInCents: number;
  taxDueCents: number;
  darfCents: number;
  deferredOutCents: number;
  dueDate: string | null;
  status: MonthStatus;
}

export type Carry = Record<Bucket, number>;

function applyBucket(result: number, carryIn: number, rate: number): BucketResult {
  if (result > 0) {
    const compensated = Math.min(carryIn, result);
    const base = result - compensated;
    return {
      resultCents: result,
      carryInCents: carryIn,
      compensatedCents: compensated,
      baseCents: base,
      taxCents: Math.round(base * rate),
      carryOutCents: carryIn - compensated,
    };
  }
  return {
    resultCents: result,
    carryInCents: carryIn,
    compensatedCents: 0,
    baseCents: 0,
    taxCents: 0,
    carryOutCents: carryIn - result, // result ≤ 0 → soma o prejuízo
  };
}

export function computeTaxReport(events: RealizedEvent[]): { months: MonthTax[]; carry: Carry; deferredCents: number } {
  const byMonth = new Map<string, RealizedEvent[]>();
  for (const e of events) {
    const list = byMonth.get(e.month) ?? [];
    list.push(e);
    byMonth.set(e.month, list);
  }

  const carry: Carry = { common: 0, day: 0, fii: 0 };
  let deferred = 0;
  const months: MonthTax[] = [];

  for (const month of [...byMonth.keys()].sort()) {
    const list = byMonth.get(month)!;
    let stockSwingSales = 0,
      stockSwingResult = 0,
      etfSwingResult = 0,
      dayResult = 0,
      fiiResult = 0,
      totalSales = 0;

    for (const e of list) {
      totalSales += e.saleGrossCents;
      if (e.assetType === 'FII') fiiResult += e.gainCents;
      else if (e.kind === 'DAY') dayResult += e.gainCents;
      else if (e.assetType === 'ACAO') {
        stockSwingSales += e.saleGrossCents;
        stockSwingResult += e.gainCents;
      } else etfSwingResult += e.gainCents;
    }

    const exempt = stockSwingSales > 0 && stockSwingSales <= STOCK_EXEMPTION_CENTS;
    // Ganho isento sai da base; prejuízo (mesmo em mês isento) continua compensável
    const exemptGain = exempt && stockSwingResult > 0 ? stockSwingResult : 0;
    const stockContribution = exempt && stockSwingResult > 0 ? 0 : stockSwingResult;

    const buckets: Record<Bucket, BucketResult> = {
      common: applyBucket(stockContribution + etfSwingResult, carry.common, RATES.common),
      day: applyBucket(dayResult, carry.day, RATES.day),
      fii: applyBucket(fiiResult, carry.fii, RATES.fii),
    };
    carry.common = buckets.common.carryOutCents;
    carry.day = buckets.day.carryOutCents;
    carry.fii = buckets.fii.carryOutCents;

    const grossTax = buckets.common.taxCents + buckets.day.taxCents + buckets.fii.taxCents;
    const due = grossTax + deferred;
    const darf = due >= MIN_DARF_CENTS ? due : 0;
    const deferredIn = deferred;
    deferred = due - darf;

    const anyLoss = Object.values(buckets).some((b) => b.resultCents < 0);
    const status: MonthStatus =
      darf > 0
        ? 'DARF'
        : due > 0
          ? 'BELOW_MINIMUM'
          : exemptGain > 0
            ? 'EXEMPT'
            : anyLoss
              ? 'LOSS'
              : 'NO_TAX';

    months.push({
      month,
      stockSwingSalesCents: stockSwingSales,
      totalSalesCents: totalSales,
      exempt,
      exemptGainCents: exemptGain,
      buckets,
      grossTaxCents: grossTax,
      deferredInCents: deferredIn,
      taxDueCents: due,
      darfCents: darf,
      deferredOutCents: deferred,
      dueDate: darf > 0 ? dayKey(darfDueDate(month)) : null,
      status,
    });
  }

  return { months, carry, deferredCents: deferred };
}
