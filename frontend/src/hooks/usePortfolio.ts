import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useToast } from '../context/ToastContext';
import { api, ApiError } from '../lib/api';
import { sound } from '../lib/audio';
import type { Alert, Asset, CandleRange, Order, OrderStatus, PlaceOrderInput, Target, Thesis } from '../lib/types';

export const keys = {
  summary: ['summary'] as const,
  performance: (days: number) => ['performance', days] as const,
  trades: ['trades'] as const,
  tax: (year: number) => ['tax', year] as const,
  alerts: ['alerts'] as const,
  targets: ['targets'] as const,
  rebalance: (c: number) => ['rebalance', c] as const,
  asset: (t: string) => ['asset', t] as const,
  thesis: (t: string) => ['thesis', t] as const,
  assets: (q: string) => ['assets', q] as const,
  balance: ['balance'] as const,
  statement: ['statement'] as const,
  orders: (status?: OrderStatus) => ['orders', status ?? 'ALL'] as const,
  watchlist: ['watchlist'] as const,
  candles: (t: string, r: CandleRange) => ['candles', t, r] as const,
  movers: ['movers'] as const,
  sparklines: (t: string) => ['sparklines', t] as const,
};

const errMsg = (err: unknown, fallback: string) => (err instanceof ApiError ? err.message : fallback);

export const useSummary = () => useQuery({ queryKey: keys.summary, queryFn: api.summary });

export const usePerformance = (days: number) =>
  useQuery({ queryKey: keys.performance(days), queryFn: () => api.performance(days), placeholderData: keepPreviousData });

export const useTrades = () => useQuery({ queryKey: keys.trades, queryFn: api.trades });

export const useTaxReport = (year: number) =>
  useQuery({ queryKey: keys.tax(year), queryFn: () => api.taxReport(year), placeholderData: keepPreviousData });

export const useAlerts = () => useQuery({ queryKey: keys.alerts, queryFn: api.alerts });

export const useTargets = () => useQuery({ queryKey: keys.targets, queryFn: api.targets });

export const useRebalance = (contributionCents: number, enabled: boolean) =>
  useQuery({
    queryKey: keys.rebalance(contributionCents),
    queryFn: () => api.rebalance(contributionCents),
    enabled,
    placeholderData: keepPreviousData,
    retry: false,
  });

export const useAssetDetail = (ticker: string | null) =>
  useQuery({ queryKey: keys.asset(ticker ?? ''), queryFn: () => api.asset(ticker as string), enabled: !!ticker, staleTime: 60_000 });

export const useCandles = (ticker: string, range: CandleRange) =>
  useQuery({
    queryKey: keys.candles(ticker, range),
    queryFn: () => api.candles(ticker, range),
    staleTime: range === '1d' || range === '5d' ? 30_000 : 10 * 60_000,
    placeholderData: keepPreviousData,
    enabled: !!ticker,
  });

export const useMovers = () => useQuery({ queryKey: keys.movers, queryFn: api.movers, refetchInterval: 60_000 });

export const useSparklines = (tickers: string[]) => {
  const key = [...tickers].sort().join(',');
  return useQuery({
    queryKey: keys.sparklines(key),
    queryFn: () => api.sparklines(tickers),
    enabled: tickers.length > 0,
    staleTime: 10 * 60_000,
    placeholderData: keepPreviousData,
  });
};

export const useBalance = () => useQuery({ queryKey: keys.balance, queryFn: api.balance });

export const useStatement = () => useQuery({ queryKey: keys.statement, queryFn: api.statement });

export const useOrders = (status?: OrderStatus) =>
  useQuery({ queryKey: keys.orders(status), queryFn: () => api.orders(status) });

export const useWatchlist = () => useQuery({ queryKey: keys.watchlist, queryFn: api.watchlist });

export const useThesis = (ticker: string | null) =>
  useQuery({ queryKey: keys.thesis(ticker ?? ''), queryFn: () => api.thesis(ticker as string), enabled: !!ticker });

export const useAssetSearch = (q: string) =>
  useQuery({ queryKey: keys.assets(q), queryFn: () => api.assets(q), staleTime: 5 * 60_000, placeholderData: keepPreviousData });

/** Invalida tudo que deriva de saldo e operações (carteira, gráfico, extrato, ordens, IR, aporte). */
export function invalidateAccount(qc: ReturnType<typeof useQueryClient>) {
  for (const key of [keys.summary, keys.balance, keys.statement, keys.trades, ['orders'], ['performance'], ['tax'], ['rebalance']]) {
    void qc.invalidateQueries({ queryKey: key });
  }
}

/** Depósito simulado via Pix. */
export function useDeposit() {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (amountCents: number) => api.deposit(amountCents),
    onSuccess: (balance) => {
      qc.setQueryData(keys.balance, balance);
      sound.confirm();
    },
    onError: (err) => {
      sound.error();
      toast.show(errMsg(err, 'Não foi possível concluir o depósito'), 'error');
    },
    onSettled: () => invalidateAccount(qc),
  });
}

export function useWithdraw() {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (amountCents: number) => api.withdraw(amountCents),
    onSuccess: (balance) => {
      qc.setQueryData(keys.balance, balance);
      sound.confirm();
    },
    onError: (err) => {
      sound.error();
      toast.show(errMsg(err, 'Não foi possível concluir o saque'), 'error');
    },
    onSettled: () => invalidateAccount(qc),
  });
}

/**
 * Envia uma ordem. O servidor valida saldo e posição de novo (a boleta só avisa antes):
 * se recusar, a mensagem dele aparece na própria boleta.
 */
