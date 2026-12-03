import { motion, useReducedMotion } from 'framer-motion';
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';

export interface ChartPoint {
  day: string;
  value: number;
  /** série secundária opcional (ex.: capital aportado) */
  baseline?: number;
}

export interface LineChartProps {
  points: ChartPoint[];
  height?: number;
  /** classe de cor da linha principal (usa currentColor; acompanha o tema) */
  colorClass?: string;
  /** chamado ao arrastar/navegar: índice do ponto ou null ao soltar */
  onScrub?(index: number | null): void;
  /** texto acessível do ponto selecionado */
  describe(point: ChartPoint): string;
  label: string;
  showBaseline?: boolean;
}

const PAD_Y = 14;

/**
 * Gráfico de linha em SVG puro com "scrub":
 *  - mouse/toque: arraste horizontalmente para ver o valor de cada dia
 *  - teclado: o gráfico é um slider (←/→, Home/End, PageUp/PageDown)
 * A rolagem vertical da página continua livre no mobile (touch-action: pan-y).
 */
export function LineChart({
  points,
  height = 220,
  colorClass = 'text-tinta',
  onScrub,
  describe,
  label,
  showBaseline = true,
}: LineChartProps) {
  const reduce = useReducedMotion();
  const gradientId = useId();
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(200, entry.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { linePath, areaPath, basePath, xs, ys } = useMemo(() => {
    if (points.length === 0) return { linePath: '', areaPath: '', basePath: '', xs: [], ys: [] };
    const values = points.flatMap((p) => (showBaseline && p.baseline !== undefined ? [p.value, p.baseline] : [p.value]));
    let min = Math.min(...values);
    let max = Math.max(...values);
    if (min === max) {
      min -= 1;
      max += 1;
    }
    const span = max - min;
    const step = points.length > 1 ? width / (points.length - 1) : 0;
    const yOf = (v: number) => PAD_Y + (1 - (v - min) / span) * (height - PAD_Y * 2);
    const xs = points.map((_, i) => i * step);
    const ys = points.map((p) => yOf(p.value));
    const line = xs.map((x, i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${ys[i].toFixed(1)}`).join(' ');
    const area = `${line} L${xs[xs.length - 1].toFixed(1)},${height} L0,${height} Z`;
    const base =
      showBaseline && points[0].baseline !== undefined
        ? points.map((p, i) => `${i ? 'L' : 'M'}${xs[i].toFixed(1)},${yOf(p.baseline ?? 0).toFixed(1)}`).join(' ')
        : '';
    return { linePath: line, areaPath: area, basePath: base, xs, ys };
  }, [points, width, height, showBaseline]);

  const select = (i: number | null) => {
    setActive(i);
    onScrub?.(i);
  };

  const indexFromEvent = (e: PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    return Math.round(ratio * (points.length - 1));
  };

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (points.length === 0) return;
    const cur = active ?? points.length - 1;
    const big = Math.max(1, Math.round(points.length / 10));
    const map: Record<string, number> = {
      ArrowLeft: cur - 1,
      ArrowRight: cur + 1,
      Home: 0,
      End: points.length - 1,
      PageUp: cur - big,
      PageDown: cur + big,
    };
    if (e.key in map) {
      e.preventDefault();
      select(Math.min(points.length - 1, Math.max(0, map[e.key])));
    } else if (e.key === 'Escape') select(null);
  };

  const shown = active ?? points.length - 1;
  const pathKey = `${points.length}-${points[0]?.day}-${points[points.length - 1]?.day}`;

  return (
    <div
      ref={wrapRef}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={Math.max(0, points.length - 1)}
      aria-valuenow={shown}
      aria-valuetext={points[shown] ? describe(points[shown]) : 'Sem dados'}
      onKeyDown={onKey}
      onBlur={() => select(null)}
      onPointerDown={(e) => {
        if (points.length) select(indexFromEvent(e));
      }}
      onPointerMove={(e) => {
        if (points.length && (e.pointerType === 'mouse' || e.buttons > 0)) select(indexFromEvent(e));
      }}
      onPointerLeave={() => select(null)}
      onPointerUp={(e) => e.pointerType !== 'mouse' && select(null)}
      className="relative w-full cursor-crosshair select-none rounded-2xl"
      style={{ height, touchAction: 'pan-y' }}
      data-testid="line-chart"
    >
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className={`block overflow-visible ${colorClass}`} aria-hidden>
        <defs>
          <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.18" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        {basePath && (
          <path d={basePath} fill="none" className="stroke-musgo" strokeWidth={1.25} strokeDasharray="4 5" opacity={0.7} />
        )}
        <motion.path
          key={`a-${pathKey}`}
          d={areaPath}
          fill={`url(#${gradientId})`}
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6, delay: 0.3 }}
        />
        <motion.path
          key={`l-${pathKey}`}
          d={linePath}
          fill="none"
          stroke="currentColor"
          strokeWidth={2.25}
          strokeLinejoin="round"
          strokeLinecap="round"
          initial={reduce ? false : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
        />
        {active !== null && xs[active] !== undefined && (
          <g>
            <line x1={xs[active]} x2={xs[active]} y1={0} y2={height} className="stroke-grafite" strokeOpacity={0.25} />
            <circle cx={xs[active]} cy={ys[active]} r={5.5} className="fill-folha" stroke="currentColor" strokeWidth={2.5} />
          </g>
        )}
      </svg>
    </div>
  );
}
