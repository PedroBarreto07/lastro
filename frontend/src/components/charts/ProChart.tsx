import { AnimatePresence, motion } from 'framer-motion';
import {
  AreaSeries,
  CandlestickSeries,
  ColorType,
  createChart,
  CrosshairMode,
  HistogramSeries,
  LineSeries,
  LineStyle,
  PriceScaleMode,
  type IChartApi,
  type ISeriesApi,
  type MouseEventParams,
  type SeriesType,
  type Time,
  type UTCTimestamp,
} from 'lightweight-charts';
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useLiveQuote } from '../../context/MarketContext';
import { cssColor, useTheme } from '../../context/ThemeContext';
import { useCandles } from '../../hooks/usePortfolio';
import { compact, fullDayLabel, pctSigned, toneOf, toneText } from '../../lib/format';
import { safeStorage } from '../../lib/storage';
import type { Candle, CandleRange } from '../../lib/types';
import { Segmented } from '../Segmented';

type ChartKind = 'candle' | 'line' | 'area';
type Indicator = 'ma20' | 'ma50' | 'ma200' | 'volume';

const RANGES: { value: CandleRange; label: string; title: string }[] = [
  { value: '1d', label: '1D', title: 'Hoje (candles de 5 min)' },
  { value: '5d', label: '5D', title: '5 dias (candles de 15 min)' },
  { value: '1mo', label: '1M', title: '1 mês (candles de 1 hora)' },
  { value: '6mo', label: '6M', title: '6 meses (diário)' },
  { value: 'ytd', label: 'Ano', title: 'Desde 1º de janeiro (diário)' },
  { value: '1y', label: '1A', title: '1 ano (diário)' },
  { value: '5y', label: '5A', title: '5 anos (diário)' },
  { value: 'max', label: 'Máx', title: 'Desde a estreia na bolsa (diário)' },
];

const MA: Record<Exclude<Indicator, 'volume'>, { period: number; color: string; label: string }> = {
  ma20: { period: 20, color: '#E8A33D', label: 'MM20' },
  ma50: { period: 50, color: '#C24D85', label: 'MM50' },
  ma200: { period: 200, color: '#23A39A', label: 'MM200' },
};

const PREFS_KEY = 'lastro.chart';
interface Prefs {
  range: CandleRange;
  kind: ChartKind;
  indicators: Indicator[];
}
function loadPrefs(): Prefs {
  try {
    const p = JSON.parse(safeStorage.get('local', PREFS_KEY) ?? '') as Prefs;
    if (p && RANGES.some((r) => r.value === p.range)) return p;
  } catch {
    /* padrão */
  }
  return { range: '1y', kind: 'candle', indicators: ['volume', 'ma50'] };
}

// Timestamps da B3 deslocados para o horário de Brasília (o gráfico desenha em UTC)
const BRT = -3 * 3600;
const toTime = (t: number) => (t + BRT) as UTCTimestamp;
const reais = (cents: number) => cents / 100;

function sma(candles: Candle[], period: number) {
  const out: { time: UTCTimestamp; value: number }[] = [];
  let sum = 0;
  candles.forEach((c, i) => {
    sum += c.c;
    if (i >= period) sum -= candles[i - period].c;
    if (i >= period - 1) out.push({ time: toTime(c.t), value: reais(sum / period) });
  });
  return out;
}

const priceFmt = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dateTimeFmt = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' });
const dateFmt = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });

export interface ProChartProps {
  ticker: string;
  /** "pts" para índices */
  unit?: 'BRL' | 'pts';
  className?: string;
}

/**
 * Gráfico profissional (TradingView Lightweight Charts):
 *  - candles, linha ou área · volume · médias móveis 20/50/200
 *  - comparação com o Ibovespa em escala percentual
 *  - 1 dia até "Máx" (todo o histórico desde a estreia na bolsa, diário)
 *  - roda/pinça para zoom, arrastar para navegar; teclado: + − ← → 0
 *  - tela cheia, preferências salvas, último candle acompanha a cotação ao vivo
 */
