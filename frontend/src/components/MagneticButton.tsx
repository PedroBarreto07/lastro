import { motion, useMotionValue, useReducedMotion, useSpring, type HTMLMotionProps } from 'framer-motion';
import { forwardRef, useRef } from 'react';

/** Botão que é "atraído" levemente pelo cursor. */
export const MagneticButton = forwardRef<HTMLButtonElement, HTMLMotionProps<'button'> & { strength?: number }>(
  function MagneticButton({ strength = 0.25, onPointerMove, onPointerLeave, style, ...props }, ref) {
    const reduce = useReducedMotion();
    const localRef = useRef<HTMLButtonElement | null>(null);
    const x = useSpring(useMotionValue(0), { stiffness: 300, damping: 20 });
    const y = useSpring(useMotionValue(0), { stiffness: 300, damping: 20 });

    return (
      <motion.button
        ref={(node) => {
          localRef.current = node;
          if (typeof ref === 'function') ref(node);
          else if (ref) ref.current = node;
        }}
        style={{ x, y, ...style }}
        whileTap={reduce ? undefined : { scale: 0.96 }}
        onPointerMove={(e) => {
          onPointerMove?.(e);
          if (reduce || e.pointerType !== 'mouse' || !localRef.current) return;
          const r = localRef.current.getBoundingClientRect();
          x.set((e.clientX - (r.left + r.width / 2)) * strength);
          y.set((e.clientY - (r.top + r.height / 2)) * strength);
        }}
        onPointerLeave={(e) => {
          onPointerLeave?.(e);
          x.set(0);
          y.set(0);
        }}
        {...props}
      />
    );
  },
);
