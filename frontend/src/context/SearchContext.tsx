import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { SearchDialog } from '../components/SearchDialog';

interface SearchValue {
  openSearch(): void;
}

const Ctx = createContext<SearchValue | null>(null);

/** Busca global: Ctrl/⌘+K em qualquer lugar, ou "/" quando não se está digitando. */
export function SearchProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const openSearch = useCallback(() => setOpen(true), []);
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const typing = !!el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));
      if ((e.key === 'k' || e.key === 'K') && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        setOpen((o) => !o);
      } else if (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        setOpen(true);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const value = useMemo(() => ({ openSearch }), [openSearch]);
  return (
    <Ctx.Provider value={value}>
      {children}
      <SearchDialog open={open} onClose={close} />
    </Ctx.Provider>
  );
}

export function useSearch(): SearchValue {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useSearch precisa estar dentro de <SearchProvider>');
  return ctx;
}
