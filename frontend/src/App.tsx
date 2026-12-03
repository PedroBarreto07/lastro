import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'framer-motion';
import { lazy, Suspense, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { BottomNav } from './components/layout/BottomNav';
import { Header } from './components/layout/Header';
import { TickerTape } from './components/TickerTape';
import { useAuth } from './context/AuthContext';
import { SearchProvider } from './context/SearchContext';
import { useAlerts, useSummary, useWatchlist } from './hooks/usePortfolio';

// Code-splitting por rota
const AuthPage = lazy(() => import('./pages/AuthPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const MarketPage = lazy(() => import('./pages/MarketPage'));
const AssetPage = lazy(() => import('./pages/AssetPage'));
const IndexPage = lazy(() => import('./pages/IndexPage'));
const OrdersPage = lazy(() => import('./pages/OrdersPage'));
const AccountPage = lazy(() => import('./pages/AccountPage'));
const TaxPage = lazy(() => import('./pages/TaxPage'));
const AlertsPage = lazy(() => import('./pages/AlertsPage'));

const fallback = (
  <div className="mx-auto max-w-7xl px-4 pt-10 md:px-8" aria-busy="true">
    <div className="cartao h-64 animate-pulse" />
  </div>
);

/** Cada rota tem seu Suspense: o chunk lazy suspende dentro da página que entra. */
function Page({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, y: -6 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
    >
      <Suspense fallback={fallback}>{children}</Suspense>
    </motion.div>
  );
}

function Shell({ children }: { children: ReactNode }) {
  const { data: summary } = useSummary();
  const { data: alerts } = useAlerts();
  const { data: watchlist } = useWatchlist();
  const tickers = [
    ...new Set([
      'IBOV',
      'USDBRL',
      ...(summary?.positions.map((p) => p.ticker) ?? []),
      ...(watchlist?.map((a) => a.ticker) ?? []),
      ...(alerts?.filter((a) => a.active).map((a) => a.ticker) ?? []),
    ]),
  ];
  return (
    <SearchProvider>
      <Header />
      <TickerTape tickers={tickers} />
      {children}
      <BottomNav />
    </SearchProvider>
  );
}

/** Enquanto a sessão é restaurada pelo cookie, não decide nada (evita "piscar" a tela de login). */
function Restoring() {
  return (
    <div role="status" aria-live="polite" className="grid min-h-dvh place-items-center text-sm text-musgo">
      Carregando sua sessão…
    </div>
  );
}

function Protected({ children }: { children: ReactNode }) {
  const { isAuthenticated, ready } = useAuth();
  if (!ready) return <Restoring />;
  if (!isAuthenticated) return <Navigate to="/entrar" replace />;
  return <Shell>{children}</Shell>;
}

export default function App() {
  const location = useLocation();
  const { isAuthenticated, ready } = useAuth();

  if (!ready) return <Restoring />;
  return (
    // reducedMotion="user": o Framer Motion desliga transforms se o SO pedir menos movimento
    <MotionConfig reducedMotion="user">
      <a
        href="#conteudo"
        className="sr-only z-[70] rounded-full bg-tinta px-4 py-2 font-semibold text-sobre focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Pular para o conteúdo
      </a>
      <AnimatePresence mode="wait" initial={false}>
        <Routes location={location} key={location.pathname}>
          <Route path="/entrar" element={isAuthenticated ? <Navigate to="/" replace /> : <Page><AuthPage /></Page>} />
          <Route path="/" element={<Protected><Page><DashboardPage /></Page></Protected>} />
          <Route path="/mercado" element={<Protected><Page><MarketPage /></Page></Protected>} />
          <Route path="/ativo/:ticker" element={<Protected><Page><AssetPage /></Page></Protected>} />
          <Route path="/indice/:ticker" element={<Protected><Page><IndexPage /></Page></Protected>} />
          <Route path="/ordens" element={<Protected><Page><OrdersPage /></Page></Protected>} />
          <Route path="/conta" element={<Protected><Page><AccountPage /></Page></Protected>} />
          <Route path="/operacoes" element={<Navigate to="/ordens" replace />} />
          <Route path="/ir" element={<Protected><Page><TaxPage /></Page></Protected>} />
          <Route path="/alertas" element={<Protected><Page><AlertsPage /></Page></Protected>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AnimatePresence>
    </MotionConfig>
  );
}
