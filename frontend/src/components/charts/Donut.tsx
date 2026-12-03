import { motion, useReducedMotion } from 'framer-motion';
import { useState } from 'react';
import { brl, pct } from '../../lib/format';
import { sectorColor } from '../../lib/sectors';
import type { Allocation } from '../../lib/types';

const SIZE = 220;
const R = 84;
const STROKE = 26;
const C = 2 * Math.PI * R;
const TARGET_R = R + STROKE / 2 + 7;
const TARGET_C = 2 * Math.PI * TARGET_R;

/**
 * Alocação por setor (anel interno) com as metas do usuário (anel fino externo).
 * A legenda é a interface acessível: cada item é focável e destaca o setor no anel.
 */
export function Donut({ allocation }: { allocation: Allocation[] }) {
  const reduce = useReducedMotion();
  const [focus, setFocus] = useState<string | null>(null);
  const total = allocation.reduce((a, s) => a + s.valueCents, 0);
  const hasTargets = allocation.some((a) => a.targetBps !== null);

  let acc = 0;
  const arcs = allocation
    .filter((a) => a.valueCents > 0)
    .map((a) => {
      const frac = a.valueCents / (total || 1);
      const arc = { ...a, frac, offset: acc };
      acc += frac;
      return arc;
    });

  let tacc = 0;
  const targetArcs = allocation
    .filter((a) => (a.targetBps ?? 0) > 0)
    .map((a) => {
      const frac = (a.targetBps ?? 0) / 10_000;
      const arc = { ...a, frac, offset: tacc };
      tacc += frac;
      return arc;
    });

  const selected = allocation.find((a) => a.sector === focus);

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
      <div className="relative shrink-0" style={{ width: SIZE, height: SIZE }}>
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} width={SIZE} height={SIZE} className="-rotate-90" aria-hidden>
          <circle cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" className="stroke-realce" strokeWidth={STROKE} />
          {arcs.map((a, i) => (
            <motion.circle
              key={a.sector}
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={R}
              fill="none"
              stroke={sectorColor(a.sector)}
              strokeWidth={focus === a.sector ? STROKE + 6 : STROKE}
              strokeDasharray={`${Math.max(0, a.frac * C - 2)} ${C}`}
              initial={reduce ? false : { strokeDashoffset: C, opacity: 0 }}
              animate={{ strokeDashoffset: -a.offset * C, opacity: focus && focus !== a.sector ? 0.35 : 1 }}
              transition={{ duration: 0.8, delay: reduce ? 0 : i * 0.06, ease: [0.16, 1, 0.3, 1] }}
              onPointerEnter={() => setFocus(a.sector)}
              onPointerLeave={() => setFocus(null)}
            />
          ))}
          {targetArcs.map((a) => (
            <circle
              key={`t-${a.sector}`}
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={TARGET_R}
              fill="none"
              stroke={sectorColor(a.sector)}
              strokeWidth={3}
              strokeDasharray={`${Math.max(0, a.frac * TARGET_C - 3)} ${TARGET_C}`}
              strokeDashoffset={-a.offset * TARGET_C}
              opacity={focus && focus !== a.sector ? 0.25 : 0.9}
            />
          ))}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          {selected ? (
            <>
              <span className="max-w-[8rem] text-xs text-musgo">{selected.sector}</span>
              <span className="num text-2xl font-bold">{pct(selected.weightBps / 100, 1)}</span>
              {selected.targetBps !== null && (
                <span className="num text-xs text-musgo">meta {pct(selected.targetBps / 100, 0)}</span>
              )}
            </>
          ) : (
            <>
              <span className="text-xs text-musgo">{arcs.length} setores</span>
              <span className="num text-lg font-bold">{brl(total)}</span>
            </>
          )}
        </div>
      </div>

      <ul className="w-full space-y-1" aria-label="Alocação por setor">
        {allocation.map((a) => {
          const diff = a.targetBps !== null ? a.weightBps - a.targetBps : null;
          return (
            <li key={a.sector}>
              <button
                type="button"
                onFocus={() => setFocus(a.sector)}
                onBlur={() => setFocus(null)}
                onPointerEnter={() => setFocus(a.sector)}
                onPointerLeave={() => setFocus(null)}
                className={`flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left text-sm transition-colors ${
                  focus === a.sector ? 'bg-papel' : ''
                }`}
                aria-label={`${a.sector}: ${pct(a.weightBps / 100, 1)} da carteira${
                  a.targetBps !== null ? `, meta ${pct(a.targetBps / 100, 0)}` : ', sem meta'
                }`}
              >
                <span aria-hidden className="h-3 w-3 shrink-0 rounded-full" style={{ background: sectorColor(a.sector) }} />
                <span className="flex-1 truncate">{a.sector}</span>
                <span className="num font-semibold">{pct(a.weightBps / 100, 1)}</span>
                {hasTargets && (
                  <span
                    className={`num w-16 text-right text-xs ${
                      diff === null ? 'text-musgo' : Math.abs(diff) < 150 ? 'text-musgo' : diff > 0 ? 'text-baixa' : 'text-tinta'
                    }`}
                  >
                    {a.targetBps === null ? '—' : `meta ${pct(a.targetBps / 100, 0)}`}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
