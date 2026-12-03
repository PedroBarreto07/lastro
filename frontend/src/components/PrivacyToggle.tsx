import { motion, useReducedMotion } from 'framer-motion';
import { usePrivacy } from '../context/PrivacyContext';

/** Olho que abre/fecha: oculta saldo, patrimônio e posições (Shift+H). */
export function PrivacyToggle({ className = 'botao-secundario w-11 px-0' }: { className?: string }) {
  const { hidden, toggle } = usePrivacy();
  const reduce = useReducedMotion();
  const t = reduce ? { duration: 0 } : { duration: 0.25, ease: 'easeOut' as const };
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={hidden}
      aria-label={hidden ? 'Mostrar valores' : 'Ocultar valores'}
      title={`${hidden ? 'Mostrar' : 'Ocultar'} valores (Shift+H)`}
      aria-keyshortcuts="Shift+H"
      className={className}
      data-testid="privacy-toggle"
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {/* pálpebra superior "fecha" achatando o olho */}
        <motion.g style={{ originY: '12px' }} animate={{ scaleY: hidden ? 0.15 : 1, opacity: hidden ? 0 : 1 }} transition={t}>
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
          <circle cx="12" cy="12" r="3" />
        </motion.g>
        <motion.path d="M4 13.5c2 2.2 4.8 3.5 8 3.5s6-1.3 8-3.5" initial={false} animate={{ opacity: hidden ? 1 : 0 }} transition={t} />
        <motion.path
          d="M3 3l18 18"
          initial={false}
          animate={{ pathLength: hidden ? 1 : 0, opacity: hidden ? 1 : 0 }}
          transition={t}
        />
      </svg>
    </button>
  );
}
