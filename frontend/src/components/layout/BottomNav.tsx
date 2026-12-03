import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useState, type ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useSound } from '../../context/SoundContext';
import { useTheme, type ThemePref } from '../../context/ThemeContext';
import { useTradeSheet } from '../../context/TradeSheetContext';
import { useSummary } from '../../hooks/usePortfolio';
import { brl } from '../../lib/format';
import { MarketStatus } from '../MarketStatus';
import { Segmented } from '../Segmented';
import { Sheet } from '../Sheet';

const icon = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" className="relative h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {d}
  </svg>
);

const items = [
  { to: '/', label: 'Carteira', icon: icon(<path d="M4 18l5-6 4 3 7-9" />) },
  { to: '/mercado', label: 'Mercado', icon: icon(<path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />) },
  { to: '/ordens', label: 'Ordens', icon: icon(<path d="M7 7h11M7 7l3-3M7 7l3 3M17 17H6m11 0l-3-3m3 3l-3 3" />) },
];

const MORE = [
  { to: '/conta', label: 'Extrato e saldo', icon: icon(<path d="M4 6h16v12H4zM4 10h16M8 15h3" />) },
  { to: '/ir', label: 'Imposto de Renda', icon: icon(<path d="M7 3h7l4 4v14H7zM14 3v4h4M10 13h5M10 17h5" />) },
  { to: '/alertas', label: 'Alertas de preço', icon: icon(<path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4zM10 21h4" />) },
];

/** Navegação inferior na zona do polegar (mobile/tablet), com botão central de negociar. */
export function BottomNav() {
  const { pathname } = useLocation();
  const reduce = useReducedMotion();
  const { openTrade } = useTradeSheet();
  const [more, setMore] = useState(false);
  const moreActive = MORE.some((m) => pathname.startsWith(m.to));

  const link = (item: (typeof items)[number]) => {
    const active = item.to === '/' ? pathname === '/' : pathname.startsWith(item.to);
    return (
      <li key={item.to} className="flex-1">
        <NavLink
          to={item.to}
          end={item.to === '/'}
          className={`relative flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-2xl text-xs font-semibold ${active ? 'text-grafite' : 'text-musgo'}`}
        >
          {active && <Pill reduce={!!reduce} />}
          {item.icon}
          <span className="relative">{item.label}</span>
        </NavLink>
      </li>
    );
  };

  return (
    <>
      <nav aria-label="Navegação inferior" data-testid="bottom-nav" className="fixed inset-x-0 bottom-0 z-30 border-t border-linha bg-folha/95 pb-safe backdrop-blur-md lg:hidden">
        <ul className="mx-auto flex max-w-lg items-center px-2 pt-1.5">
          {items.slice(0, 2).map(link)}
          <li className="flex flex-1 justify-center">
            <button
              type="button"
              onClick={() => openTrade()}
              aria-label="Negociar"
              className="-mt-6 grid h-14 w-14 place-items-center rounded-full bg-tinta text-sobre shadow-flutuante ring-4 ring-papel transition-transform active:scale-95"
            >
              {icon(<path d="M7 10l5-5 5 5M7 14l5 5 5-5" />)}
            </button>
          </li>
          {items.slice(2).map(link)}
          <li className="flex-1">
            <button
              type="button"
              onClick={() => setMore(true)}
              aria-haspopup="dialog"
              className={`relative flex min-h-14 w-full flex-col items-center justify-center gap-0.5 rounded-2xl text-xs font-semibold ${moreActive ? 'text-grafite' : 'text-musgo'}`}
            >
              {moreActive && <Pill reduce={!!reduce} />}
              {icon(<path d="M4 7h16M4 12h16M4 17h16" />)}
              <span className="relative">Mais</span>
            </button>
          </li>
        </ul>
      </nav>
      <AnimatePresence>{more && <MoreSheet onClose={() => setMore(false)} />}</AnimatePresence>
    </>
  );
}

function Pill({ reduce }: { reduce: boolean }) {
  return (
    <motion.span
      layoutId="bottom-pill"
      className="absolute inset-x-2 inset-y-1 rounded-2xl bg-realce"
      transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 500, damping: 36 }}
    />
  );
}

function MoreSheet({ onClose }: { onClose(): void }) {
  const navigate = useNavigate();
  const { user, logout, logoutAll } = useAuth();
  const { pref, setPref } = useTheme();
  const { enabled, toggle } = useSound();
  const { openMoney } = useTradeSheet();
  const { data: summary } = useSummary();

  return (
    <Sheet title={user?.name ?? 'Menu'} subtitle={user?.email} onClose={onClose} testId="more-sheet">
      <div className="grid gap-5">
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-papel px-4 py-3">
          <div>
            <p className="text-xs text-musgo">Disponível para investir</p>
            <p className="num sensivel text-xl font-extrabold">{brl(summary?.availableCents ?? 0)}</p>
          </div>
          <div className="flex gap-2">
            <button type="button" className="botao-secundario" onClick={() => openMoney('withdraw')}>
              Sacar
            </button>
            <button type="button" className="botao-compra min-h-11 px-4 text-sm" onClick={() => openMoney('deposit')}>
              Depositar
            </button>
          </div>
        </div>

        <ul className="grid gap-1">
          {MORE.map((m) => (
            <li key={m.to}>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate(m.to);
                }}
                className="flex min-h-12 w-full items-center gap-3 rounded-2xl px-3 text-left font-semibold hover:bg-realce"
              >
                <span className="text-musgo">{m.icon}</span>
                {m.label}
                <span className="ml-auto text-musgo" aria-hidden>
                  ›
                </span>
              </button>
            </li>
          ))}
        </ul>

        <div className="grid gap-3">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-semibold">Tema</span>
            <Segmented<ThemePref>
              size="sm"
              label="Tema"
              value={pref}
              onChange={(v) => setPref(v)}
              options={[
                { value: 'light', label: 'Claro' },
                { value: 'dark', label: 'Escuro' },
                { value: 'system', label: 'Sistema' },
              ]}
            />
          </div>
          <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3">
            <span className="text-sm font-semibold">Sons de confirmação</span>
            <input type="checkbox" className="h-5 w-5 accent-[rgb(var(--tinta))]" checked={enabled} onChange={toggle} />
          </label>
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-semibold">Mercado</span>
            <MarketStatus provider={summary?.provider} />
          </div>
        </div>

        <button type="button" className="botao-secundario min-h-12 border-baixa/40 text-baixa" onClick={() => void logout()}>
          Sair da conta
        </button>
        <button
          type="button"
          className="min-h-10 text-sm font-semibold text-musgo underline-offset-4 hover:underline"
          onClick={() => void logoutAll()}
        >
          Sair de todos os dispositivos
        </button>
      </div>
    </Sheet>
  );
}
