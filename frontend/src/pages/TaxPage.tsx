import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useState } from 'react';
import { useTaxReport } from '../hooks/usePortfolio';
import { brl, brlSigned, fullDayLabel, monthLabel } from '../lib/format';
import type { MonthStatus, MonthTax } from '../lib/types';

const LIMIT = 2_000_000;

const STATUS: Record<MonthStatus, { label: string; className: string }> = {
  DARF: { label: 'DARF a pagar', className: 'bg-baixa/10 text-baixa' },
  BELOW_MINIMUM: { label: 'Abaixo de R$ 10, acumula', className: 'bg-papel text-musgo' },
  EXEMPT: { label: 'Isento', className: 'bg-alta/10 text-alta' },
  LOSS: { label: 'Prejuízo a compensar', className: 'bg-tinta/10 text-tinta' },
  NO_TAX: { label: 'Sem imposto', className: 'bg-papel text-musgo' },
};

export default function TaxPage() {
  const reduce = useReducedMotion();
  const [year, setYear] = useState(() => Number(new Date().getFullYear()));
  const { data: report, isLoading } = useTaxReport(year);
  const [openMonth, setOpenMonth] = useState<string | null>(null);

  const years = report?.availableYears.length ? report.availableYears : [year];
  const carryTotal = report ? report.carryAtEnd.common + report.carryAtEnd.day + report.carryAtEnd.fii : 0;

  return (
    <main id="conteudo" className="mx-auto max-w-4xl sensivel px-4 pb-32 pt-6 md:px-8 lg:pb-16">
      <h1 className="text-3xl font-extrabold tracking-tight">Imposto de Renda</h1>
      <p className="mt-1 max-w-2xl text-musgo">
        Apuração mensal das suas vendas: isenção de R$ 20 mil para ações, 15% em operações comuns, 20% em day trade e FIIs, e compensação
        de prejuízos.
      </p>

      <div role="radiogroup" aria-label="Ano" className="mt-6 inline-flex rounded-full bg-folha p-1 shadow-folha">
        {[...new Set([...years, year])].sort().map((y) => (
          <label key={y} className="relative cursor-pointer">
            <input type="radio" name="year" className="peer sr-only" checked={y === year} onChange={() => setYear(y)} />
            {y === year && (
              <motion.span layoutId="year-pill" className="absolute inset-0 rounded-full bg-grafite" transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 500, damping: 36 }} />
            )}
            <span
              className={`num relative block rounded-full px-4 py-2 text-sm font-semibold peer-focus-visible:outline peer-focus-visible:outline-[3px] peer-focus-visible:outline-tinta ${
                y === year ? 'text-papel' : 'text-musgo'
              }`}
            >
              {y}
            </span>
          </label>
        ))}
      </div>

      {isLoading || !report ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-3" aria-busy="true" aria-label="Carregando apuração">
          {[0, 1, 2].map((i) => (
            <div key={i} className="cartao h-24 animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          <dl className="mt-6 grid gap-4 sm:grid-cols-3">
            <div className="cartao p-5">
              <dt className="text-sm text-musgo">DARFs no ano</dt>
              <dd className="num mt-1 text-2xl font-bold" data-testid="darf-total">
                {brl(report.totals.darfCents)}
              </dd>
            </div>
            <div className="cartao p-5">
              <dt className="text-sm text-musgo">Ganho isento (ações)</dt>
              <dd className="num mt-1 text-2xl font-bold text-alta">{brl(report.totals.exemptGainCents)}</dd>
            </div>
            <div className="cartao p-5">
              <dt className="text-sm text-musgo">Prejuízo a compensar</dt>
              <dd className="num mt-1 text-2xl font-bold text-tinta">{brl(carryTotal)}</dd>
            </div>
          </dl>

          <SalesChart months={report.months} year={report.year} />

          <section className="mt-8" aria-labelledby="meses">
            <h2 id="meses" className="mb-3 text-lg font-bold">
              Mês a mês
            </h2>
            {report.months.length === 0 ? (
              <p className="cartao px-6 py-10 text-center text-musgo">Nenhuma venda em {report.year}. Sem vendas, não há imposto a apurar.</p>
            ) : (
              <ul className="space-y-2">
                {report.months.map((m) => (
                  <MonthRow key={m.month} month={m} open={openMonth === m.month} onToggle={() => setOpenMonth((o) => (o === m.month ? null : m.month))} />
                ))}
              </ul>
            )}
          </section>

          <p className="mt-8 rounded-2xl border border-linha bg-folha p-4 text-xs leading-relaxed text-musgo">
            {report.disclaimer} Código do DARF: {report.darfCode}.
          </p>
        </>
      )}
    </main>
  );
}

