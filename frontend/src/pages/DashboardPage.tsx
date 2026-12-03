import { motion, useReducedMotion } from 'framer-motion';
import { lazy, Suspense, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LineChart } from '../components/charts/LineChart';
import { PositionItem } from '../components/PositionItem';
import { PrivacyToggle } from '../components/PrivacyToggle';
import { RollingNumber } from '../components/RollingNumber';
import { Segmented } from '../components/Segmented';
import { useAuth } from '../context/AuthContext';
import { useQuoteVersion } from '../context/MarketContext';
import { useSearch } from '../context/SearchContext';
import { useTradeSheet } from '../context/TradeSheetContext';
import { useOrders, usePerformance, useSummary } from '../hooks/usePortfolio';
import { brl, brlSigned, dayLabel, pct, pctSigned, qty, toneOf, toneText } from '../lib/format';

// Componentes pesados ficam fora do bundle inicial
const Donut = lazy(() => import('../components/charts/Donut').then((m) => ({ default: m.Donut })));
const AllocationTools = lazy(() => import('../components/AllocationTools'));

const RANGES = [
  { value: '30', label: '1M' },
  { value: '90', label: '3M' },
  { value: '365', label: '1A' },
  { value: '1100', label: 'Tudo' },
];

function greeting() {
  const h = Number(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone: 'America/Sao_Paulo' }).format(new Date()));
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
}

