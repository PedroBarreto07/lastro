import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuote } from '../context/MarketContext';
import { useAssetSearch, useWatchlist } from '../hooks/usePortfolio';
import { brl, pctSigned } from '../lib/format';
import { safeStorage } from '../lib/storage';
import type { Asset } from '../lib/types';

const RECENT_KEY = 'lastro.recent';

export function rememberAsset(asset: Asset) {
  try {
    const list = (JSON.parse(safeStorage.get('local', RECENT_KEY) ?? '[]') as Asset[]).filter((a) => a.ticker !== asset.ticker);
    safeStorage.set('local', RECENT_KEY, JSON.stringify([asset, ...list].slice(0, 6)));
  } catch {
    /* ignora */
  }
}

function recents(): Asset[] {
  try {
    return JSON.parse(safeStorage.get('local', RECENT_KEY) ?? '[]') as Asset[];
  } catch {
    return [];
  }
}

const TYPE_LABEL: Record<string, string> = { ACAO: 'Ação', FII: 'FII', ETF: 'ETF' };

/**
 * Busca global de ativos (toda a B3 quando o provedor é o Yahoo).
 * Abre com Ctrl/⌘+K ou "/"; ↑/↓ e Enter para abrir o ativo; Esc fecha.
 */
export function SearchDialog({ open, onClose }: { open: boolean; onClose(): void }) {
  const reduce = useReducedMotion();
  const navigate = useNavigate();
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [active, setActive] = useState(0);
  const { data: results = [], isFetching } = useAssetSearch(debounced);
  const { data: watchlist = [] } = useWatchlist();

  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(q.trim()), 180);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    if (!open) return;
    setQ('');
    setActive(0);
    const previous = document.activeElement as HTMLElement | null;
    requestAnimationFrame(() => inputRef.current?.focus());
    return () => previous?.focus?.();
  }, [open]);

  const sections = useMemo(() => {
    if (debounced) return [{ title: 'Resultados', items: results.slice(0, 10) }];
    const rec = recents();
    const seen = new Set(rec.map((a) => a.ticker));
    return [
      { title: 'Vistos recentemente', items: rec },
      { title: 'Seus favoritos', items: watchlist.filter((a) => !seen.has(a.ticker)).slice(0, 6) },
    ].filter((s) => s.items.length);
  }, [debounced, results, watchlist]);
  const flat = sections.flatMap((s) => s.items);

  const go = (a: Asset) => {
    rememberAsset(a);
    onClose();
    navigate(`/ativo/${a.ticker}`);
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[65] flex items-start justify-center p-0 sm:p-6 sm:pt-[12vh]" role="presentation">
          <motion.div className="absolute inset-0 bg-grafite/40 backdrop-blur-[3px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Buscar ativo"
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: -16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: -10, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="relative flex h-[100dvh] w-full flex-col overflow-hidden border-linha bg-folha shadow-flutuante sm:h-auto sm:max-h-[70vh] sm:max-w-xl sm:rounded-3xl sm:border"
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                onClose();
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActive((i) => Math.min(flat.length - 1, i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActive((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter' && flat[active]) {
                e.preventDefault();
                go(flat[active]);
              } else if (e.key === 'Tab') {
                e.preventDefault(); // foco fica no campo (padrão de paleta de comandos)
              }
            }}
          >
            <div className="flex items-center gap-3 border-b border-linha px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 sm:pt-3">
              <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-musgo" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <circle cx="11" cy="11" r="7" />
                <path d="M20 20l-3.5-3.5" strokeLinecap="round" />
              </svg>
              <input
                ref={inputRef}
                role="combobox"
                aria-expanded={flat.length > 0}
                aria-controls={listId}
                aria-activedescendant={flat[active] ? `${listId}-${flat[active].ticker}` : undefined}
                aria-autocomplete="list"
                autoComplete="off"
                spellCheck={false}
                className="min-h-11 flex-1 bg-transparent text-lg outline-none placeholder:text-musgo/70"
                placeholder="Busque qualquer ação, FII ou ETF da B3"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setActive(0);
                }}
              />
              {isFetching && debounced && <span className="h-4 w-4 animate-spin rounded-full border-2 border-linha border-t-tinta" aria-hidden />}
              <button type="button" onClick={onClose} className="kbd min-h-8 px-2 sm:hidden">
                Fechar
              </button>
              <span className="kbd hidden sm:inline">Esc</span>
            </div>

            <div id={listId} role="listbox" aria-label="Ativos" className="flex-1 overflow-y-auto p-2">
              {sections.map((s) => (
                <div key={s.title} role="group" aria-label={s.title} className="mb-2">
                  <p className="px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-musgo">{s.title}</p>
                  {s.items.map((a) => {
                    const i = flat.indexOf(a);
                    return <ResultRow key={`${s.title}-${a.ticker}`} id={`${listId}-${a.ticker}`} asset={a} active={i === active} onHover={() => setActive(i)} onPick={() => go(a)} />;
                  })}
                </div>
              ))}
              {debounced && !isFetching && results.length === 0 && (
                <p className="px-4 py-10 text-center text-musgo">Nenhum ativo encontrado para “{debounced}”.</p>
              )}
              {!debounced && sections.length === 0 && (
                <p className="px-4 py-10 text-center text-musgo">Digite o ticker (ex.: PETR4) ou o nome da empresa.</p>
              )}
            </div>
            <p className="hidden border-t border-linha px-4 py-2 text-xs text-musgo sm:block">
              <span className="kbd">↑</span> <span className="kbd">↓</span> navegar · <span className="kbd">Enter</span> abrir · cotações com atraso de ~15 min
            </p>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

function ResultRow({ id, asset, active, onHover, onPick }: { id: string; asset: Asset; active: boolean; onHover(): void; onPick(): void }) {
  const q = useLiveQuote(asset.ticker);
  return (
    <div
      id={id}
      role="option"
      aria-selected={active}
      onPointerEnter={onHover}
      onClick={onPick}
      className={`flex cursor-pointer items-center gap-3 rounded-2xl px-3 py-2.5 ${active ? 'bg-realce' : ''}`}
    >
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-tinta/10 text-[0.65rem] font-extrabold text-tinta" aria-hidden>
        {asset.ticker.slice(0, 4)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="font-bold">{asset.ticker}</span>
          <span className="selo bg-realce text-musgo">{TYPE_LABEL[asset.type] ?? asset.type}</span>
        </span>
        <span className="block truncate text-xs text-musgo">{asset.name}</span>
      </span>
      {q && (
        <span className="num text-right text-sm">
          <span className="block font-semibold">{brl(q.priceCents)}</span>
          <span className={`block text-xs font-semibold ${q.changePct >= 0 ? 'text-alta' : 'text-baixa'}`}>{pctSigned(q.changePct)}</span>
        </span>
      )}
    </div>
  );
}
