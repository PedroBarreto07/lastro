import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkline } from '../components/charts/Sparkline';
import { useSession } from '../components/MarketStatus';
import { Segmented } from '../components/Segmented';
import { useLiveQuote, useMarket } from '../context/MarketContext';
import { useSearch } from '../context/SearchContext';
import { useTradeSheet } from '../context/TradeSheetContext';
import { useMovers, useSparklines, useToggleWatch, useWatchlist } from '../hooks/usePortfolio';
import { brl, indexValue, pctSigned, timeLabel, toneOf, toneText } from '../lib/format';
import type { Asset, Mover, Quote } from '../lib/types';

export default function MarketPage() {
  const { openSearch } = useSearch();
  const { data: watchlist = [], isLoading } = useWatchlist();
  const { data: movers } = useMovers();
  const { watch } = useMarket();
  const tickers = useMemo(() => watchlist.map((a) => a.ticker), [watchlist]);
  const { data: sparks } = useSparklines([...tickers, 'IBOV', 'USDBRL']);
  const [tab, setTab] = useState<'gainers' | 'losers'>('gainers');

  useEffect(() => (tickers.length ? watch(tickers) : undefined), [tickers, watch]);

  return (
    <main id="conteudo" className="mx-auto max-w-7xl px-4 pb-32 pt-6 md:px-8 lg:pb-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Mercado</h1>
          <p className="mt-1 text-musgo">Cotações da B3, seus favoritos e o que mais se moveu hoje.</p>
        </div>
      </div>

      <button
        type="button"
        onClick={openSearch}
        className="mt-5 flex min-h-14 w-full items-center gap-3 rounded-2xl border border-linha bg-folha px-5 text-left text-musgo shadow-folha transition-colors hover:border-musgo/40"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-3.5-3.5" strokeLinecap="round" />
        </svg>
        <span className="flex-1">Buscar qualquer ação, FII ou ETF da B3…</span>
        <span className="kbd hidden sm:inline">/</span>
      </button>

      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <SessionCard />
        {(movers?.indexes ?? [{ ticker: 'IBOV', name: 'Ibovespa', unit: 'pts' as const, quote: null }, { ticker: 'USDBRL', name: 'Dólar comercial', unit: 'BRL' as const, quote: null }]).map((i) => (
          <IndexCard key={i.ticker} ticker={i.ticker} name={i.name} unit={i.unit} fallback={i.quote} spark={sparks?.[i.ticker]} />
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="cartao p-4 sm:p-5" aria-labelledby="favoritos">
          <div className="flex items-baseline justify-between">
            <h2 id="favoritos" className="text-lg font-bold">
              Favoritos <span className="font-normal text-musgo">({watchlist.length})</span>
            </h2>
            <button type="button" className="text-sm font-semibold text-tinta" onClick={openSearch}>
              + Adicionar
            </button>
          </div>
          {isLoading ? (
            <div className="mt-4 space-y-2">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-16 animate-pulse rounded-2xl bg-papel" />
              ))}
            </div>
          ) : watchlist.length === 0 ? (
            <p className="mt-6 rounded-2xl bg-papel px-4 py-8 text-center text-musgo">
              Sua lista está vazia. Abra um ativo e toque na estrela para acompanhá-lo aqui.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-linha" data-testid="watchlist">
              <AnimatePresence initial={false}>
                {watchlist.map((a) => (
                  <WatchRow key={a.ticker} asset={a} spark={sparks?.[a.ticker]} />
                ))}
              </AnimatePresence>
            </ul>
          )}
        </section>

        <section className="cartao p-4 sm:p-5" aria-labelledby="movers">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="movers" className="text-lg font-bold">
              Destaques do dia
            </h2>
            <Segmented<'gainers' | 'losers'>
              size="sm"
              label="Destaques"
              value={tab}
              onChange={setTab}
              options={[
                { value: 'gainers', label: 'Altas', activeClass: 'bg-alta' },
                { value: 'losers', label: 'Baixas', activeClass: 'bg-baixa' },
              ]}
            />
          </div>
          {movers ? (
            <MoversList list={movers[tab]} />
          ) : (
            <div className="mt-4 space-y-2">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="h-12 animate-pulse rounded-2xl bg-papel" />
              ))}
            </div>
          )}
          {movers && (
            <p className="mt-3 text-xs text-musgo">
              Entre {movers.universeSize} ações líquidas do Ibovespa · atualizado às {timeLabel(movers.asOf)}
            </p>
          )}
        </section>
      </div>
    </main>
  );
}

