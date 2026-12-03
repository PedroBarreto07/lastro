import { motion, useReducedMotion } from 'framer-motion';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ProChart } from '../components/charts/ProChart';
import { OrderTicket } from '../components/OrderTicket';
import { RollingNumber } from '../components/RollingNumber';
import { rememberAsset } from '../components/SearchDialog';
import { useLiveQuote, useMarket } from '../context/MarketContext';
import { useSearch } from '../context/SearchContext';
import { useTradeSheet } from '../context/TradeSheetContext';
import {
  useAssetDetail,
  useCancelOrder,
  useCandles,
  useOrders,
  useSaveThesis,
  useSummary,
  useThesis,
  useToggleWatch,
  useWatchlist,
} from '../hooks/usePortfolio';
import { ApiError } from '../lib/api';
import { brl, brlSigned, compact, fullDayLabel, pct, pctSigned, qty, toneOf, toneText } from '../lib/format';
import { sectorColor } from '../lib/sectors';

const TYPE_LABEL: Record<string, string> = { ACAO: 'Ação', FII: 'Fundo imobiliário', ETF: 'ETF' };

export default function AssetPage() {
  const reduce = useReducedMotion();
  const navigate = useNavigate();
  const { ticker: raw = '' } = useParams();
  const ticker = raw.toUpperCase();
  const { watch } = useMarket();
  const { openTrade } = useTradeSheet();
  const { openSearch } = useSearch();
  const { data: detail, error, isLoading } = useAssetDetail(ticker);
  const live = useLiveQuote(ticker);
  const { data: summary } = useSummary();
  const { data: watchlist = [] } = useWatchlist();
  const toggleWatch = useToggleWatch();

  useEffect(() => watch([ticker]), [ticker, watch]);
  useEffect(() => {
    if (detail) rememberAsset({ ticker: detail.ticker, name: detail.name, sector: detail.sector, type: detail.type });
  }, [detail]);
  useEffect(() => {
    document.title = `${ticker} · Lastro`;
    return () => {
      document.title = 'Lastro — corretora simulada';
    };
  }, [ticker]);

  if (error) {
    const notFound = error instanceof ApiError && error.status === 404;
    return (
      <main id="conteudo" className="mx-auto max-w-3xl px-4 py-20 text-center md:px-8">
        <h1 className="text-2xl font-bold">{notFound ? `Não encontramos ${ticker} na B3` : 'Não foi possível carregar o ativo'}</h1>
        <p className="mt-2 text-musgo">{error instanceof ApiError ? error.message : 'Tente de novo em instantes.'}</p>
        <button type="button" className="botao-primario mt-6" onClick={openSearch}>
          Buscar outro ativo
        </button>
      </main>
    );
  }

  const quote = live ?? detail?.quote;
  const position = summary?.positions.find((p) => p.ticker === ticker);
  const watched = watchlist.some((a) => a.ticker === ticker);

  return (
    <main id="conteudo" className="mx-auto max-w-7xl px-4 pb-48 pt-4 md:px-8 lg:pb-16">
      <button type="button" onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/mercado'))} className="mb-3 inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-musgo hover:text-grafite">
        <span aria-hidden>←</span> Voltar
      </button>

      {/* Cabeçalho do ativo */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{ticker}</h1>
            {detail && <span className="selo bg-realce text-musgo">{TYPE_LABEL[detail.type] ?? detail.type}</span>}
            <button
              type="button"
              aria-pressed={watched}
              disabled={!detail}
              onClick={() => detail && toggleWatch.mutate({ asset: detail, on: !watched })}
              className={`grid h-10 w-10 place-items-center rounded-full border transition-colors ${watched ? 'border-aviso/40 bg-aviso/10 text-aviso' : 'border-linha text-musgo hover:text-grafite'}`}
              aria-label={watched ? `Remover ${ticker} dos favoritos` : `Adicionar ${ticker} aos favoritos`}
              title={watched ? 'Nos favoritos' : 'Favoritar'}
            >
              <motion.svg
                key={String(watched)}
                viewBox="0 0 24 24"
                className="h-5 w-5"
                fill={watched ? 'currentColor' : 'none'}
                stroke="currentColor"
                strokeWidth="2"
                strokeLinejoin="round"
                initial={reduce || !watched ? false : { scale: 0.4, rotate: -30 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: 'spring', stiffness: 500, damping: 15 }}
                aria-hidden
              >
                <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" />
              </motion.svg>
            </button>
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-musgo">
            {detail ? (
              <>
                <span className="font-semibold text-grafite">{detail.name}</span>
                <span aria-hidden>·</span>
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: sectorColor(detail.sector) }} />
                  {detail.sector}
                </span>
              </>
            ) : (
              <span className="inline-block h-4 w-48 animate-pulse rounded bg-linha" />
            )}
          </p>
        </div>
        <div className="text-left sm:text-right">
          {quote ? (
            <>
              <RollingNumber value={brl(quote.priceCents)} raw={quote.priceCents} className="text-4xl font-extrabold tracking-tight" label={`Cotação: ${brl(quote.priceCents)}`} />
              <p className={`num mt-1 font-semibold ${toneText[toneOf(quote.changeCents)]}`}>
                {brlSigned(quote.changeCents)} ({pctSigned(quote.changePct)}) hoje
              </p>
              <p className="text-xs text-musgo">
                {quote.source === 'YAHOO' ? 'B3 · atraso de ~15 min' : quote.source === 'STALE' ? 'Última cotação disponível' : 'Cotação simulada'}
              </p>
            </>
          ) : (
            <div className="h-12 w-40 animate-pulse rounded-xl bg-linha" />
          )}
        </div>
      </header>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="grid min-w-0 gap-6">
          <section className="cartao p-3 sm:p-5" aria-label={`Gráfico de ${ticker}`}>
            <ProChart ticker={ticker} />
          </section>

          {detail && <Stats ticker={ticker} />}

          {position && (
            <section className="cartao sensivel p-5" aria-labelledby="posicao">
              <h2 id="posicao" className="font-bold">
                Sua posição
              </h2>
              <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-5">
                {(() => {
                  const price = quote?.priceCents ?? position.priceCents;
                  const value = price * position.quantity;
                  const result = value - position.costCents;
                  return [
                    ['Quantidade', qty(position.quantity)],
                    ['Preço médio', brl(position.avgPriceCents)],
                    ['Valor atual', brl(value)],
                    ['Resultado', `${brlSigned(result)} (${pctSigned(position.costCents ? (result / position.costCents) * 100 : 0)})`, toneText[toneOf(result)]],
                    ['Peso na carteira', pct(position.weightBps / 100, 1)],
                  ].map(([k, v, tone]) => (
                    <div key={k}>
                      <dt className="text-xs text-musgo">{k}</dt>
                      <dd className={`num mt-0.5 font-semibold ${tone ?? ''}`}>{v}</dd>
                    </div>
                  ));
                })()}
              </dl>
            </section>
          )}

          <div className="sensivel">
            <OpenOrders ticker={ticker} />
          </div>
          {detail && <Thesis ticker={ticker} />}
        </div>

        {/* Boleta fixa no desktop */}
        <aside className="hidden lg:block" aria-label="Boleta de negociação">
          <div className="cartao sticky top-24 p-5">
            <h2 className="mb-4 font-bold">Negociar {ticker}</h2>
            {detail ? <OrderTicket ticker={ticker} lockTicker compact /> : <div className="h-96 animate-pulse rounded-2xl bg-papel" />}
            <Link to={`/alertas?ticker=${ticker}`} className="mt-4 block text-center text-sm font-semibold text-tinta">
              Criar alerta de preço
            </Link>
          </div>
        </aside>
      </div>

      {/* Barra de ação no mobile/tablet */}
      {!isLoading && detail && (
        <div className="fixed inset-x-0 bottom-[calc(6rem+env(safe-area-inset-bottom))] z-20 px-4 lg:hidden">
          <div className="mx-auto flex max-w-lg gap-2 rounded-full border border-linha bg-folha/95 p-1.5 shadow-flutuante backdrop-blur-md">
            <button type="button" className="botao-venda flex-1" onClick={() => openTrade({ ticker, side: 'SELL' })}>
              Vender
            </button>
            <button type="button" className="botao-compra flex-1" onClick={() => openTrade({ ticker, side: 'BUY' })}>
              Comprar
            </button>
          </div>
        </div>
      )}
    </main>
  );
}