export function usePlaceOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: PlaceOrderInput) => api.placeOrder(input),
    onSuccess: (order) => {
      qc.setQueryData<Order[]>(keys.orders(), (old) => (old ? [order, ...old] : old));
      sound.confirm();
    },
    onError: () => sound.error(),
    onSettled: () => invalidateAccount(qc),
  });
}

export function useCancelOrder() {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (id: string) => api.cancelOrder(id),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: ['orders'] });
      const previous = qc.getQueryData<Order[]>(keys.orders());
      qc.setQueryData<Order[]>(keys.orders(), (old) =>
        old?.map((o) => (o.id === id ? { ...o, status: 'CANCELLED' as const } : o)),
      );
      return { previous };
    },
    onError: (err, _id, ctx) => {
      if (ctx?.previous) qc.setQueryData(keys.orders(), ctx.previous);
      toast.show(errMsg(err, 'Não foi possível cancelar a ordem'), 'error');
    },
    onSuccess: (o) => toast.show(`Ordem de ${o.side === 'BUY' ? 'compra' : 'venda'} de ${o.ticker} cancelada`, 'success'),
    onSettled: () => invalidateAccount(qc),
  });
}

/** Favoritar/desfavoritar com atualização otimista (a estrela responde na hora). */
export function useToggleWatch() {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: ({ asset, on }: { asset: Asset; on: boolean }) => (on ? api.watch(asset.ticker) : api.unwatch(asset.ticker)),
    onMutate: async ({ asset, on }) => {
      await qc.cancelQueries({ queryKey: keys.watchlist });
      const previous = qc.getQueryData<Asset[]>(keys.watchlist);
      qc.setQueryData<Asset[]>(keys.watchlist, (old = []) =>
        on ? [...old.filter((a) => a.ticker !== asset.ticker), asset] : old.filter((a) => a.ticker !== asset.ticker),
      );
      return { previous };
    },
    onError: (err, _v, ctx) => {
      qc.setQueryData(keys.watchlist, ctx?.previous);
      toast.show(errMsg(err, 'Não foi possível atualizar os favoritos'), 'error');
    },
    onSuccess: (list) => qc.setQueryData(keys.watchlist, list),
  });
}

export function useCreateAlert() {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (input: { ticker: string; direction: 'ABOVE' | 'BELOW'; targetCents: number }) => api.createAlert(input),
    onMutate: async (input) => {
      await qc.cancelQueries({ queryKey: keys.alerts });
      const previous = qc.getQueryData<Alert[]>(keys.alerts);
      const optimistic: Alert = {
        id: `temp-${Date.now()}`,
        ticker: input.ticker,
        assetName: input.ticker,
        direction: input.direction,
        targetCents: input.targetCents,
        active: true,
        triggeredAt: null,
        triggeredPriceCents: null,
        createdAt: new Date().toISOString(),
        pending: true,
      };
      qc.setQueryData<Alert[]>(keys.alerts, (old) => [optimistic, ...(old ?? [])]);
      return { previous };
    },
    onError: (err, _i, ctx) => {
      if (ctx) qc.setQueryData(keys.alerts, ctx.previous);
      sound.error();
      toast.show(errMsg(err, 'Não foi possível criar o alerta'), 'error');
    },
    onSuccess: (a) => toast.show(`Alerta de ${a.ticker} criado`, 'success'),
    onSettled: () => void qc.invalidateQueries({ queryKey: keys.alerts }),
  });
}

export function useDeleteAlert() {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (id: string) => api.deleteAlert(id),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: keys.alerts });
      const previous = qc.getQueryData<Alert[]>(keys.alerts);
      qc.setQueryData<Alert[]>(keys.alerts, (old) => (old ?? []).filter((a) => a.id !== id));
      return { previous };
    },
    onError: (err, _i, ctx) => {
      if (ctx) qc.setQueryData(keys.alerts, ctx.previous);
      toast.show(errMsg(err, 'Não foi possível excluir o alerta'), 'error');
    },
    onSettled: () => void qc.invalidateQueries({ queryKey: keys.alerts }),
  });
}

export function useSetTargets() {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (targets: Target[]) => api.setTargets(targets),
    onMutate: async (targets) => {
      await qc.cancelQueries({ queryKey: keys.targets });
      const previous = qc.getQueryData<Target[]>(keys.targets);
      qc.setQueryData(keys.targets, targets.filter((t) => t.targetBps > 0));
      return { previous };
    },
    onError: (err, _t, ctx) => {
      if (ctx) qc.setQueryData(keys.targets, ctx.previous);
      toast.show(errMsg(err, 'Não foi possível salvar as metas'), 'error');
    },
    onSuccess: () => toast.show('Metas salvas', 'success'),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: keys.targets });
      void qc.invalidateQueries({ queryKey: keys.summary });
      void qc.invalidateQueries({ queryKey: ['rebalance'] });
    },
  });
}

export function useSaveThesis(ticker: string) {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (text: string) => api.saveThesis(ticker, text),
    onMutate: async (text) => {
      const previous = qc.getQueryData<Thesis>(keys.thesis(ticker));
      qc.setQueryData<Thesis>(keys.thesis(ticker), { ticker, text, updatedAt: new Date().toISOString() });
      return { previous };
    },
    onError: (err, _t, ctx) => {
      qc.setQueryData(keys.thesis(ticker), ctx?.previous);
      toast.show(errMsg(err, 'Não foi possível salvar a tese'), 'error');
    },
    onSuccess: () => toast.show('Tese salva (cifrada)', 'success'),
  });
}
