import { motion, useReducedMotion } from 'framer-motion';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { sound, type ChargeHandle } from '../lib/audio';

export interface HoldToConfirmProps {
  /** chamado quando a barra completa */
  onConfirm(): void;
  label: string;
  durationMs?: number;
  disabled?: boolean;
  tone?: 'tinta' | 'baixa';
  testId?: string;
}

/**
 * Confirmação deliberada para ações sensíveis (ex.: registrar uma venda):
 * pressione e segure até a barra encher.
 *  - mouse/toque: pointerdown → segura → soltar antes cancela
 *  - teclado (WCAG 2.1.1): segure Espaço ou Enter com o botão focado
 */
export function HoldToConfirm({ onConfirm, label, durationMs = 1200, disabled, tone = 'baixa', testId }: HoldToConfirmProps) {
  const reduce = useReducedMotion();
  const hintId = useId();
  const [progress, setProgress] = useState(0);
  const [holding, setHolding] = useState(false);
  const [announce, setAnnounce] = useState('');
  const raf = useRef(0);
  const start = useRef(0);
  const charge = useRef<ChargeHandle | null>(null);
  const done = useRef(false);

  const stop = useCallback((completed: boolean) => {
    cancelAnimationFrame(raf.current);
    charge.current?.stop(completed);
    charge.current = null;
    setHolding(false);
    if (!completed) {
      setProgress(0);
    }
  }, []);

  const begin = useCallback(() => {
    if (disabled || done.current || charge.current) return;
    setHolding(true);
    setAnnounce('Segure até completar');
    start.current = performance.now();
    charge.current = sound.charge();
    const step = (now: number) => {
      const p = Math.min(1, (now - start.current) / durationMs);
      setProgress(p);
      charge.current?.setProgress(p);
      if (p >= 1) {
        done.current = true;
        stop(true);
        setAnnounce('Confirmado');
        onConfirm();
        // libera para um novo uso (o componente pai normalmente fecha)
        window.setTimeout(() => {
          done.current = false;
          setProgress(0);
        }, 900);
        return;
      }
      raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
  }, [disabled, durationMs, stop, onConfirm]);

  const cancel = useCallback(() => {
    if (charge.current && !done.current) {
      stop(false);
      setAnnounce('Cancelado — segure até o fim');
    }
  }, [stop]);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const fill = tone === 'baixa' ? 'bg-baixa' : 'bg-tinta';
  const border = tone === 'baixa' ? 'border-baixa text-baixa' : 'border-tinta text-tinta';

  return (
    <div>
      <motion.button
        type="button"
        disabled={disabled}
        aria-describedby={hintId}
        aria-pressed={holding}
        data-testid={testId ?? 'hold-to-confirm'}
        onPointerDown={(e) => {
          if (e.button > 0) return;
          e.currentTarget.setPointerCapture?.(e.pointerId);
          begin();
        }}
        onPointerUp={cancel}
        onPointerCancel={cancel}
        onLostPointerCapture={cancel}
        onKeyDown={(e) => {
          if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            if (!e.repeat) begin();
          }
        }}
        onKeyUp={(e) => {
          if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            cancel();
          }
        }}
        onBlur={cancel}
        onContextMenu={(e) => e.preventDefault()}
        animate={reduce ? undefined : { scale: holding ? 0.98 : 1 }}
        className={`relative flex min-h-14 w-full touch-none select-none items-center justify-center overflow-hidden rounded-full border-2 bg-folha px-6 font-semibold disabled:cursor-not-allowed disabled:opacity-40 ${border}`}
        style={{ WebkitTouchCallout: 'none' }}
      >
        <span aria-hidden className={`absolute inset-y-0 left-0 ${fill}`} style={{ width: `${progress * 100}%` }} />
        <span className={`relative ${progress > 0.5 ? 'text-sobre' : ''}`}>
          {progress >= 1 ? 'Confirmado' : label}
        </span>
      </motion.button>
      <p id={hintId} className="mt-2 text-center text-xs text-musgo">
        Pressione e segure para confirmar (ou segure Espaço).
      </p>
      <span className="sr-only" aria-live="assertive">
        {announce}
      </span>
    </div>
  );
}
