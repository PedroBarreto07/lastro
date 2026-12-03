import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { invalidateAccount } from '../hooks/usePortfolio';
import { openMarketStream } from '../lib/api';
import { sound } from '../lib/audio';
import { brl, qty } from '../lib/format';
import type { Quote } from '../lib/types';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

/** Store externo de cotações: cada componente assina só o ticker que usa (sem re-render global). */
class QuoteStore {
  private quotes = new Map<string, Quote>();
  private listeners = new Set<() => void>();
  private version = 0;

  set(list: Quote[]) {
    for (const q of list) this.quotes.set(q.ticker, q);
    this.version++;
    for (const l of this.listeners) l();
  }
  get(ticker: string) {
    return this.quotes.get(ticker);
  }
  getVersion = () => this.version;
  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };
}

type Status = 'connecting' | 'live' | 'offline';

interface MarketValue {
  store: QuoteStore;
  status: Status;
  /** adiciona tickers extras ao stream (ex.: ativo aberto no detalhe) */
  watch(tickers: string[]): () => void;
}

const MarketContext = createContext<MarketValue | null>(null);

export function MarketProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth();
  const queryClient = useQueryClient();
  const toast = useToast();
  const storeRef = useRef(new QuoteStore());
  const [status, setStatus] = useState<Status>('connecting');
  const [extra, setExtra] = useState<Record<string, number>>({});

  const watch = useCallback((tickers: string[]) => {
    setExtra((prev) => {
      const next = { ...prev };
      for (const t of tickers) next[t] = (next[t] ?? 0) + 1;
      return next;
    });
    return () =>
      setExtra((prev) => {
        const next = { ...prev };
        for (const t of tickers) {
          next[t] = (next[t] ?? 1) - 1;
          if (next[t] <= 0) delete next[t];
        }
        return next;
      });
  }, []);

  const extraKey = Object.keys(extra).sort().join(',');

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancel: (() => void) | null = null;
    let retry: number | undefined;
    let attempt = 0;

    const connect = () => {
      setStatus('connecting');
      cancel = openMarketStream(extraKey ? extraKey.split(',') : [], {
        onOpen: () => {
          attempt = 0;
          setStatus('live');
        },
        onQuotes: (quotes) => storeRef.current.set(quotes),
        onAlert: (alert) => {
          sound.chime();
          toast.show(
            `Alerta: ${alert.ticker} ${alert.direction === 'ABOVE' ? 'subiu até' : 'caiu até'} ${brl(alert.triggeredPriceCents ?? alert.targetCents)}`,
            'info',
          );
          void queryClient.invalidateQueries({ queryKey: ['alerts'] });
        },
        onOrder: (order) => {
          const what = `${order.side === 'BUY' ? 'compra' : 'venda'} de ${qty(order.quantity)} ${order.ticker}`;
          if (order.status === 'FILLED') {
            sound.confirm();
            toast.show(`Ordem executada: ${what} a ${brl(order.filledPriceCents ?? 0)}`, 'success');
          } else if (order.status === 'REJECTED') {
            sound.error();
            toast.show(`Ordem recusada (${what}): ${order.rejectReason ?? 'sem saldo ou posição'}`, 'error');
          }
          invalidateAccount(queryClient);
        },
        onClose: () => {
          setStatus('offline');
          attempt++;
          retry = window.setTimeout(connect, Math.min(15_000, 1000 * 2 ** attempt));
        },
      });
    };
    connect();
    return () => {
      cancel?.();
      window.clearTimeout(retry);
    };
  }, [isAuthenticated, extraKey, queryClient, toast]);

  const value = useMemo(() => ({ store: storeRef.current, status, watch }), [status, watch]);
  return <MarketContext.Provider value={value}>{children}</MarketContext.Provider>;
}

export function useMarket(): MarketValue {
  const ctx = useContext(MarketContext);
  if (!ctx) throw new Error('useMarket precisa estar dentro de <MarketProvider>');
  return ctx;
}

/** Cotação ao vivo de um ticker (re-renderiza só quando o store muda). */
export function useLiveQuote(ticker: string | undefined): Quote | undefined {
  const { store } = useMarket();
  useSyncExternalStore(store.subscribe, store.getVersion, store.getVersion);
  return ticker ? store.get(ticker) : undefined;
}

/** Versão do store — para recalcular totais da carteira a cada tick. */
export function useQuoteVersion(): { version: number; get: (t: string) => Quote | undefined } {
  const { store } = useMarket();
  const version = useSyncExternalStore(store.subscribe, store.getVersion, store.getVersion);
  return { version, get: (t: string) => store.get(t) };
}
