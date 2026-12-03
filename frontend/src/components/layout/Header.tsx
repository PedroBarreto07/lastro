import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useSearch } from '../../context/SearchContext';
import { useSound } from '../../context/SoundContext';
import { useTradeSheet } from '../../context/TradeSheetContext';
import { useSummary } from '../../hooks/usePortfolio';
import { brl } from '../../lib/format';
import { MagneticButton } from '../MagneticButton';
import { MarketStatus } from '../MarketStatus';
import { PrivacyToggle } from '../PrivacyToggle';
import { ThemeToggle } from '../ThemeToggle';

export const NAV = [
  { to: '/', label: 'Carteira' },
  { to: '/mercado', label: 'Mercado' },
  { to: '/ordens', label: 'Ordens' },
  { to: '/conta', label: 'Extrato' },
  { to: '/ir', label: 'IR' },
  { to: '/alertas', label: 'Alertas' },
];

export function Logo({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <rect width="64" height="64" rx="16" className="fill-tinta" />
      <path d="M14 44 L26 32 L34 38 L50 20" fill="none" className="stroke-sobre" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Header() {
  const { logout } = useAuth();
  const { enabled, toggle } = useSound();
  const { openTrade } = useTradeSheet();
  const { openSearch } = useSearch();
  const { data: summary } = useSummary();
  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

  return (
    <header className="sticky top-0 z-30 border-b border-linha bg-papel/85 pt-[env(safe-area-inset-top)] backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-4 md:gap-3 md:px-8">
        <NavLink to="/" className="flex shrink-0 items-center gap-2 rounded-lg text-xl font-extrabold tracking-tight" aria-label="Lastro, ir para a carteira">
          <Logo />
          <span className="hidden sm:inline">Lastro</span>
        </NavLink>

        <nav aria-label="Principal" className="ml-4 hidden items-center gap-0.5 lg:flex">
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.to === '/'}
              className={({ isActive }) =>
                `whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-semibold transition-colors ${
                  isActive ? 'bg-grafite text-papel' : 'text-musgo hover:text-grafite'
                }`
              }
            >
              {n.label}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          {/* Busca: campo "falso" no desktop, ícone no mobile */}
          <button
            type="button"
            onClick={openSearch}
            className="hidden min-h-11 w-56 items-center gap-2 rounded-full border border-linha bg-folha px-4 text-sm text-musgo transition-colors hover:border-musgo/50 md:flex xl:w-64"
            aria-label="Buscar ativo"
            aria-keyshortcuts="Control+K /"
          >
            <SearchIcon />
            <span className="flex-1 text-left">Buscar ativo…</span>
            <span className="kbd">{isMac ? '⌘' : 'Ctrl'} K</span>
          </button>
          <button type="button" onClick={openSearch} className="botao-secundario w-11 px-0 md:hidden" aria-label="Buscar ativo">
            <SearchIcon />
          </button>

          <span className="hidden 2xl:inline-flex">
            <MarketStatus provider={summary?.provider} />
          </span>
          <span className="hidden sm:inline-flex 2xl:hidden">
            <MarketStatus provider={summary?.provider} compact />
          </span>

          {summary && (
            <NavLink
              to="/conta"
              className="hidden min-h-11 flex-col justify-center whitespace-nowrap rounded-full border border-linha bg-folha px-4 text-right leading-tight transition-colors hover:border-musgo/50 2xl:flex"
              title="Saldo disponível para investir"
            >
              <span className="text-[0.65rem] font-semibold uppercase tracking-wide text-musgo">Disponível</span>
              <span className="num sensivel text-sm font-bold" data-testid="header-balance">
                {brl(summary.availableCents)}
              </span>
            </NavLink>
          )}

          <MagneticButton type="button" className="botao-primario hidden min-h-11 whitespace-nowrap md:inline-flex" onClick={() => openTrade()}>
            Negociar
          </MagneticButton>
          <PrivacyToggle />
          <ThemeToggle />
          <button
            type="button"
            onClick={toggle}
            aria-pressed={enabled}
            aria-label={enabled ? 'Desligar sons' : 'Ligar sons'}
            className="botao-secundario hidden w-11 px-0 sm:inline-flex"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d="M4 9v6h4l5 4V5L8 9H4z" strokeLinejoin="round" />
              {enabled ? <path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" strokeLinecap="round" /> : <path d="M17 9l5 6M22 9l-5 6" strokeLinecap="round" />}
            </svg>
          </button>
          <button type="button" onClick={() => void logout()} className="botao-secundario hidden whitespace-nowrap lg:inline-flex">
            Sair
          </button>
        </div>
      </div>
    </header>
  );
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" strokeLinecap="round" />
    </svg>
  );
}
