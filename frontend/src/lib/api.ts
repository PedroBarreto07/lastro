import type {
  Alert,
  Asset,
  AssetDetail,
  AuthResponse,
  Balance,
  CandleRange,
  CandleSeries,
  Health,
  MarketInfo,
  Movers,
  Order,
  OrderStatus,
  Performance,
  PlaceOrderInput,
  Quote,
  Rebalance,
  StatementEntry,
  Summary,
  Target,
  TaxReport,
  Thesis,
  Trade,
} from './types';

const BASE_URL = import.meta.env.VITE_API_URL ?? '/api';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly body?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/**
 * Access token (15 min) só na memória do módulo — nunca em localStorage/sessionStorage,
 * onde um XSS o leria. A sessão sobrevive ao F5 pelo refresh token, guardado pelo
 * navegador num cookie HttpOnly (invisível ao JavaScript) e girado a cada renovação.
 */
const session = {
  token: null as string | null,
  onUnauthorized: null as null | (() => void),
  onRefreshed: null as null | ((res: AuthResponse) => void),
};

export const apiSession = {
  setToken(token: string | null) {
    session.token = token;
  },
  getToken() {
    return session.token;
  },
  setOnUnauthorized(fn: (() => void) | null) {
    session.onUnauthorized = fn;
  },
  setOnRefreshed(fn: ((res: AuthResponse) => void) | null) {
    session.onRefreshed = fn;
  },
};

/** Header exigido pela API nas rotas de sessão (proteção CSRF). */
const CSRF = { 'X-Requested-With': 'lastro' };

async function parseError(res: Response): Promise<ApiError> {
  const data = await res.json().catch(() => undefined);
  const raw = (data as { message?: string | string[] } | undefined)?.message;
  const message = Array.isArray(raw) ? raw.join(' • ') : raw ?? `Erro ${res.status}`;
  return new ApiError(res.status, message, data);
}

