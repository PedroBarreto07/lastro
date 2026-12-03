import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { TickerCombobox } from '../components/TickerCombobox';
import { useLiveQuote, useMarket } from '../context/MarketContext';
import { useAlerts, useCreateAlert, useDeleteAlert } from '../hooks/usePortfolio';
import { brl, centsToInput, dayLabel, parseBrlToCents, pctSigned } from '../lib/format';
import type { Alert } from '../lib/types';

export default function AlertsPage() {
  const reduce = useReducedMotion();
  const [params] = useSearchParams();
  const { data: alerts = [], isLoading } = useAlerts();
  const create = useCreateAlert();
  const { watch } = useMarket();
  const [ticker, setTicker] = useState(params.get('ticker') ?? '');
  const [direction, setDirection] = useState<'ABOVE' | 'BELOW'>('ABOVE');
  const [target, setTarget] = useState('');
  const quote = useLiveQuote(ticker || undefined);

  useEffect(() => (ticker ? watch([ticker]) : undefined), [ticker, watch]);
  // sugere um alvo 5% distante da cotação ao trocar de ativo/direção
  useEffect(() => {
    if (quote) setTarget(centsToInput(Math.round(quote.priceCents * (direction === 'ABOVE' ? 1.05 : 0.95))));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ticker, direction, !!quote]);

  const targetCents = parseBrlToCents(target);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!ticker || !targetCents) return;
    create.mutate({ ticker, direction, targetCents });
  };

  const active = alerts.filter((a) => a.active);
  const fired = alerts.filter((a) => !a.active);

  return (
    <main id="conteudo" className="mx-auto max-w-3xl px-4 pb-32 pt-6 md:px-8 lg:pb-16">
      <h1 className="text-3xl font-extrabold tracking-tight">Alertas de preço</h1>
      <p className="mt-1 text-musgo">Avisamos aqui, em tempo real, quando um ativo chegar ao preço que você definir.</p>

      <form onSubmit={submit} className="cartao mt-6 grid gap-4 p-5 sm:grid-cols-2" aria-label="Criar alerta">
        <div className="sm:col-span-2">
          <TickerCombobox value={ticker} onChange={(t) => setTicker(t)} id="alert-ticker" />
          {quote && (
            <p className="num mt-1 text-xs text-musgo" aria-live="polite">
              Agora: {brl(quote.priceCents)} ({pctSigned(quote.changePct)} hoje)
            </p>
          )}
        </div>
        <fieldset>
          <legend className="rotulo">Avisar quando</legend>
          <div className="grid grid-cols-2 rounded-full bg-papel p-1">
            {(
              [
                ['ABOVE', 'Subir até'],
                ['BELOW', 'Cair até'],
              ] as const
            ).map(([d, label]) => (
              <label key={d} className="relative cursor-pointer">
                <input type="radio" name="direction" className="peer sr-only" checked={direction === d} onChange={() => setDirection(d)} />
                {direction === d && (
                  <motion.span layoutId="dir-pill" className="absolute inset-0 rounded-full bg-grafite" transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 500, damping: 36 }} />
                )}
                <span
                  className={`relative flex min-h-10 items-center justify-center rounded-full text-sm font-semibold peer-focus-visible:outline peer-focus-visible:outline-[3px] peer-focus-visible:outline-tinta ${
                    direction === d ? 'text-papel' : 'text-musgo'
                  }`}
                >
                  {label}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <div>
          <label htmlFor="target" className="rotulo">
            Preço-alvo (R$)
          </label>
          <input id="target" inputMode="decimal" className="campo num" value={target} onChange={(e) => setTarget(e.target.value)} />
        </div>
        <button type="submit" className="botao-primario sm:col-span-2" disabled={!ticker || !targetCents}>
          Criar alerta
        </button>
      </form>

      <section className="mt-8" aria-labelledby="ativos">
        <h2 id="ativos" className="mb-3 text-lg font-bold">
          Ativos <span className="font-normal text-musgo">({active.length})</span>
        </h2>
        {isLoading ? (
          <div className="cartao h-20 animate-pulse" />
        ) : active.length === 0 ? (
          <p className="cartao px-6 py-8 text-center text-musgo">Nenhum alerta ativo. Crie um acima.</p>
        ) : (
          <ul className="space-y-2">
            <AnimatePresence initial={false}>
              {active.map((a) => (
                <AlertRow key={a.id} alert={a} />
              ))}
            </AnimatePresence>
          </ul>
        )}
      </section>

      {fired.length > 0 && (
        <section className="mt-8" aria-labelledby="disparados">
          <h2 id="disparados" className="mb-3 text-lg font-bold">
            Disparados
          </h2>
          <ul className="space-y-2">
            {fired.map((a) => (
              <AlertRow key={a.id} alert={a} />
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}

function AlertRow({ alert: a }: { alert: Alert }) {
  const reduce = useReducedMotion();
  const quote = useLiveQuote(a.active ? a.ticker : undefined);
  const remove = useDeleteAlert();
  const price = quote?.priceCents;
  // distância percorrida até o alvo, a partir de ±10% (só visual)
  const distancePct = price ? ((a.targetCents - price) / price) * 100 : null;
  const progress = distancePct === null ? 0 : Math.max(0, Math.min(1, 1 - Math.abs(distancePct) / 10));

  return (
    <motion.li
      layout={!reduce}
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: -6 }}
      animate={{ opacity: a.pending ? 0.6 : 1, y: 0 }}
      exit={{ opacity: 0 }}
      className={`cartao flex items-center gap-4 px-4 py-3 ${!a.active ? 'border-tinta/40' : ''}`}
      data-testid="alert-row"
    >
      <div className="min-w-0 flex-1">
        <p className="font-bold">
          {a.ticker} {a.direction === 'ABOVE' ? 'subir até' : 'cair até'} <span className="num">{brl(a.targetCents)}</span>
        </p>
        {a.active ? (
          <>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-papel" aria-hidden>
              <motion.div className="h-full rounded-full bg-tinta" animate={{ width: `${progress * 100}%` }} transition={{ type: 'spring', stiffness: 120, damping: 20 }} />
            </div>
            <p className="num mt-1 text-xs text-musgo">
              {price ? `Agora ${brl(price)}, faltam ${pctSigned(distancePct ?? 0)}` : 'Aguardando cotação…'}
            </p>
          </>
        ) : (
          <p className="num mt-0.5 text-xs text-tinta">
            Disparou a {brl(a.triggeredPriceCents ?? a.targetCents)} em {a.triggeredAt ? dayLabel(a.triggeredAt.slice(0, 10)) : '—'}
          </p>
        )}
      </div>
      <button
        type="button"
        className="botao-secundario"
        onClick={() => remove.mutate(a.id)}
        disabled={a.pending}
        aria-label={`Excluir alerta de ${a.ticker}`}
      >
        Excluir
      </button>
    </motion.li>
  );
}