/** Vendas mensais de ações vs. o limite de isenção de R$ 20 mil. */
function SalesChart({ months, year }: { months: MonthTax[]; year: number }) {
  const reduce = useReducedMotion();
  const byMonth = new Map(months.map((m) => [m.month, m]));
  const all = Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`);
  const max = Math.max(LIMIT * 1.3, ...months.map((m) => m.stockSwingSalesCents));
  const limitY = (1 - LIMIT / max) * 100;
  const short = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

  return (
    <section className="cartao mt-6 p-5" aria-labelledby="vendas-chart">
      <h2 id="vendas-chart" className="font-bold">
        Vendas de ações por mês
      </h2>
      <p className="text-sm text-musgo">A linha marca R$ 20 mil. Acima dela, o ganho com ações no mês é tributado.</p>
      <div className="relative mt-4 h-44" role="img" aria-label={`Gráfico de vendas mensais de ações em ${year}`}>
        <div className="absolute inset-x-0 border-t-2 border-dashed border-baixa/60" style={{ top: `${limitY}%` }} aria-hidden>
          <span className="absolute -top-5 right-0 text-xs font-semibold text-baixa">R$ 20 mil</span>
        </div>
        <div className="absolute inset-0 flex items-end gap-1.5 sm:gap-3" aria-hidden>
          {all.map((key, i) => {
            const m = byMonth.get(key);
            const sales = m?.stockSwingSalesCents ?? 0;
            const over = sales > LIMIT;
            return (
              <div key={key} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                <motion.div
                  className={`w-full max-w-10 rounded-t-md ${over ? 'bg-baixa' : sales ? 'bg-alta' : 'bg-linha'}`}
                  initial={reduce ? false : { height: 0 }}
                  animate={{ height: `${Math.max(sales ? 3 : 1.5, (sales / max) * 100)}%` }}
                  transition={{ type: 'spring', stiffness: 140, damping: 20, delay: reduce ? 0 : i * 0.03 }}
                  title={`${short[i]}: ${brl(sales)}`}
                />
                <span className="text-[0.68rem] text-musgo">{short[i]}</span>
              </div>
            );
          })}
        </div>
      </div>
      <ul className="sr-only">
        {months.map((m) => (
          <li key={m.month}>
            {monthLabel(m.month)}: vendas de ações {brl(m.stockSwingSalesCents)}
          </li>
        ))}
      </ul>
    </section>
  );
}

function MonthRow({ month: m, open, onToggle }: { month: MonthTax; open: boolean; onToggle(): void }) {
  const status = STATUS[m.status];
  const rows: [string, keyof MonthTax['buckets'], string][] = [
    ['Operações comuns', 'common', '15%'],
    ['Day trade', 'day', '20%'],
    ['Fundos imobiliários', 'fii', '20%'],
  ];
  const panelId = `panel-${m.month}`;

  return (
    <li className="cartao overflow-hidden" data-testid="tax-month">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={panelId}
        className="flex w-full flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4 text-left"
      >
        <span className="min-w-[9rem] flex-1 font-bold">{monthLabel(m.month)}</span>
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${status.className}`}>{status.label}</span>
        <span className="num w-full text-sm sm:w-auto sm:text-right">
          {m.darfCents > 0 ? (
            <>
              <span className="font-bold">{brl(m.darfCents)}</span>
              <span className="text-musgo"> até {fullDayLabel(m.dueDate!)}</span>
            </>
          ) : (
            <span className="text-musgo">Vendas de {brl(m.totalSalesCents)}</span>
          )}
        </span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={panelId}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="border-t border-linha px-5 pb-5 pt-3 text-sm">
              <p className="text-musgo">
                Vendas de ações em operações comuns: <span className="num font-semibold text-grafite">{brl(m.stockSwingSalesCents)}</span>
                {m.exempt ? ' (até R$ 20 mil: ganho isento).' : m.stockSwingSalesCents > 0 ? ' (acima de R$ 20 mil: ganho tributável).' : '.'}
              </p>
              <div className="mt-3 overflow-x-auto">
                <table className="num w-full min-w-[30rem] text-left">
                  <caption className="sr-only">Apuração por categoria em {monthLabel(m.month)}</caption>
                  <thead className="text-xs text-musgo">
                    <tr>
                      <th scope="col" className="py-1 font-semibold">
                        Categoria
                      </th>
                      <th scope="col" className="py-1 text-right font-semibold">
                        Resultado
                      </th>
                      <th scope="col" className="py-1 text-right font-semibold">
                        Compensado
                      </th>
                      <th scope="col" className="py-1 text-right font-semibold">
                        Base
                      </th>
                      <th scope="col" className="py-1 text-right font-semibold">
                        Imposto
                      </th>
                      <th scope="col" className="py-1 text-right font-semibold">
                        Prejuízo a compensar
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map(([label, key, rate]) => {
                      const b = m.buckets[key];
                      return (
                        <tr key={key} className="border-t border-linha">
                          <th scope="row" className="py-2 font-normal">
                            {label} <span className="text-xs text-musgo">({rate})</span>
                          </th>
                          <td className={`py-2 text-right ${b.resultCents < 0 ? 'text-baixa' : ''}`}>{brlSigned(b.resultCents)}</td>
                          <td className="py-2 text-right">{brl(b.compensatedCents)}</td>
                          <td className="py-2 text-right">{brl(b.baseCents)}</td>
                          <td className="py-2 text-right font-semibold">{brl(b.taxCents)}</td>
                          <td className="py-2 text-right text-tinta">{brl(b.carryOutCents)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {(m.deferredInCents > 0 || m.deferredOutCents > 0) && (
                <p className="mt-3 text-xs text-musgo">
                  Imposto abaixo de R$ 10 trazido de meses anteriores: {brl(m.deferredInCents)}. Acumulado para o próximo mês:{' '}
                  {brl(m.deferredOutCents)}.
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}
