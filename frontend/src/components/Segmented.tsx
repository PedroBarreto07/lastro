import { motion, useReducedMotion } from 'framer-motion';
import { useId, type ReactNode } from 'react';

export interface SegmentedOption<T extends string> {
  value: T;
  label: ReactNode;
  /** classe do fundo quando selecionado (padrão: grafite) */
  activeClass?: string;
  title?: string;
}

export interface SegmentedProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange(value: T): void;
  label: string;
  size?: 'sm' | 'md';
  className?: string;
  /** ocupa a largura toda, opções com o mesmo tamanho */
  block?: boolean;
}

/**
 * Grupo de opções exclusivas (radiogroup nativo, navegável pelas setas) com a
 * "pílula" de seleção deslizando com mola entre as opções.
 */
export function Segmented<T extends string>({ options, value, onChange, label, size = 'md', className = '', block }: SegmentedProps<T>) {
  const reduce = useReducedMotion();
  const group = useId();
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={`${block ? 'grid' : 'inline-flex'} rounded-full bg-realce p-1 ${className}`}
      style={block ? { gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` } : undefined}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <label key={o.value} className="relative cursor-pointer" title={o.title}>
            <input
              type="radio"
              name={group}
              value={o.value}
              checked={active}
              onChange={() => onChange(o.value)}
              className="peer sr-only"
            />
            {active && (
              <motion.span
                layoutId={`seg-${group}`}
                className={`absolute inset-0 rounded-full shadow-sm ${o.activeClass ?? 'bg-grafite'}`}
                transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 520, damping: 38 }}
              />
            )}
            <span
              className={`relative flex items-center justify-center whitespace-nowrap rounded-full font-semibold transition-colors peer-focus-visible:outline peer-focus-visible:outline-[3px] peer-focus-visible:outline-tinta ${
                size === 'sm' ? 'min-h-8 px-2.5 text-xs' : 'min-h-10 px-4 text-sm'
              } ${active ? (o.activeClass ? 'text-sobre' : 'text-papel') : 'text-musgo hover:text-grafite'}`}
            >
              {o.label}
            </span>
          </label>
        );
      })}
    </div>
  );
}
