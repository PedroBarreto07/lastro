import { motion, useReducedMotion } from 'framer-motion';
import { memo, useEffect, useRef, useState } from 'react';

const DIGITS = '0123456789';

/** Uma coluna de dígitos 0–9 que "rola" até o valor (odômetro). */
const DigitColumn = memo(function DigitColumn({ digit, reduce }: { digit: number; reduce: boolean }) {
  return (
    <span className="relative inline-block h-[1.15em] w-[0.62em] overflow-hidden leading-[1.15em]">
      <motion.span
        className="absolute left-0 top-0 flex w-full flex-col items-center"
        initial={false}
        animate={{ y: `${-digit * 1.15}em` }}
        transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 220, damping: 26, mass: 0.6 }}
      >
        {DIGITS.split('').map((d) => (
          <span key={d} className="block h-[1.15em] leading-[1.15em]">
            {d}
          </span>
        ))}
      </motion.span>
    </span>
  );
});

export interface RollingNumberProps {
  /** texto já formatado (ex.: "R$ 74.411,50") */
  value: string;
  className?: string;
  /** sinaliza a direção da última mudança com um lampejo de cor */
  flash?: boolean;
  /** número bruto para decidir a cor do lampejo */
  raw?: number;
  label?: string;
}

/**
 * Número com dígitos em rolagem. Leitores de tela recebem o texto completo
 * (aria-label); os dígitos animados ficam ocultos para a tecnologia assistiva.
 */
export function RollingNumber({ value, className, flash = true, raw, label }: RollingNumberProps) {
  const reduce = useReducedMotion() ?? false;
  const prev = useRef(raw);
  const [tone, setTone] = useState<'up' | 'down' | null>(null);

  useEffect(() => {
    if (!flash || raw === undefined || prev.current === undefined) {
      prev.current = raw;
      return;
    }
    if (raw !== prev.current) {
      setTone(raw > prev.current ? 'up' : 'down');
      prev.current = raw;
      const id = window.setTimeout(() => setTone(null), 650);
      return () => window.clearTimeout(id);
    }
  }, [raw, flash]);

  const chars = value.split('');
  // chave por posição a partir da direita: casas decimais ficam estáveis ao crescer
  return (
    <span className={`num relative inline-flex items-start ${className ?? ''}`} aria-label={label ?? value} role="text">
      <span
        aria-hidden
        className={`inline-flex items-start transition-colors duration-500 ${
          tone === 'up' ? 'text-alta' : tone === 'down' ? 'text-baixa' : ''
        }`}
      >
        {chars.map((ch, i) => {
          const keyPos = chars.length - i;
          return /\d/.test(ch) ? (
            <DigitColumn key={`d${keyPos}`} digit={Number(ch)} reduce={reduce} />
          ) : (
            <span key={`c${keyPos}-${ch}`} className="inline-block h-[1.15em] leading-[1.15em]" style={{ whiteSpace: 'pre' }}>
              {ch}
            </span>
          );
        })}
      </span>
    </span>
  );
}
