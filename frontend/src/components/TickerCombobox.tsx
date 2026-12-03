import { useEffect, useId, useRef, useState } from 'react';
import { useAssetSearch } from '../hooks/usePortfolio';
import type { Asset } from '../lib/types';

export interface TickerComboboxProps {
  value: string;
  onChange(ticker: string, asset?: Asset): void;
  label?: string;
  id?: string;
  disabled?: boolean;
}

/**
 * Busca de ativo no padrão ARIA combobox: digite, use ↑/↓ e Enter para escolher.
 */
export function TickerCombobox({ value, onChange, label = 'Ativo', id, disabled }: TickerComboboxProps) {
  const autoId = useId();
  const inputId = id ?? `${autoId}-input`;
  const listId = `${autoId}-list`;
  const [query, setQuery] = useState(value);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const wrapRef = useRef<HTMLDivElement>(null);
  const { data: results = [] } = useAssetSearch(query.trim());

  useEffect(() => setQuery(value), [value]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  const pick = (a: Asset) => {
    setQuery(a.ticker);
    onChange(a.ticker, a);
    setOpen(false);
  };

  const list = results.slice(0, 8);

  return (
    <div ref={wrapRef} className="relative">
      <label htmlFor={inputId} className="rotulo">
        {label}
      </label>
      <input
        id={inputId}
        role="combobox"
        aria-expanded={open && list.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && list[active] ? `${listId}-${list[active].ticker}` : undefined}
        autoComplete="off"
        spellCheck={false}
        disabled={disabled}
        className="campo uppercase"
        placeholder="Busque por ticker ou nome (ex.: WEGE3)"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value.toUpperCase());
          setOpen(true);
          setActive(0);
          onChange('');
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setOpen(true);
            setActive((i) => Math.min(list.length - 1, i + 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActive((i) => Math.max(0, i - 1));
          } else if (e.key === 'Enter' && open && list[active]) {
            e.preventDefault();
            pick(list[active]);
          } else if (e.key === 'Escape' && open) {
            e.stopPropagation();
            setOpen(false);
          }
        }}
      />
      {open && list.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Ativos encontrados"
          className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-2xl border border-linha bg-folha p-1 shadow-folha"
        >
          {list.map((a, i) => (
            <li
              key={a.ticker}
              id={`${listId}-${a.ticker}`}
              role="option"
              aria-selected={i === active}
              onPointerDown={(e) => {
                e.preventDefault();
                pick(a);
              }}
              onPointerEnter={() => setActive(i)}
              className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2 text-sm ${
                i === active ? 'bg-papel' : ''
              }`}
            >
              <span className="font-bold">{a.ticker}</span>
              <span className="truncate text-musgo">{a.name}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
