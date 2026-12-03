import { motion, useDragControls, useReducedMotion, type PanInfo } from 'framer-motion';
import { useEffect, useRef, type ReactNode } from 'react';

// Pilha de sheets abertos: só o do topo reage a Esc/Tab (ex.: operação aberta sobre o detalhe do ativo)
const stack: string[] = [];

export interface SheetProps {
  title: ReactNode;
  subtitle?: ReactNode;
  onClose(): void;
  children: ReactNode;
  /** compartilha layout com o elemento que abriu o sheet (shared element transition) */
  layoutId?: string;
  size?: 'md' | 'lg';
  testId?: string;
}

/**
 * <dialog> modal acessível:
 *  - mobile: bottom sheet; arraste a alça para baixo para fechar
 *  - desktop: modal centralizado
 *  - Esc fecha, foco fica preso dentro e volta ao elemento de origem ao fechar
 */
export function Sheet({ title, subtitle, onClose, children, layoutId, size = 'md', testId }: SheetProps) {
  const reduce = useReducedMotion();
  const dragControls = useDragControls();
  const ref = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const titleId = useRef(`sheet-${Math.random().toString(36).slice(2)}`).current;

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    stack.push(titleId);
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (stack[stack.length - 1] !== titleId) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
      if (e.key === 'Tab' && ref.current) {
        const items = ref.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), textarea, input:not([disabled]), select, [href], [tabindex]:not([tabindex="-1"])',
        );
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      stack.splice(stack.indexOf(titleId), 1);
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      previouslyFocused?.focus?.();
    };
  }, [onClose, titleId]);

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.y > 110 || info.velocity.y > 600) onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-6">
      <motion.div
        aria-hidden
        className="absolute inset-0 bg-grafite/40 backdrop-blur-[2px]"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      />
      <motion.dialog
        ref={ref}
        open
        aria-modal="true"
        aria-labelledby={titleId}
        data-testid={testId}
        layoutId={layoutId}
        initial={layoutId ? undefined : reduce ? { opacity: 0 } : { y: '100%', opacity: 0.6 }}
        animate={layoutId ? undefined : { y: 0, opacity: 1 }}
        exit={layoutId ? undefined : reduce ? { opacity: 0 } : { y: '100%', opacity: 0 }}
        drag={reduce ? false : 'y'}
        dragControls={dragControls}
        dragListener={false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.6 }}
        onDragEnd={onDragEnd}
        transition={{ type: 'spring', stiffness: 320, damping: 34 }}
        className={`relative m-0 flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[1.75rem] border border-linha bg-folha shadow-sheet md:rounded-[1.75rem] ${
          size === 'lg' ? 'md:max-w-3xl' : 'md:max-w-xl'
        }`}
      >
        <div
          className="flex cursor-grab touch-none justify-center pb-1 pt-3 md:hidden"
          onPointerDown={(e) => dragControls.start(e)}
          aria-hidden
        >
          <span className="h-1.5 w-12 rounded-full bg-linha" />
        </div>
        <header className="flex items-start justify-between gap-4 px-6 pb-2 pt-2 md:pt-6">
          <div className="min-w-0">
            <h2 id={titleId} className="text-xl font-bold leading-tight">
              {title}
            </h2>
            {subtitle && <div className="mt-0.5 text-sm text-musgo">{subtitle}</div>}
          </div>
          <button ref={closeRef} type="button" onClick={onClose} className="botao-secundario shrink-0" aria-label="Fechar">
            Fechar
          </button>
        </header>
        <div className="overflow-y-auto px-6 pb-8 pt-2 pb-safe">{children}</div>
      </motion.dialog>
    </div>
  );
}
