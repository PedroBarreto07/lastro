export type Side = 'BUY' | 'SELL';
export type AssetType = 'ACAO' | 'FII' | 'ETF';

export interface User {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export interface AuthResponse {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: string;
  user: User;
}

export interface Asset {
  ticker: string;
  name: string;
  sector: string;
  type: AssetType;
}

export interface Quote {
  ticker: string;
  priceCents: number;
  prevCloseCents: number;
  changeCents: number;
  changePct: number;
  updatedAt: string;
  source: 'SIMULATED' | 'BRAPI' | 'YAHOO' | 'SIMULATED_FALLBACK' | 'STALE';
}

export interface DailyClose {
  day: string;
  closeCents: number;
}

export interface AssetStats {
  openCents: number | null;
  dayHighCents: number | null;
  dayLowCents: number | null;
  volume: number;
  week52HighCents: number | null;
  week52LowCents: number | null;
  firstTradeDay: string | null;
}

export interface AssetDetail extends Asset {
  quote: Quote;
  history?: DailyClose[];
  stats: AssetStats;
}

export type CandleRange = '1d' | '5d' | '1mo' | '6mo' | 'ytd' | '1y' | '5y' | 'max';

export interface Candle {
  t: number;
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
}

export interface CandleSeries {
  ticker: string;
  range: CandleRange;
  interval: string;
  intraday: boolean;
  firstTradeDay: string | null;
  candles: Candle[];
}

export interface Mover extends Quote {
  name: string;
}

export interface IndexQuote {
  ticker: string;
  name: string;
  unit: 'pts' | 'BRL';
  quote: Quote | null;
}

export interface Movers {
  gainers: Mover[];
  losers: Mover[];
  indexes: IndexQuote[];
  universeSize: number;
  asOf: string;
}

export interface MarketInfo {
  provider: 'simulated' | 'yahoo' | 'brapi';
  tickMs: number;
  openUniverse: boolean;
  indexes: { ticker: string; name: string; unit: 'pts' | 'BRL' }[];
}

export interface Balance {
  cashCents: number;
  reservedCents: number;
  availableCents: number;
  depositedCents: number;
  withdrawnCents: number;
}

export interface StatementEntry {
  id: string;
  kind: 'DEPOSIT' | 'WITHDRAWAL' | 'BUY' | 'SELL';
  description: string;
  amountCents: number;
  balanceAfterCents: number;
  at: string;
  ticker?: string;
}

export type OrderType = 'MARKET' | 'LIMIT';
export type OrderStatus = 'PENDING' | 'FILLED' | 'CANCELLED' | 'REJECTED';

export interface Order {
  id: string;
  ticker: string;
  assetName: string;
  side: Side;
  type: OrderType;
  quantity: number;
  limitPriceCents: number | null;
  status: OrderStatus;
  filledPriceCents: number | null;
  feesCents: number;
  totalCents: number;
  rejectReason: string | null;
  tradeId: string | null;
  createdAt: string;
  filledAt: string | null;
}

export interface PlaceOrderInput {
  ticker: string;
  side: Side;
  type: OrderType;
  quantity: number;
  limitPriceCents?: number;
  note?: string;
}

export interface Position {
  ticker: string;
  name: string;
  sector: string;
  type: AssetType;
  quantity: number;
  avgPriceCents: number;
  costCents: number;
  priceCents: number;
  marketValueCents: number;
  unrealizedCents: number;
  unrealizedPct: number;
  dayChangeCents: number;
  dayChangePct: number;
  weightBps: number;
  realizedCents: number;
}

export interface Allocation {
  sector: string;
  valueCents: number;
  weightBps: number;
  targetBps: number | null;
}

export interface Summary {
  totalValueCents: number;
  totalCostCents: number;
  unrealizedCents: number;
  unrealizedPct: number;
  realizedCents: number;
  dayChangeCents: number;
  dayChangePct: number;
  positions: Position[];
  allocation: Allocation[];
  cashCents: number;
  availableCents: number;
  reservedCents: number;
  equityCents: number;
  provider: 'simulated' | 'yahoo' | 'brapi';
  asOf: string;
}

export interface PerformancePoint {
  day: string;
  valueCents: number;
  investedCents: number;
}

export interface Performance {
  points: PerformancePoint[];
  startValueCents: number;
  endValueCents: number;
  gainCents: number;
}

export interface Trade {
  id: string;
  ticker: string;
  assetName: string;
  side: Side;
  quantity: number;
  priceCents: number;
  feesCents: number;
  totalCents: number;
  tradedAt: string;
  hasNote: boolean;
  note?: string;
  createdAt: string;
  /** só no cliente: item otimista */
  pending?: boolean;
}

export interface Target {
  sector: string;
  targetBps: number;
}

export interface RebalanceRow {
  sector: string;
  currentCents: number;
  currentBps: number;
  targetBps: number;
  afterCents: number;
  afterBps: number;
  gapCents: number;
  suggestedCents: number;
}

export interface Rebalance {
  totalCents: number;
  contributionCents: number;
  rows: RebalanceRow[];
  disclaimer: string;
}

export interface Thesis {
  ticker: string;
  text: string;
  updatedAt: string | null;
}

export interface Bucket {
  resultCents: number;
  carryInCents: number;
  compensatedCents: number;
  baseCents: number;
  taxCents: number;
  carryOutCents: number;
}

export type MonthStatus = 'DARF' | 'BELOW_MINIMUM' | 'EXEMPT' | 'LOSS' | 'NO_TAX';

export interface MonthTax {
  month: string;
  stockSwingSalesCents: number;
  totalSalesCents: number;
  exempt: boolean;
  exemptGainCents: number;
  buckets: { common: Bucket; day: Bucket; fii: Bucket };
  grossTaxCents: number;
  deferredInCents: number;
  taxDueCents: number;
  darfCents: number;
  deferredOutCents: number;
  dueDate: string | null;
  status: MonthStatus;
}

export interface Carry {
  common: number;
  day: number;
  fii: number;
}

export interface TaxReport {
  year: number;
  availableYears: number[];
  darfCode: string;
  months: MonthTax[];
  carryAtStart: Carry;
  carryAtEnd: Carry;
  totals: { salesCents: number; exemptGainCents: number; darfCents: number };
  disclaimer: string;
}

export interface Alert {
  id: string;
  ticker: string;
  assetName: string;
  direction: 'ABOVE' | 'BELOW';
  targetCents: number;
  active: boolean;
  triggeredAt: string | null;
  triggeredPriceCents: number | null;
  createdAt: string;
  pending?: boolean;
}

export interface Health {
  status: 'ok';
  now: string;
  today: string;
  marketProvider: 'simulated' | 'yahoo' | 'brapi';
}
