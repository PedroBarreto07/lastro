import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useState } from 'react';
import { useRebalance, useSetTargets, useTargets } from '../hooks/usePortfolio';
import { brl, parseBrlToCents, pct } from '../lib/format';
import { ALL_SECTORS, sectorColor } from '../lib/sectors';
import type { Allocation } from '../lib/types';
import { Sheet } from './Sheet';

/** Metas por setor (definidas pelo usuário) + calculadora de distribuição de aporte. */
export default function AllocationTools({ allocation }: { allocation: Allocation[] }) {
  const { data: targets = [] } = useTargets();
  const [editing, setEditing] = useState(false);
  const [contribution, setContribution] = useState('1.000,00');
  const cents = parseBrlToCents(contribution) ?? 0;
  const [debounced, setDebounced] = useState(cents);
  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(cents), 350);
    return () => window.clearTimeout(id);
  }, [cents]);

  const hasTargets = targets.length > 0;
  const { data: plan, error } = useRebalance(debounced, hasTargets && debounced > 0);

  return (
    <div className="border-t border-linha pt-5 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-bold">Distribuir um aporte</h3>
        <button type="button" className="botao-secundario" onClick={() => setEditing(true)}>
          {hasTargets ? 'Editar metas' : 'Definir metas'}
        </button>
      </div>

      {!hasTargets ? (
        <p className="mt-2 text-sm text-musgo">
          Defina quanto você quer em cada setor. O Lastro calcula como dividir o próximo aporte para chegar mais perto das suas metas.
        </p>
      ) : (
        <>
          <label htmlFor="contribution" className="mt-3 block text-sm text-musgo">
            Quanto você vai aportar?
          </label>
          <div className="mt-1 flex items-center gap-2">
            <span className="text-musgo" aria-hidden>
              R$
            </span>
            <input
              id="contribution"
              inputMode="decimal"
              className="campo num"
              value={contribution}
              onChange={(e) => setContribution(e.target.value)}
            />
          </div>
          {error ? (
            <p className="mt-3 text-sm text-baixa">{(error as Error).message}</p>
          ) : plan ? (
            <ul className="mt-4 space-y-2.5" aria-label="Sugestão de distribuição do aporte">
              {plan.rows
                .filter((r) => r.suggestedCents > 0)
                .sort((a, b) => b.suggestedCents - a.suggestedCents)
                .map((r) => (
                  <li key={r.sector}>
                    <div className="flex items-baseline justify-between text-sm">
                      <span className="flex items-center gap-2">
                        <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: sectorColor(r.sector) }} />
                        {r.sector}
                      </span>
                      <span className="num font-semibold">{brl(r.suggestedCents)}</span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-papel" aria-hidden>
                      <motion.div
                        className="h-full rounded-full"
                        style={{ background: sectorColor(r.sector) }}
                        initial={{ width: 0 }}
                        animate={{ width: `${(r.suggestedCents / Math.max(1, plan.contributionCents)) * 100}%` }}
                        transition={{ type: 'spring', stiffness: 160, damping: 24 }}
                      />
                    </div>
                    <p className="num mt-0.5 text-xs text-musgo">
                      de {pct(r.currentBps / 100, 1)} para {pct(r.afterBps / 100, 1)} (meta {pct(r.targetBps / 100, 0)})
                    </p>
                  </li>
                ))}
            </ul>
          ) : null}
          {plan && <p className="mt-4 text-xs text-musgo">{plan.disclaimer}</p>}
        </>
      )}

      <AnimatePresence>
        {editing && <TargetsSheet allocation={allocation} current={targets} onClose={() => setEditing(false)} />}
      </AnimatePresence>
    </div>
  );
}

function TargetsSheet({
  allocation,
  current,
  onClose,
}: {
  allocation: Allocation[];
  current: { sector: string; targetBps: number }[];
  onClose(): void;
}) {
  const save = useSetTargets();
  const sectors = useMemo(() => {
    const held = allocation.map((a) => a.sector);
    return [...new Set([...held, ...current.map((c) => c.sector), ...ALL_SECTORS])];
  }, [allocation, current]);
  const [values, setValues] = useState<Record<string, number>>(() =>
    Object.fromEntries(sectors.map((s) => [s, Math.round((current.find((c) => c.sector === s)?.targetBps ?? 0) / 100)])),
  );
  const sum = Object.values(values).reduce((a, b) => a + b, 0);

  return (
    <Sheet title="Metas por setor" subtitle="Quanto da carteira você quer em cada setor. A soma precisa dar 100%." onClose={onClose}>
      <ul className="space-y-4">
        {sectors.map((s) => {
          const weight = allocation.find((a) => a.sector === s)?.weightBps ?? 0;
          return (
            <li key={s}>
              <div className="flex items-baseline justify-between text-sm">
                <label htmlFor={`t-${s}`} className="flex items-center gap-2 font-semibold">
                  <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: sectorColor(s) }} />
                  {s}
                </label>
                <span className="num text-xs text-musgo">hoje {pct(weight / 100, 1)}</span>
              </div>
              <div className="mt-1 flex items-center gap-3">
                <input
                  id={`t-${s}`}
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={values[s] ?? 0}
                  onChange={(e) => setValues((v) => ({ ...v, [s]: Number(e.target.value) }))}
                  className="w-full accent-[rgb(var(--tinta))]"
                  aria-valuetext={`${values[s] ?? 0}%`}
                />
                <span className="num w-12 text-right font-semibold">{values[s] ?? 0}%</span>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="sticky bottom-0 mt-6 flex items-center justify-between gap-3 border-t border-linha bg-folha pt-4">
        <p className={`num font-semibold ${sum === 100 ? 'text-alta' : 'text-baixa'}`} aria-live="polite">
          Soma: {sum}%
        </p>
        <button
          type="button"
          className="botao-primario"
          disabled={sum !== 100 && sum !== 0}
          onClick={() => {
            save.mutate(Object.entries(values).map(([sector, v]) => ({ sector, targetBps: v * 100 })));
            onClose();
          }}
        >
          Salvar metas
        </button>
      </div>
    </Sheet>
  );
}
