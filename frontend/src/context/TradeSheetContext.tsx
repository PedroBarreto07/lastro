import { AnimatePresence } from 'framer-motion';
import { createContext, lazy, Suspense, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { MoneyKind } from '../components/MoneySheet';
import type { Side } from '../lib/types';

// Boleta e depósito ficam em chunks separados (só carregam quando abrem)
const TradeSheet = lazy(() => import('../components/TradeSheet'));
const MoneySheet = lazy(() => import('../components/MoneySheet'));

export interface TradePrefill {
  ticker?: string;
  side?: Side;
}

interface TradeSheetValue {
  /** abre a boleta (em qualquer tela) */
  openTrade(prefill?: TradePrefill): void;
  /** abre depósito ou saque, opcionalmente com um valor sugerido */
  openMoney(kind: MoneyKind, amountCents?: number): void;
}

const Ctx = createContext<TradeSheetValue | null>(null);

export function TradeSheetProvider({ children }: { children: ReactNode }) {
  const [prefill, setPrefill] = useState<TradePrefill | null>(null);
  const [money, setMoney] = useState<{ kind: MoneyKind; amountCents?: number } | null>(null);
  const openTrade = useCallback((p: TradePrefill = {}) => setPrefill(p), []);
  const openMoney = useCallback((kind: MoneyKind, amountCents?: number) => setMoney({ kind, amountCents }), []);
  const closeTrade = useCallback(() => setPrefill(null), []);
  const closeMoney = useCallback(() => setMoney(null), []);
  const value = useMemo(() => ({ openTrade, openMoney }), [openTrade, openMoney]);

  return (
    <Ctx.Provider value={value}>
      {children}
      <Suspense fallback={null}>
        <AnimatePresence>{prefill && <TradeSheet key="trade" prefill={prefill} onClose={closeTrade} />}</AnimatePresence>
        <AnimatePresence>
          {money && <MoneySheet key={`money-${money.kind}`} kind={money.kind} initialCents={money.amountCents} onClose={closeMoney} />}
        </AnimatePresence>
      </Suspense>
    </Ctx.Provider>
  );
}

export function useTradeSheet(): TradeSheetValue {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useTradeSheet precisa estar dentro de <TradeSheetProvider>');
  return ctx;
}