/** Rotas /auth: levam o cookie de sessão e o header anti-CSRF. */
async function authCall<T>(path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        ...CSRF,
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(session.token ? { Authorization: `Bearer ${session.token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Sem conexão com o servidor. Verifique se a API está rodando.');
  }
  if (!res.ok) throw await parseError(res);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

let refreshing: Promise<AuthResponse | null> | null = null;

async function doRefresh(): Promise<AuthResponse | null> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await authCall<AuthResponse>('/auth/refresh');
      session.token = res.accessToken;
      session.onRefreshed?.(res);
      return res;
    } catch (err) {
      // 401 logo após outra aba girar o token: o cookie já foi atualizado, tenta mais uma vez
      if (!(err instanceof ApiError) || err.status !== 401 || attempt === 1) break;
      await new Promise((r) => setTimeout(r, 300));
    }
  }
  session.token = null;
  return null;
}

/**
 * Renova o access token. Chamadas simultâneas compartilham a mesma requisição e, entre abas,
 * a Web Locks API serializa a renovação (o refresh token é de uso único).
 */
export function refreshSession(): Promise<AuthResponse | null> {
  if (!refreshing) {
    const run: Promise<AuthResponse | null> =
      typeof navigator !== 'undefined' && navigator.locks
        ? (async () => await navigator.locks.request('lastro-refresh', doRefresh))()
        : doRefresh();
    refreshing = run.finally(() => {
      refreshing = null;
    });
  }
  return refreshing;
}

async function request<T>(
  path: string,
  init: { method?: string; body?: unknown } = {},
  retried = false,
): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (init.body !== undefined) headers['Content-Type'] = 'application/json';
  if (session.token) headers.Authorization = `Bearer ${session.token}`;

  let res: Response;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      method: init.method ?? 'GET',
      headers,
      credentials: 'omit', // o resto da API não usa cookie: imune a CSRF
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Sem conexão com o servidor. Verifique se a API está rodando.');
  }
  if (res.status === 401 && session.token) {
    // access token expirou: renova uma vez e repete a requisição
    if (!retried && (await refreshSession())) return request<T>(path, init, true);
    session.onUnauthorized?.();
  }
  if (!res.ok) throw await parseError(res);
  if (res.status === 204) return undefined as T;
  return (await res.json().catch(() => undefined)) as T;
}

const enc = encodeURIComponent;

export const api = {
  health: () => request<Health>('/health'),
  register: (body: { name: string; email: string; password: string }) =>
    authCall<AuthResponse>('/auth/register', body),
  login: (body: { email: string; password: string }) => authCall<AuthResponse>('/auth/login', body),
  logout: () => authCall<void>('/auth/logout'),
  logoutAll: () => authCall<void>('/auth/logout-all'),

  summary: () => request<Summary>('/portfolio/summary'),
  performance: (days: number) => request<Performance>(`/portfolio/performance?days=${days}`),
  targets: () => request<Target[]>('/portfolio/targets'),
  setTargets: (targets: Target[]) => request<Target[]>('/portfolio/targets', { method: 'PUT', body: { targets } }),
  rebalance: (contributionCents: number) =>
    request<Rebalance>(`/portfolio/rebalance?contributionCents=${contributionCents}`),
  thesis: (ticker: string) => request<Thesis>(`/portfolio/theses/${enc(ticker)}`),
  saveThesis: (ticker: string, text: string) =>
    request<Thesis>(`/portfolio/theses/${enc(ticker)}`, { method: 'PUT', body: { text } }),

  trades: () => request<Trade[]>('/trades'),
  trade: (id: string) => request<Trade>(`/trades/${enc(id)}`),

  balance: () => request<Balance>('/account/balance'),
  statement: () => request<StatementEntry[]>('/account/statement'),
  deposit: (amountCents: number) => request<Balance>('/account/deposit', { method: 'POST', body: { amountCents } }),
  withdraw: (amountCents: number) => request<Balance>('/account/withdraw', { method: 'POST', body: { amountCents } }),

  orders: (status?: OrderStatus) => request<Order[]>(`/orders${status ? `?status=${status}` : ''}`),
  placeOrder: (body: PlaceOrderInput) => request<Order>('/orders', { method: 'POST', body }),
  cancelOrder: (id: string) => request<Order>(`/orders/${enc(id)}`, { method: 'DELETE' }),

  watchlist: () => request<Asset[]>('/watchlist'),
  watch: (ticker: string) => request<Asset[]>(`/watchlist/${enc(ticker)}`, { method: 'PUT' }),
  unwatch: (ticker: string) => request<Asset[]>(`/watchlist/${enc(ticker)}`, { method: 'DELETE' }),

  taxReport: (year: number) => request<TaxReport>(`/tax/report?year=${year}`),

  alerts: () => request<Alert[]>('/alerts'),
  createAlert: (body: { ticker: string; direction: 'ABOVE' | 'BELOW'; targetCents: number }) =>
    request<Alert>('/alerts', { method: 'POST', body }),
  deleteAlert: (id: string) => request<void>(`/alerts/${enc(id)}`, { method: 'DELETE' }),

  assets: (q = '') => request<Asset[]>(`/market/assets${q ? `?q=${enc(q)}` : ''}`),
  asset: (ticker: string) => request<AssetDetail>(`/market/assets/${enc(ticker)}`),
  quotes: (tickers: string[]) => request<Quote[]>(`/market/quotes?tickers=${tickers.map(enc).join(',')}`),
  candles: (ticker: string, range: CandleRange) =>
    request<CandleSeries>(`/market/candles/${enc(ticker)}?range=${range}`),
  movers: () => request<Movers>('/market/movers'),
  marketInfo: () => request<MarketInfo>('/market/info'),
  sparklines: (tickers: string[]) =>
    request<Record<string, number[]>>(`/market/sparklines?tickers=${tickers.map(enc).join(',')}`),
};

export interface StreamHandlers {
  onQuotes(quotes: Quote[]): void;
  onAlert(alert: Alert): void;
  /** ordem limitada executada ou recusada pela mesa */
  onOrder?(order: Order): void;
  onOpen?(): void;
  /** conexão caiu (o chamador decide reconectar) */
  onClose?(): void;
}

/**
 * Lê o stream SSE com fetch (EventSource não envia o header Authorization,
 * e colocar o JWT na URL o exporia em logs). Retorna uma função para cancelar.
 */
export function openMarketStream(tickers: string[], handlers: StreamHandlers): () => void {
  const controller = new AbortController();
  const qs = tickers.length ? `?tickers=${tickers.map(enc).join(',')}` : '';

  void (async () => {
    const res = await fetch(`${BASE_URL}/market/stream${qs}`, {
      headers: { Accept: 'text/event-stream', Authorization: `Bearer ${session.token ?? ''}` },
      credentials: 'omit',
      signal: controller.signal,
    });
    // token expirado: renova antes de o chamador reconectar
    if (res.status === 401 && !(await refreshSession())) session.onUnauthorized?.();
    if (!res.ok || !res.body) throw new ApiError(res.status, 'Falha ao abrir o stream de cotações');
    handlers.onOpen?.();
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += value;
      let idx: number;
      while ((idx = buffer.indexOf('\n\n')) >= 0) {
        const chunk = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 2);
        let event = 'message';
        const data: string[] = [];
        for (const line of chunk.split('\n')) {
          if (line.startsWith('event:')) event = line.slice(6).trim();
          else if (line.startsWith('data:')) data.push(line.slice(5).trim());
        }
        if (!data.length) continue;
        const payload = JSON.parse(data.join('\n'));
        if (event === 'quotes') handlers.onQuotes(payload.quotes as Quote[]);
        else if (event === 'alert') handlers.onAlert(payload as Alert);
        else if (event === 'order') handlers.onOrder?.(payload as Order);
      }
    }
    throw new Error('stream encerrado');
  })().catch(() => {
    if (!controller.signal.aborted) handlers.onClose?.();
  });

  return () => controller.abort();
}