export function ProChart({ ticker, unit = 'BRL', className = '' }: ProChartProps) {
  const { resolved } = useTheme();
  const [prefs, setPrefs] = useState<Prefs>(loadPrefs);
  const [compare, setCompare] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
  const { range, kind, indicators } = prefs;
  const { data, isFetching, isError, refetch } = useCandles(ticker, range);
  const { data: ibov } = useCandles(compare && ticker !== 'IBOV' ? 'IBOV' : '', range);
  const live = useLiveQuote(ticker);

  const hostRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const mainRef = useRef<ISeriesApi<SeriesType> | null>(null);
  const extraRef = useRef<ISeriesApi<SeriesType>[]>([]);

  const candles = useMemo(() => (data?.ticker === ticker ? data.candles : []), [data, ticker]);
  const intraday = data?.intraday ?? false;

  const update = (patch: Partial<Prefs>) =>
    setPrefs((p) => {
      const next = { ...p, ...patch };
      safeStorage.set('local', PREFS_KEY, JSON.stringify(next));
      return next;
    });

  const toggleIndicator = (i: Indicator) =>
    update({ indicators: indicators.includes(i) ? indicators.filter((x) => x !== i) : [...indicators, i] });

  // cria o gráfico uma vez
  useEffect(() => {
    if (!hostRef.current) return;
    const chart = createChart(hostRef.current, {
      autoSize: true,
      crosshair: { mode: CrosshairMode.Normal },
      localization: { locale: 'pt-BR', priceFormatter: (p: number) => priceFmt.format(p) },
      handleScale: { axisPressedMouseMove: { time: true, price: true } },
      timeScale: { rightOffset: 4, barSpacing: 7, minBarSpacing: 0.4 },
    });
    chartRef.current = chart;
    return () => {
      chart.remove();
      chartRef.current = null;
      mainRef.current = null;
      extraRef.current = [];
    };
  }, []);

  // cores do tema (reaplicadas ao trocar claro/escuro)
  const palette = useMemo(
    () => ({
      text: cssColor('musgo'),
      grid: cssColor('linha', 0.55),
      border: cssColor('linha'),
      bg: cssColor('folha'),
      up: cssColor('alta'),
      down: cssColor('baixa'),
      ink: cssColor('tinta'),
      inkSoft: cssColor('tinta', 0.18),
      cross: cssColor('grafite', 0.35),
      label: cssColor('grafite'),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [resolved],
  );

  useEffect(() => {
    chartRef.current?.applyOptions({
      layout: {
        background: { type: ColorType.Solid, color: 'transparent' },
        textColor: palette.text,
        fontFamily: '"Schibsted Grotesk", system-ui, sans-serif',
        attributionLogo: true,
      },
      grid: { vertLines: { color: palette.grid }, horzLines: { color: palette.grid } },
      rightPriceScale: {
        borderColor: palette.border,
        mode: compare ? PriceScaleMode.Percentage : PriceScaleMode.Normal,
        scaleMargins: { top: 0.08, bottom: indicators.includes('volume') ? 0.24 : 0.06 },
      },
      timeScale: { borderColor: palette.border, timeVisible: intraday, secondsVisible: false },
      crosshair: {
        vertLine: { color: palette.cross, labelBackgroundColor: palette.label, style: LineStyle.Dashed },
        horzLine: { color: palette.cross, labelBackgroundColor: palette.label, style: LineStyle.Dashed },
      },
    });
  }, [palette, compare, intraday, indicators]);

  // séries: recriadas quando muda o tipo, os indicadores, a comparação ou os dados
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    for (const s of [mainRef.current, ...extraRef.current]) if (s) chart.removeSeries(s);
    mainRef.current = null;
    extraRef.current = [];
    if (candles.length === 0) return;

    let main: ISeriesApi<SeriesType>;
    if (kind === 'candle') {
      main = chart.addSeries(CandlestickSeries, {
        upColor: palette.up,
        downColor: palette.down,
        wickUpColor: palette.up,
        wickDownColor: palette.down,
        borderVisible: false,
        priceLineColor: palette.ink,
      });
      main.setData(candles.map((c) => ({ time: toTime(c.t), open: reais(c.o), high: reais(c.h), low: reais(c.l), close: reais(c.c) })));
    } else {
      const series =
        kind === 'area'
          ? chart.addSeries(AreaSeries, { lineColor: palette.ink, topColor: palette.inkSoft, bottomColor: 'transparent', lineWidth: 2 })
          : chart.addSeries(LineSeries, { color: palette.ink, lineWidth: 2 });
      series.setData(candles.map((c) => ({ time: toTime(c.t), value: reais(c.c) })));
      main = series;
    }
    mainRef.current = main;

    if (indicators.includes('volume') && candles.some((c) => c.v > 0)) {
      const vol = chart.addSeries(HistogramSeries, { priceFormat: { type: 'volume' }, priceScaleId: 'vol', lastValueVisible: false, priceLineVisible: false });
      vol.priceScale().applyOptions({ scaleMargins: { top: 0.8, bottom: 0 } });
      vol.setData(
        candles.map((c) => ({ time: toTime(c.t), value: c.v, color: c.c >= c.o ? cssColor('alta', 0.35) : cssColor('baixa', 0.35) })),
      );
      extraRef.current.push(vol);
    }
    for (const key of ['ma20', 'ma50', 'ma200'] as const) {
      if (!indicators.includes(key) || candles.length < MA[key].period) continue;
      const line = chart.addSeries(LineSeries, {
        color: MA[key].color,
        lineWidth: 1,
        priceLineVisible: false,
        lastValueVisible: false,
        crosshairMarkerVisible: false,
      });
      line.setData(sma(candles, MA[key].period));
      extraRef.current.push(line);
    }
    if (compare && ibov?.candles.length) {
      const cmp = chart.addSeries(LineSeries, {
        color: cssColor('musgo'),
        lineWidth: 2,
        lineStyle: LineStyle.Dotted,
        priceLineVisible: false,
        title: 'IBOV',
      });
      cmp.setData(ibov.candles.map((c) => ({ time: toTime(c.t), value: reais(c.c) })));
      extraRef.current.push(cmp);
    }
    chart.timeScale().fitContent();
  }, [candles, kind, indicators, compare, ibov, palette]);

  // último candle acompanha a cotação ao vivo
  useEffect(() => {
    const main = mainRef.current;
    const last = candles[candles.length - 1];
    if (!main || !last || !live || live.ticker !== ticker) return;
    const price = live.priceCents;
    try {
      if (kind === 'candle') {
        main.update({ time: toTime(last.t), open: reais(last.o), high: reais(Math.max(last.h, price)), low: reais(Math.min(last.l, price)), close: reais(price) });
      } else {
        main.update({ time: toTime(last.t), value: reais(price) });
      }
    } catch {
      /* série recriada entre ticks */
    }
  }, [live, candles, kind, ticker]);

  // legenda acompanha a cruz
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const onMove = (p: MouseEventParams<Time>) => {
      if (p.time === undefined || !p.point) return setHover(null);
      const t = (p.time as number) - BRT;
      const idx = candles.findIndex((c) => c.t === t);
      setHover(idx >= 0 ? idx : null);
    };
    chart.subscribeCrosshairMove(onMove);
    return () => chart.unsubscribeCrosshairMove(onMove);
  }, [candles]);

  // zoom/navegação por teclado e pelos botões
  const zoom = useCallback((factor: number) => {
    const ts = chartRef.current?.timeScale();
    const r = ts?.getVisibleLogicalRange();
    if (!ts || !r) return;
    const mid = (r.from + r.to) / 2;
    const half = ((r.to - r.from) / 2) * factor;
    ts.setVisibleLogicalRange({ from: mid - half, to: mid + half });
  }, []);
  const pan = useCallback((dir: number) => {
    const ts = chartRef.current?.timeScale();
    const r = ts?.getVisibleLogicalRange();
    if (!ts || !r) return;
    const step = (r.to - r.from) * 0.15 * dir;
    ts.setVisibleLogicalRange({ from: r.from + step, to: r.to + step });
  }, []);
  const reset = useCallback(() => chartRef.current?.timeScale().fitContent(), []);

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const actions: Record<string, () => void> = {
      '+': () => zoom(0.7),
      '=': () => zoom(0.7),
      '-': () => zoom(1.4),
      ArrowLeft: () => pan(-1),
      ArrowRight: () => pan(1),
      '0': reset,
      Escape: () => setExpanded(false),
    };
    const fn = actions[e.key];
    if (fn) {
      e.preventDefault();
      fn();
    }
  };

  useEffect(() => {
    if (!expanded) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onEsc = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && setExpanded(false);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener('keydown', onEsc);
    };
  }, [expanded]);

  // números do cabeçalho: candle sob o cursor ou o período inteiro
  const first = candles[0];
  const last = candles[candles.length - 1];
  const lastClose = live && live.ticker === ticker ? live.priceCents : last?.c;
  const shown = hover !== null ? candles[hover] : null;
  const prevOfShown = hover !== null && hover > 0 ? candles[hover - 1].c : shown?.o;
  const periodPct = first && lastClose ? ((lastClose - first.o) / first.o) * 100 : 0;
  const fmt = (cents: number) => (unit === 'pts' ? Math.round(cents / 100).toLocaleString('pt-BR') : priceFmt.format(cents / 100));
  const when = (c: Candle) => (intraday ? dateTimeFmt : dateFmt).format(new Date((c.t + BRT) * 1000)).replace('.', '');
  const rangeLabel = RANGES.find((r) => r.value === range)?.title ?? '';

  const summary =
    first && lastClose
      ? `Gráfico de ${ticker}, ${rangeLabel}: de ${fmt(first.o)} para ${fmt(lastClose)} (${pctSigned(periodPct)}).`
      : `Gráfico de ${ticker}`;

  return (
    <div
      className={
        expanded
          ? 'fixed inset-0 z-[55] flex flex-col bg-folha p-3 pb-safe sm:p-6'
          : `flex flex-col ${className}`
      }
      data-testid="pro-chart"
    >
      {/* Barra de ferramentas */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="sem-barra -mx-1 max-w-full overflow-x-auto px-1">
          <Segmented size="sm" label="Período do gráfico" value={range} onChange={(v) => update({ range: v })} options={RANGES} />
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Segmented
            size="sm"
            label="Tipo de gráfico"
            value={kind}
            onChange={(v) => update({ kind: v })}
            options={[
              { value: 'candle', label: <CandleIcon />, title: 'Candles' },
              { value: 'line', label: <LineIcon />, title: 'Linha' },
              { value: 'area', label: <AreaIcon />, title: 'Área' },
            ]}
          />
          <button type="button" className="botao-secundario min-h-9 w-9 px-0" onClick={() => setExpanded((x) => !x)} aria-label={expanded ? 'Sair da tela cheia' : 'Tela cheia'} title={expanded ? 'Sair da tela cheia (Esc)' : 'Tela cheia'}>
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              {expanded ? <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" /> : <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />}
            </svg>
          </button>
        </div>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5" role="group" aria-label="Indicadores">
        {(['volume', 'ma20', 'ma50', 'ma200'] as Indicator[]).map((i) => {
          const on = indicators.includes(i);
          const color = i === 'volume' ? undefined : MA[i].color;
          return (
            <button
              key={i}
              type="button"
              aria-pressed={on}
              onClick={() => toggleIndicator(i)}
              className={`inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors ${
                on ? 'border-grafite/30 bg-realce text-grafite' : 'border-linha text-musgo hover:text-grafite'
              }`}
            >
              <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: color ?? 'rgb(var(--musgo))', opacity: on ? 1 : 0.4 }} />
              {i === 'volume' ? 'Volume' : MA[i].label}
            </button>
          );
        })}
        {ticker !== 'IBOV' && (
          <button
            type="button"
            aria-pressed={compare}
            onClick={() => setCompare((c) => !c)}
            className={`inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors ${
              compare ? 'border-tinta/50 bg-tinta/10 text-tinta' : 'border-linha text-musgo hover:text-grafite'
            }`}
            title="Compara a variação percentual com o Ibovespa"
          >
            <span aria-hidden className="h-0 w-3 border-t-2 border-dotted border-current" />
            vs. Ibovespa
          </button>
        )}
        <span className="ml-auto hidden items-center gap-1 sm:flex" aria-hidden>
          <button type="button" tabIndex={-1} className="botao-secundario min-h-8 w-8 px-0 text-base" onClick={() => zoom(0.7)} title="Aproximar (+)">+</button>
          <button type="button" tabIndex={-1} className="botao-secundario min-h-8 w-8 px-0 text-base" onClick={() => zoom(1.4)} title="Afastar (−)">−</button>
          <button type="button" tabIndex={-1} className="botao-secundario min-h-8 px-2.5 text-xs" onClick={reset} title="Ajustar (0)">Ajustar</button>
        </span>
      </div>

      {/* Legenda: OHLC do candle sob o cursor, ou o resumo do período */}
      <div className="num mt-3 flex min-h-6 flex-wrap items-baseline gap-x-4 gap-y-1 text-xs" aria-live="off">
        {shown ? (
          <>
            <span className="font-semibold text-grafite">{when(shown)}</span>
            {(['o', 'h', 'l', 'c'] as const).map((k) => (
              <span key={k} className="text-musgo">
                {{ o: 'Abertura', h: 'Máx', l: 'Mín', c: 'Fech.' }[k]} <b className="text-grafite">{fmt(shown[k])}</b>
              </span>
            ))}
            {prevOfShown ? (
              <span className={`font-semibold ${toneText[toneOf(shown.c - prevOfShown)]}`}>{pctSigned(((shown.c - prevOfShown) / prevOfShown) * 100)}</span>
            ) : null}
            {shown.v > 0 && <span className="text-musgo">Vol. <b className="text-grafite">{compact(shown.v)}</b></span>}
          </>
        ) : first && lastClose ? (
          <>
            <span className="text-musgo">{rangeLabel}</span>
            <span className={`font-semibold ${toneText[toneOf(periodPct)]}`}>{pctSigned(periodPct)} no período</span>
            {range === 'max' && data?.firstTradeDay && (
              <span className="text-musgo">Na bolsa desde <b className="text-grafite">{fullDayLabel(data.firstTradeDay)}</b></span>
            )}
            {indicators.filter((i) => i !== 'volume').map((i) => (
              <span key={i} className="flex items-center gap-1 text-musgo">
                <span aria-hidden className="h-0.5 w-3" style={{ background: MA[i as keyof typeof MA].color }} />
                {MA[i as keyof typeof MA].label}
              </span>
            ))}
          </>
        ) : null}
      </div>

      {/* Área do gráfico */}
      <div
        className={`relative mt-2 overflow-hidden rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-tinta ${expanded ? 'min-h-0 flex-1' : 'h-[300px] sm:h-[400px]'}`}
        tabIndex={0}
        role="img"
        aria-label={`${summary} Use + e − para zoom, setas para navegar e 0 para ajustar.`}
        onKeyDown={onKey}
      >
        <div ref={hostRef} className="absolute inset-0" style={{ touchAction: 'pan-y' }} />
        <AnimatePresence>
          {(candles.length === 0 || isFetching) && !isError && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className={`pointer-events-none absolute inset-0 grid place-items-center ${candles.length ? 'bg-folha/40' : ''}`}
            >
              <span className="flex items-center gap-2 rounded-full bg-folha px-3 py-1.5 text-xs font-semibold text-musgo shadow-folha">
                <span className="h-2 w-2 animate-pulso rounded-full bg-tinta" />
                {range === 'max' ? 'Carregando todo o histórico…' : 'Carregando…'}
              </span>
            </motion.div>
          )}
        </AnimatePresence>
        {isError && (
          <div className="absolute inset-0 grid place-items-center text-center text-sm text-musgo">
            <div>
              <p>Histórico indisponível agora.</p>
              <button type="button" className="botao-secundario mt-3" onClick={() => void refetch()}>
                Tentar de novo
              </button>
            </div>
          </div>
        )}
      </div>
      <p className="mt-2 hidden text-[0.7rem] text-musgo sm:block">
        Role ou faça pinça para zoom · arraste para navegar · com o gráfico focado: <span className="kbd">+</span> <span className="kbd">−</span>{' '}
        <span className="kbd">←</span> <span className="kbd">→</span> <span className="kbd">0</span>
      </p>
    </div>
  );
}

const CandleIcon = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
    <path d="M7 3v4M7 15v6M17 3v8M17 17v4" strokeLinecap="round" />
    <rect x="5" y="7" width="4" height="8" rx="1" fill="currentColor" />
    <rect x="15" y="11" width="4" height="6" rx="1" />
  </svg>
);
const LineIcon = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M3 17l5-6 4 3 8-9" />
  </svg>
);
const AreaIcon = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden>
    <path d="M3 17l5-6 4 3 8-9v16H3z" fill="currentColor" opacity=".35" />
    <path d="M3 17l5-6 4 3 8-9" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
  </svg>
);
