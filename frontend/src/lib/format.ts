const brlFmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const numFmt = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const intFmt = new Intl.NumberFormat('pt-BR');

/** 123456 → "R$ 1.234,56" (troca o espaço especial do Intl por um espaço normal) */
export function brl(cents: number): string {
  return brlFmt.format(cents / 100).replace(/ /g, ' ');
}

/** com sinal explícito: "+R$ 12,30" / "−R$ 4,00" */
export function brlSigned(cents: number): string {
  if (cents === 0) return brl(0);
  return `${cents > 0 ? '+' : '−'}${brl(Math.abs(cents))}`;
}

export function pct(value: number, digits = 2): string {
  return `${value.toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits })}%`;
}

export function pctSigned(value: number, digits = 2): string {
  if (value === 0) return pct(0, digits);
  return `${value > 0 ? '+' : '−'}${pct(Math.abs(value), digits)}`;
}

export const bpsToPct = (bps: number) => bps / 100;

export function qty(n: number): string {
  return intFmt.format(n);
}

/** "R$ 37,12" → 3712 ; aceita "37,12", "37.12", "1.234,56" */
export function parseBrlToCents(input: string): number | null {
  const clean = input.replace(/[^\d,.-]/g, '');
  if (!clean) return null;
  const normalized = clean.includes(',') ? clean.replace(/\./g, '').replace(',', '.') : clean;
  const value = Number(normalized);
  if (!Number.isFinite(value)) return null;
  return Math.round(value * 100);
}

export function centsToInput(cents: number): string {
  return numFmt.format(cents / 100);
}

const monthFmt = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const dayFmt = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', timeZone: 'UTC' });
const fullDayFmt = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'long', year: 'numeric', timeZone: 'UTC' });

export function monthLabel(month: string): string {
  const s = monthFmt.format(new Date(`${month}-01T00:00:00Z`));
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function dayLabel(day: string): string {
  return dayFmt.format(new Date(`${day}T00:00:00Z`)).replace('.', '');
}

export function fullDayLabel(day: string): string {
  return fullDayFmt.format(new Date(`${day}T00:00:00Z`));
}

export function toneOf(value: number): 'alta' | 'baixa' | 'neutro' {
  return value > 0 ? 'alta' : value < 0 ? 'baixa' : 'neutro';
}

export const toneText = { alta: 'text-alta', baixa: 'text-baixa', neutro: 'text-musgo' } as const;

/** Data de hoje no fuso de São Paulo (YYYY-MM-DD) */
export function todayB3(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
}

/** Último dia útil até hoje (para pré-preencher operações) */
export function lastTradingDay(): string {
  const d = new Date(`${todayB3()}T00:00:00Z`);
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6) d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

const compactFmt = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 });

/** 5_027_200 → "5 mi" */
export function compact(n: number): string {
  return compactFmt.format(n);
}

/** Valor de índice em "centavos" → "178.348 pts" ; dólar → "R$ 5,56" */
export function indexValue(cents: number, unit: 'pts' | 'BRL'): string {
  if (unit === 'BRL') return brl(cents);
  return `${intFmt.format(Math.round(cents / 100))} pts`;
}

const timeFmt = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });
const dateTimeFmt = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'America/Sao_Paulo',
});

export function timeLabel(iso: string): string {
  return timeFmt.format(new Date(iso));
}

export function dateTimeLabel(iso: string): string {
  return dateTimeFmt.format(new Date(iso)).replace('.', '');
}

/** Emolumentos + liquidação da B3 (0,03%), mesma regra do servidor. Corretagem zero. */
export const B3_FEE_BPS = 3;
export function b3Fees(grossCents: number): number {
  if (grossCents <= 0) return 0;
  return Math.max(1, Math.round((grossCents * B3_FEE_BPS) / 10_000));
}

/** Maior quantidade que cabe no saldo, com as taxas. */
export function maxAffordable(availableCents: number, priceCents: number): number {
  if (priceCents <= 0 || availableCents <= 0) return 0;
  let q = Math.floor(availableCents / priceCents);
  while (q > 0 && q * priceCents + b3Fees(q * priceCents) > availableCents) q--;
  return q;
}

/** Máscara de moeda enquanto digita: "123456" → "1.234,56" */
export function maskCurrency(raw: string): string {
  const digits = raw.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 12);
  if (!digits) return '';
  return numFmt.format(Number(digits) / 100);
}
