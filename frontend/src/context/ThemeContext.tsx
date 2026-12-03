import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { safeStorage } from '../lib/storage';

export type ThemePref = 'light' | 'dark' | 'system';
type Resolved = 'light' | 'dark';

interface ThemeValue {
  pref: ThemePref;
  resolved: Resolved;
  /** troca o tema; com `origin`, anima uma revelação circular a partir daquele ponto */
  setPref(pref: ThemePref, origin?: { x: number; y: number }): void;
  toggle(origin?: { x: number; y: number }): void;
}

const KEY = 'lastro.theme';
const ThemeContext = createContext<ThemeValue | null>(null);

const media = () => (typeof window !== 'undefined' ? window.matchMedia?.('(prefers-color-scheme: dark)') : undefined);

function resolve(pref: ThemePref): Resolved {
  if (pref === 'system') return media()?.matches ? 'dark' : 'light';
  return pref;
}

function apply(resolved: Resolved) {
  const root = document.documentElement;
  root.classList.toggle('dark', resolved === 'dark');
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', resolved === 'dark' ? '#0A0E0C' : '#F1F3EF');
}

type DocWithVT = Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } };

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [pref, setPrefState] = useState<ThemePref>(() => (safeStorage.get('local', KEY) as ThemePref | null) ?? 'system');
  const [resolved, setResolved] = useState<Resolved>(() => resolve(pref));

  // acompanha o sistema operacional quando a preferência é "sistema"
  useEffect(() => {
    const mq = media();
    if (!mq || pref !== 'system') return;
    const onChange = () => {
      const r = resolve('system');
      apply(r);
      setResolved(r);
    };
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, [pref]);

  const setPref = useCallback((next: ThemePref, origin?: { x: number; y: number }) => {
    const r = resolve(next);
    const commit = () => {
      flushSync(() => {
        setPrefState(next);
        setResolved(r);
      });
      apply(r);
    };
    safeStorage.set('local', KEY, next);

    const doc = document as DocWithVT;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!origin || !doc.startViewTransition || reduce || r === resolve(pref)) {
      commit();
      return;
    }
    const radius = Math.hypot(Math.max(origin.x, innerWidth - origin.x), Math.max(origin.y, innerHeight - origin.y));
    const transition = doc.startViewTransition(commit);
    void transition.ready.then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${origin.x}px ${origin.y}px)`, `circle(${radius}px at ${origin.x}px ${origin.y}px)`] },
        { duration: 520, easing: 'cubic-bezier(.16,1,.3,1)', pseudoElement: '::view-transition-new(root)' },
      );
    });
  }, [pref]);

  const toggle = useCallback(
    (origin?: { x: number; y: number }) => setPref(resolved === 'dark' ? 'light' : 'dark', origin),
    [resolved, setPref],
  );

  const value = useMemo(() => ({ pref, resolved, setPref, toggle }), [pref, resolved, setPref, toggle]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme precisa estar dentro de <ThemeProvider>');
  return ctx;
}

/** Lê um token de cor do tema atual como "rgb(r g b)" (para canvas/gráficos). */
export function cssColor(name: string, alpha = 1): string {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();
  if (!raw) return 'transparent';
  const [r, g, b] = raw.split(/\s+/).map(Number);
  return alpha === 1 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