/** Pregão: fase atual, contagem regressiva e a linha do tempo do dia com o "agora". */
function SessionCard() {
  const s = useSession();
  const parts = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: 'numeric', hourCycle: 'h23', timeZone: 'America/Sao_Paulo' }).formatToParts(new Date());
  const part = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  const minutes = part('hour') * 60 + part('minute');
  const start = 9 * 60;
  const end = 18 * 60;
  const pos = (m: number) => `${((Math.min(end, Math.max(start, m)) - start) / (end - start)) * 100}%`;
  const color = s.phase === 'open' ? 'text-alta' : s.phase === 'closed' ? 'text-musgo' : 'text-aviso';
  return (
    <section className="cartao p-5" aria-labelledby="pregao">
      <h2 id="pregao" className="text-sm font-semibold text-musgo">
        Pregão B3
      </h2>
      <p className={`mt-1 text-2xl font-extrabold ${color}`}>{s.label}</p>
      <p className="text-sm text-musgo">{s.detail}</p>
      <div className="relative mt-4 h-2 rounded-full bg-realce" aria-hidden>
        <span className="absolute inset-y-0 rounded-full bg-aviso/50" style={{ left: pos(9 * 60 + 45), width: `calc(${pos(10 * 60)} - ${pos(9 * 60 + 45)})` }} />
        <span className="absolute inset-y-0 rounded-full bg-alta/60" style={{ left: pos(10 * 60), width: `calc(${pos(16 * 60 + 55)} - ${pos(10 * 60)})` }} />
        <span className="absolute inset-y-0 rounded-full bg-aviso/50" style={{ left: pos(16 * 60 + 55), width: `calc(${pos(17 * 60)} - ${pos(16 * 60 + 55)})` }} />
        {minutes >= start && minutes <= end && <span className="absolute -top-1 h-4 w-0.5 rounded bg-grafite" style={{ left: pos(minutes) }} />}
      </div>
      <div className="mt-1.5 flex justify-between text-[0.68rem] text-musgo" aria-hidden>
        <span>9h</span>
        <span>10h abertura</span>
        <span>17h</span>
        <span>18h</span>
      </div>
    </section>
  );
}

function IndexCard({ ticker, name, unit, fallback, spark }: { ticker: string; name: string; unit: 'pts' | 'BRL'; fallback: Quote | null; spark?: number[] }) {
  const live = useLiveQuote(ticker) ?? fallback;
  return (
    <Link to={`/indice/${ticker}`} className="cartao flex items-center justify-between gap-4 p-5 transition-colors hover:border-musgo/40">
      <div>
        <h2 className="text-sm font-semibold text-musgo">{name}</h2>
        <p className="num mt-1 text-2xl font-extrabold">{live ? indexValue(live.priceCents, unit) : '—'}</p>
        {live && <p className={`num text-sm font-semibold ${toneText[toneOf(live.changePct)]}`}>{pctSigned(live.changePct)} hoje</p>}
      </div>
      <Sparkline values={spark ?? []} width={110} height={44} />
    </Link>
  );
}

function WatchRow({ asset, spark }: { asset: Asset; spark?: number[] }) {
  const reduce = useReducedMotion();
  const q = useLiveQuote(asset.ticker);
  const toggle = useToggleWatch();
  const { openTrade } = useTradeSheet();
  return (
    <motion.li
      layout={!reduce}
      initial={reduce ? false : { opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, x: 30, height: 0 }}
      className="group flex items-center gap-3 py-2.5"
    >
      <Link to={`/ativo/${asset.ticker}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl">
        <span className="min-w-0 flex-1">
          <span className="block font-bold">{asset.ticker}</span>
          <span className="block truncate text-xs text-musgo">{asset.name}</span>
        </span>
        <Sparkline values={spark ?? []} width={80} height={30} className="hidden sm:block" />
        <span className="num w-24 text-right">
          <span className="block font-semibold">{q ? brl(q.priceCents) : '—'}</span>
          {q && <span className={`block text-xs font-semibold ${toneText[toneOf(q.changePct)]}`}>{pctSigned(q.changePct)}</span>}
        </span>
      </Link>
      <button
        type="button"
        className="botao-secundario hidden min-h-9 px-3 text-xs sm:inline-flex sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
        onClick={() => openTrade({ ticker: asset.ticker })}
      >
        Negociar
      </button>
      <button
        type="button"
        onClick={() => toggle.mutate({ asset, on: false })}
        className="grid h-9 w-9 place-items-center rounded-full text-aviso hover:bg-realce"
        aria-label={`Remover ${asset.ticker} dos favoritos`}
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
          <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" />
        </svg>
      </button>
    </motion.li>
  );
}

function MoversList({ list }: { list: Mover[] }) {
  const reduce = useReducedMotion();
  const max = Math.max(...list.map((m) => Math.abs(m.changePct)), 0.01);
  if (list.length === 0) return <p className="mt-6 text-center text-sm text-musgo">Nada por aqui hoje.</p>;
  return (
    <ol className="mt-3 space-y-1.5">
      {list.map((m, i) => (
        <motion.li key={m.ticker} initial={reduce ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
          <Link to={`/ativo/${m.ticker}`} className="relative flex items-center gap-3 overflow-hidden rounded-2xl px-3 py-2.5 hover:bg-realce">
            <motion.span
              aria-hidden
              className={`absolute inset-y-0 left-0 ${m.changePct >= 0 ? 'bg-alta/10' : 'bg-baixa/10'}`}
              initial={reduce ? false : { width: 0 }}
              animate={{ width: `${(Math.abs(m.changePct) / max) * 100}%` }}
              transition={{ duration: 0.7, delay: 0.1 + i * 0.04, ease: [0.16, 1, 0.3, 1] }}
            />
            <span className="relative w-5 text-xs font-bold text-musgo">{i + 1}</span>
            <span className="relative min-w-0 flex-1">
              <span className="block font-bold">{m.ticker}</span>
              <span className="block truncate text-xs text-musgo">{m.name}</span>
            </span>
            <span className="num relative text-right">
              <span className="block text-sm font-semibold">{brl(m.priceCents)}</span>
              <span className={`block text-xs font-bold ${toneText[toneOf(m.changePct)]}`}>{pctSigned(m.changePct)}</span>
            </span>
          </Link>
        </motion.li>
      ))}
    </ol>
  );
}
