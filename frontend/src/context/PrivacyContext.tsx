import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

const KEY = 'lastro.privacy';

interface PrivacyValue {
  /** true = valores da conta borrados */
  hidden: boolean;
  toggle: () => void;
}

const PrivacyContext = createContext<PrivacyValue | null>(null);

function readInitial() {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * Modo "ocultar valores": adiciona `privado` ao <html>; o CSS borra os números
 * dentro de `.sensivel` (saldo, patrimônio, posições, extrato, IR). Cotações de
 * mercado continuam visíveis. Atalho: Shift+H (fora de campos de texto).
 */
export function PrivacyProvider({ children }: { children: ReactNode }) {
  const [hidden, setHidden] = useState(readInitial);

  useEffect(() => {
    document.documentElement.classList.toggle('privado', hidden);
    try {
      localStorage.setItem(KEY, hidden ? '1' : '0');
    } catch {
      /* modo privado do navegador */
    }
  }, [hidden]);

  const toggle = useCallback(() => setHidden((h) => !h), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || e.key.toLowerCase() !== 'h') return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      e.preventDefault();
      toggle();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggle]);

  const value = useMemo(() => ({ hidden, toggle }), [hidden, toggle]);
  return <PrivacyContext.Provider value={value}>{children}</PrivacyContext.Provider>;
}

export function usePrivacy() {
  const ctx = useContext(PrivacyContext);
  if (!ctx) throw new Error('usePrivacy fora do PrivacyProvider');
  return ctx;
}
