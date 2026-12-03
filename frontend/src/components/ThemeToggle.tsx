import { motion, useReducedMotion } from 'framer-motion';
import { useTheme } from '../context/ThemeContext';

/** Sol ↔ lua com morph; a troca de tema "se espalha" a partir do botão. */
export function ThemeToggle({ className = '' }: { className?: string }) {
  const { resolved, toggle } = useTheme();
  const reduce = useReducedMotion();
  const dark = resolved === 'dark';
  return (
    <button
      type="button"
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        toggle({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
      }}
      aria-label={dark ? 'Usar tema claro' : 'Usar tema escuro'}
      title={dark ? 'Tema claro' : 'Tema escuro'}
      className={`botao-secundario w-11 px-0 ${className}`}
      data-testid="theme-toggle"
    >
      <motion.svg
        viewBox="0 0 24 24"
        className="h-5 w-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        aria-hidden
        animate={{ rotate: dark ? -40 : 0 }}
        transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 260, damping: 18 }}
      >
        <mask id="lua">
          <rect width="24" height="24" fill="white" />
          <motion.circle r="6" fill="black" animate={{ cx: dark ? 17 : 30, cy: dark ? 8 : 0 }} transition={{ duration: reduce ? 0 : 0.35 }} />
        </mask>
        <motion.circle
          cx="12"
          cy="12"
          fill="currentColor"
          stroke="none"
          mask="url(#lua)"
          animate={{ r: dark ? 8 : 4.5 }}
          transition={{ duration: reduce ? 0 : 0.35 }}
        />
        <motion.g animate={{ opacity: dark ? 0 : 1, scale: dark ? 0.5 : 1 }} style={{ originX: '12px', originY: '12px' }} transition={{ duration: reduce ? 0 : 0.25 }}>
          {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
            <line key={a} x1="12" y1="2.5" x2="12" y2="4.5" transform={`rotate(${a} 12 12)`} />
          ))}
        </motion.g>
      </motion.svg>
    </button>
  );
}