/** Estatísticas do pregão, 52 semanas, estreia e rentabilidade por período. */
function Stats({ ticker }: { ticker: string }) {
  const { data: detail } = useAssetDetail(ticker);
  const { data: long } = useCandles(ticker, '5y');
  const live = useLiveQuote(ticker);
  const s = detail?.stats;
  const price = live?.priceCents ?? detail?.quote.priceCents ?? 0;

  const returns = useMemo(() => {
    const c = long?.ticker === ticker ? long.candles : [];
    if (!c.length || !price) return [];
    const now = Date.now() / 1000;
    const at = (daysAgo: number) => {
      const t = now - daysAgo * 86_400;
      const first = c.find((x) => x.t >= t);
      return first && c[0].t <= t + 5 * 86_400 ? first.o : null;
    };
    const year = new Date().getFullYear();
    const ytdStart = c.find((x) => new Date(x.t * 1000).getFullYear() === year)?.o ?? null;
    return [
      ['1 mês', at(30)],
      ['6 meses', at(182)],
      ['No ano', ytdStart],
      ['12 meses', at(365)],
      ['5 anos', at(5 * 365 - 5)],
    ].map(([label, base]) => ({ label: label as string, pct: base ? ((price - (base as number)) / (base as number)) * 100 : null }));
  }, [long, ticker, price]);

  if (!s) return null;
  const range52 = s.week52HighCents && s.week52LowCents ? s.week52HighCents - s.week52LowCents : 0;
  const pos52 = range52 ? Math.min(100, Math.max(0, ((price - (s.week52LowCents ?? 0)) / range52) * 100)) : 50;

  return (
    <section className="cartao p-5" aria-labelledby="stats">
      <h2 id="stats" className="font-bold">
        Indicadores
      </h2>
      <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
        {[
          ['Abertura', s.openCents ? brl(s.openCents) : '—'],
          ['Máxima do dia', s.dayHighCents ? brl(s.dayHighCents) : '—'],
          ['Mínima do dia', s.dayLowCents ? brl(s.dayLowCents) : '—'],
          ['Volume (ações)', s.volume ? compact(s.volume) : '—'],
          ['Fech. anterior', detail ? brl(detail.quote.prevCloseCents) : '—'],
          ['Máx. 52 semanas', s.week52HighCents ? brl(s.week52HighCents) : '—'],
          ['Mín. 52 semanas', s.week52LowCents ? brl(s.week52LowCents) : '—'],
          ['Na bolsa desde', s.firstTradeDay ? fullDayLabel(s.firstTradeDay) : '—'],
        ].map(([k, v]) => (
          <div key={k}>
            <dt className="text-xs text-musgo">{k}</dt>
            <dd className="num mt-0.5 font-semibold">{v}</dd>
          </div>
        ))}
      </dl>

      {range52 > 0 && (
        <div className="mt-5">
          <div className="flex justify-between text-xs text-musgo">
            <span>Mín. 52s</span>
            <span>onde o preço está no intervalo de 12 meses</span>
            <span>Máx. 52s</span>
          </div>
          <div className="relative mt-1.5 h-2 rounded-full bg-gradient-to-r from-baixa/40 via-realce to-alta/40" aria-hidden>
            <span className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-folha bg-grafite shadow" style={{ left: `${pos52}%` }} />
          </div>
        </div>
      )}

      {returns.length > 0 && (
        <>
          <h3 className="mt-6 text-sm font-semibold">Rentabilidade (variação do preço)</h3>
          <ul className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-5">
            {returns.map((r) => (
              <li key={r.label} className="rounded-2xl bg-papel px-3 py-2">
                <span className="block text-xs text-musgo">{r.label}</span>
                <span className={`num block font-bold ${r.pct === null ? 'text-musgo' : toneText[toneOf(r.pct)]}`}>{r.pct === null ? '—' : pctSigned(r.pct, 1)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function OpenOrders({ ticker }: { ticker: string }) {
  const { data: pending = [] } = useOrders('PENDING');
  const cancel = useCancelOrder();
  const mine = pending.filter((o) => o.ticker === ticker);
  if (mine.length === 0) return null;
  return (
    <section className="cartao p-5" aria-labelledby="ordens-ativo">
      <h2 id="ordens-ativo" className="font-bold">
        Ordens abertas de {ticker}
      </h2>
      <ul className="mt-3 divide-y divide-linha">
        {mine.map((o) => (
          <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <span className="text-sm">
              <span className={`selo mr-2 ${o.side === 'BUY' ? 'bg-alta/15 text-alta' : 'bg-baixa/15 text-baixa'}`}>{o.side === 'BUY' ? 'Compra' : 'Venda'}</span>
              <span className="num">
                {qty(o.quantity)} a <b>{brl(o.limitPriceCents ?? 0)}</b>
              </span>
            </span>
            <button type="button" className="botao-secundario min-h-9" onClick={() => cancel.mutate(o.id)}>
              Cancelar
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Thesis({ ticker }: { ticker: string }) {
  const { data: thesis } = useThesis(ticker);
  const save = useSaveThesis(ticker);
  const [draft, setDraft] = useState<string | null>(null);
  const text = draft ?? thesis?.text ?? '';
  return (
    <section className="cartao p-5" aria-labelledby="thesis-title">
      <div className="flex items-baseline justify-between">
        <h2 id="thesis-title" className="font-bold">
          Tese de investimento
        </h2>
        <span className="text-xs text-musgo">Privada · cifrada com AES-256-GCM</span>
      </div>
      <label htmlFor="thesis" className="sr-only">
        Tese de investimento para {ticker}
      </label>
      <textarea
        id="thesis"
        className="campo mt-3 min-h-28 resize-y"
        maxLength={4000}
        placeholder="Por que você compraria este ativo? Em que situação venderia?"
        value={text}
        onChange={(e) => setDraft(e.target.value)}
      />
      <div className="mt-2 flex justify-end">
        <button
          type="button"
          className="botao-secundario"
          disabled={draft === null || draft === thesis?.text || save.isPending}
          onClick={() => {
            save.mutate(text);
            setDraft(null);
          }}
        >
          Salvar tese
        </button>
      </div>
    </section>
  );
}
