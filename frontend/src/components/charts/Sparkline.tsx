import { useId, useMemo } from 'react';

/** Mini-gráfico decorativo (a variação vem escrita ao lado, então fica oculto para leitores de tela). */
export function Sparkline({ values, width = 96, height = 32, className = '' }: { values: number[]; width?: number; height?: number; className?: string }) {
  const id = useId();
  const up = values.length > 1 && values[values.length - 1] >= values[0];
  const path = useMemo(() => {
    if (values.length < 2) return null;
    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = max - min || 1;
    const step = width / (values.length - 1);
    const pts = values.map((v, i) => [i * step, 2 + (1 - (v - min) / span) * (height - 4)] as const);
    const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
    return { line, area: `${line} L${width},${height} L0,${height} Z` };
  }, [values, width, height]);

  if (!path) return <span aria-hidden className={`block rounded bg-realce ${className}`} style={{ width, height }} />;
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className={`${up ? 'text-alta' : 'text-baixa'} ${className}`}>
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="currentColor" stopOpacity="0.22" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={path.area} fill={`url(#${id})`} />
      <path d={path.line} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