export default function DashboardPage() {
  const reduce = useReducedMotion();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { openTrade, openMoney } = useTradeSheet();
  const { openSearch } = useSearch();
  const { data: summary, isLoading, isError, refetch } = useSummary();
  const { data: pending = [] } = useOrders('PENDING');
  const [days, setDays] = useState('90');
  const { data: perf, isFetching: perfLoading } = usePerformance(Number(days));
  const [scrub, setScrub] = useState<number | null>(null);
  const { version, get } = useQuoteVersion();

  // Totais recalculados a cada tick do stream
  const live = useMemo(() => {
    if (!summary) return null;
    let stocks = 0,
      day = 0;
    for (const p of summary.positions) {
      const q = get(p.ticker);
      stocks += (q?.priceCents ?? p.priceCents) * p.quantity;
      day += q ? q.changeCents * p.quantity : p.dayChangeCents;
    }
    const equity = stocks + summary.cashCents;
    const prev = equity - day;
    return {
      stocks,
      equity,
      day,
      dayPct: prev ? (day / prev) * 100 : 0,
      unrealized: stocks - summary.totalCostCents,
      unrealizedPct: summary.totalCostCents ? ((stocks - summary.totalCostCents) / summary.totalCostCents) * 100 : 0,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [summary, version]);

  const points = useMemo(
    () => (perf?.points ?? []).map((p) => ({ day: p.day, value: p.valueCents, baseline: p.investedCents })),
    [perf],
  );
  // o último ponto acompanha o valor ao vivo
  const chartPoints = useMemo(() => {
    if (!live || points.length === 0) return points;
    const copy = points.slice();
    copy[copy.length - 1] = { ...copy[copy.length - 1], value: live.equity };
    return copy;
  }, [points, live]);
  const scrubbed = scrub !== null ? chartPoints[scrub] : null;

  if (isLoading) return <DashboardSkeleton />;
  if (isError || !summary || !live) {
    return (
      <main id="conteudo" className="mx-auto max-w-7xl px-4 py-16 text-center md:px-8">
        <p role="alert">Não foi possível carregar a carteira. Verifique se a API está rodando em localhost:3000.</p>
        <button type="button" className="botao-secundario mt-4" onClick={() => void refetch()}>
          Tentar de novo
        </button>
      </main>
    );
  }

  const hasMoney = summary.cashCents > 0 || summary.positions.length > 0;
  const stocksShare = live.equity > 0 ? (live.stocks / live.equity) * 100 : 0;

  return (
    <main id="conteudo" className="mx-auto max-w-7xl sensivel px-4 pb-32 pt-6 md:px-8 lg:pb-16">
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        {/* Patrimônio — o número é o protagonista */}
        <section aria-labelledby="patrimonio" className="pt-2">
          <div className="flex items-center gap-1">
            <h1 id="patrimonio" className="text-sm font-semibold text-musgo">
              {greeting()}, {user?.name.split(' ')[0]} · Patrimônio total
            </h1>
            <PrivacyToggle className="-my-2 inline-flex h-9 w-9 items-center justify-center rounded-full text-musgo transition-colors hover:bg-realce hover:text-grafite" />
          </div>
          <RollingNumber
            value={brl(live.equity)}
            raw={live.equity}
            className="mt-1 text-[2.6rem] font-extrabold leading-none tracking-tight sm:text-5xl"
            label={`Patrimônio total: ${brl(live.equity)}`}
          />
          <p className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
            <span className={`num font-semibold ${toneText[toneOf(live.day)]}`}>
              {brlSigned(Math.round(live.day))} ({pctSigned(live.dayPct)}) hoje
            </span>
            {summary.positions.length > 0 && (
              <span className="text-musgo">
                Resultado em aberto{' '}
                <span className={`num font-semibold ${toneText[toneOf(live.unrealized)]}`}>
                  {brlSigned(live.unrealized)} ({pctSigned(live.unrealizedPct)})
                </span>
              </span>
            )}
            {summary.realizedCents !== 0 && (
              <span className="text-musgo">
                Realizado <span className={`num font-semibold ${toneText[toneOf(summary.realizedCents)]}`}>{brlSigned(summary.realizedCents)}</span>
              </span>
            )}
          </p>

          {/* Composição: ações × saldo */}
          {live.equity > 0 && (
            <div className="mt-5 max-w-xl">
              <div className="flex h-2.5 overflow-hidden rounded-full bg-realce" aria-hidden>
                <motion.span
                  className="h-full bg-tinta"
                  initial={reduce ? false : { width: 0 }}
                  animate={{ width: `${stocksShare}%` }}
                  transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
                />
              </div>
              <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-musgo">
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-tinta" aria-hidden /> Em ações <b className="num text-grafite">{brl(live.stocks)}</b> ({pct(stocksShare, 0)})
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-musgo/40" aria-hidden /> Em conta <b className="num text-grafite">{brl(summary.cashCents)}</b> ({pct(100 - stocksShare, 0)})
                </span>
              </p>
            </div>
          )}
        </section>

        {/* Conta */}
        <section className="cartao flex flex-col gap-4 p-5" aria-labelledby="conta-titulo">
          <div>
            <h2 id="conta-titulo" className="text-sm font-semibold text-musgo">
              Disponível para investir
            </h2>
            <p className="num mt-1 text-3xl font-extrabold tracking-tight" data-testid="available">
              {brl(summary.availableCents)}
            </p>
            {summary.reservedCents > 0 && (
              <p className="mt-1 text-xs text-musgo">
                <span className="num">+ {brl(summary.reservedCents)}</span> reservados em{' '}
                <Link to="/ordens?status=PENDING" className="font-semibold text-tinta underline-offset-2 hover:underline">
                  ordens abertas
                </Link>
              </p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="botao-compra min-h-11 text-sm" onClick={() => openMoney('deposit')}>
              Depositar
            </button>
            <button type="button" className="botao-secundario" onClick={() => openMoney('withdraw')} disabled={summary.availableCents <= 0}>
              Sacar
            </button>
          </div>
          <button type="button" className="botao-primario min-h-11 text-sm" onClick={() => openTrade()}>
            Negociar
          </button>
        </section>
      </div>

      {!hasMoney || summary.positions.length === 0 ? (
        <Onboarding deposited={summary.cashCents > 0} onDeposit={() => openMoney('deposit')} onSearch={openSearch} onMarket={() => navigate('/mercado')} />
      ) : null}

      {chartPoints.length > 1 && (
        <section className="cartao mt-6 p-4 sm:p-6" aria-labelledby="evolucao">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="evolucao" className="font-bold">
                Evolução do patrimônio
              </h2>
              <p className="num text-sm text-musgo" aria-live="polite">
                {scrubbed
                  ? `${dayLabel(scrubbed.day)}: ${brl(scrubbed.value)} (depositado ${brl(scrubbed.baseline ?? 0)})`
                  : perf
                    ? `Rendimento no período, descontando depósitos: ${brlSigned(perf.gainCents)}`
                    : 'Carregando…'}
              </p>
            </div>
            <Segmented size="sm" label="Período do gráfico" value={days} onChange={setDays} options={RANGES} />
          </div>
          <div className={`sensivel-bloco mt-4 transition-opacity ${perfLoading ? 'opacity-60' : ''}`}>
            <LineChart
              points={chartPoints}
              height={240}
              label="Evolução do patrimônio. Arraste ou use as setas para ver cada dia."
              describe={(p) => `${dayLabel(p.day)}: patrimônio ${brl(p.value)}, depositado ${brl(p.baseline ?? 0)}`}
              onScrub={setScrub}
            />
          </div>
          <p className="mt-3 flex gap-5 text-xs text-musgo" aria-hidden>
            <span className="flex items-center gap-2">
              <span className="h-0.5 w-5 bg-tinta" /> Patrimônio (ações + saldo)
            </span>
            <span className="flex items-center gap-2">
              <span className="h-0 w-5 border-t-2 border-dashed border-musgo" /> Depósitos líquidos
            </span>
          </p>
        </section>
      )}

      {pending.length > 0 && (
        <section className="cartao mt-6 p-4 sm:p-5" aria-labelledby="abertas">
          <div className="flex items-baseline justify-between">
            <h2 id="abertas" className="font-bold">
              Ordens abertas <span className="font-normal text-musgo">({pending.length})</span>
            </h2>
            <Link to="/ordens?status=PENDING" className="text-sm font-semibold text-tinta">
              Ver todas
            </Link>
          </div>
          <ul className="mt-3 flex gap-2 overflow-x-auto pb-1 sem-barra">
            {pending.slice(0, 6).map((o) => (
              <li key={o.id} className="shrink-0">
                <Link to={`/ativo/${o.ticker}`} className="flex items-center gap-3 rounded-2xl border border-linha px-3 py-2 text-sm hover:bg-realce">
                  <span className={`selo ${o.side === 'BUY' ? 'bg-alta/15 text-alta' : 'bg-baixa/15 text-baixa'}`}>{o.side === 'BUY' ? 'Compra' : 'Venda'}</span>
                  <span className="num">
                    <b>{qty(o.quantity)} {o.ticker}</b> a {brl(o.limitPriceCents ?? 0)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {summary.positions.length > 0 && (
        <div className="mt-6 grid gap-6">
          <section aria-labelledby="posicoes" className="min-w-0">
            <div className="mb-3 flex items-baseline justify-between">
              <h2 id="posicoes" className="text-lg font-bold">
                Minhas ações <span className="font-normal text-musgo">({summary.positions.length})</span>
              </h2>
              <span className="text-xs text-musgo md:hidden">Deslize para ver mais</span>
            </div>
            <div className="md:cartao md:p-2">
              <div className="hidden grid-cols-[minmax(10rem,1.6fr)_1fr_1fr_1fr_1fr] gap-4 px-4 py-2 text-xs font-semibold text-musgo md:grid" aria-hidden>
                <span>Ativo</span>
                <span className="text-right">Cotação</span>
                <span className="text-right">Posição</span>
                <span className="text-right">Resultado</span>
                <span className="text-right">Peso</span>
              </div>
              <ul
                data-testid="positions"
                className="scroll-snap-x -mx-4 flex gap-3 overflow-x-auto px-4 pb-2 md:mx-0 md:block md:space-y-0.5 md:overflow-visible md:px-0 md:pb-0"
              >
                {summary.positions.map((p) => (
                  <PositionItem key={p.ticker} position={p} onOpen={(pos) => navigate(`/ativo/${pos.ticker}`)} />
                ))}
              </ul>
            </div>
          </section>

          <section className="cartao p-5 sm:p-6" aria-labelledby="alocacao">
            <h2 id="alocacao" className="mb-4 text-lg font-bold">
              Alocação por setor
            </h2>
            <Suspense fallback={<div className="h-56 animate-pulse rounded-2xl bg-papel" />}>
              <div className="grid gap-8 lg:grid-cols-[1.2fr_1fr] lg:gap-10">
                <Donut allocation={summary.allocation} />
                <AllocationTools allocation={summary.allocation} />
              </div>
            </Suspense>
          </section>
        </div>
      )}
    </main>
  );
}

/** Primeiros passos de uma conta nova: depositar → encontrar um ativo → enviar a ordem. */
function Onboarding({ deposited, onDeposit, onSearch, onMarket }: { deposited: boolean; onDeposit(): void; onSearch(): void; onMarket(): void }) {
  const reduce = useReducedMotion();
  const steps = [
    { title: 'Deposite na sua conta', text: 'Pix simulado, cai na hora. O dinheiro é fictício.', done: deposited, action: onDeposit, cta: 'Depositar' },
    { title: 'Encontre uma ação', text: 'Busque qualquer ativo da B3 e veja o gráfico desde a estreia na bolsa.', done: false, action: onSearch, cta: 'Buscar ativo' },
    { title: 'Envie sua primeira ordem', text: 'A mercado ou limitada, com saldo e taxas calculados na hora.', done: false, action: onMarket, cta: 'Ver o mercado' },
  ];
  const current = steps.findIndex((s) => !s.done);
  return (
    <section className="cartao mt-6 overflow-hidden" aria-labelledby="comecar" data-testid="onboarding">
      <div className="border-b border-linha px-5 py-4 sm:px-6">
        <h2 id="comecar" className="text-lg font-bold">
          Comece a investir em 3 passos
        </h2>
        <p className="text-sm text-musgo">Uma corretora de verdade, com dinheiro de mentira: cotações reais da B3, sem risco.</p>
      </div>
      <ol className="grid divide-y divide-linha md:grid-cols-3 md:divide-x md:divide-y-0">
        {steps.map((s, i) => (
          <motion.li
            key={s.title}
            initial={reduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08 }}
            className={`flex flex-col gap-3 p-5 sm:p-6 ${i === current ? 'bg-tinta/[0.04]' : ''}`}
          >
            <span
              className={`grid h-9 w-9 place-items-center rounded-full text-sm font-extrabold ${
                s.done ? 'bg-alta text-sobre' : i === current ? 'bg-tinta text-sobre' : 'bg-realce text-musgo'
              }`}
              aria-hidden
            >
              {s.done ? '✓' : i + 1}
            </span>
            <div>
              <h3 className="font-bold">
                {s.title}
                {s.done && <span className="sr-only"> (concluído)</span>}
              </h3>
              <p className="mt-0.5 text-sm text-musgo">{s.text}</p>
            </div>
            {!s.done && (
              <button type="button" onClick={s.action} className={`${i === current ? 'botao-primario' : 'botao-secundario'} mt-auto self-start`}>
                {s.cta}
              </button>
            )}
          </motion.li>
        ))}
      </ol>
    </section>
  );
}

function DashboardSkeleton() {
  return (
    <main id="conteudo" className="mx-auto max-w-7xl px-4 pt-8 md:px-8" aria-busy="true" aria-label="Carregando carteira">
      <div className="h-4 w-40 animate-pulse rounded bg-linha" />
      <div className="mt-3 h-12 w-72 animate-pulse rounded-xl bg-linha" />
      <div className="cartao mt-8 h-72 animate-pulse" />
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="cartao h-64 animate-pulse" />
        <div className="cartao h-64 animate-pulse" />
      </div>
    </main>
  );
}
