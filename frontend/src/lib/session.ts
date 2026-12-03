/**
 * Horário do pregão da B3 (mercado à vista), no fuso de São Paulo:
 *   09:45–10:00 leilão de pré-abertura · 10:00–16:55 negociação contínua
 *   16:55–17:00 leilão de fechamento · fora disso, fechado.
 * Feriados nacionais da B3 de 2026–2027 incluídos (sem pregão).
 */
export type SessionPhase = 'pre' | 'open' | 'closing' | 'closed';

export interface SessionStatus {
  phase: SessionPhase;
  label: string;
  /** texto curto: "fecha em 2h13" / "abre seg. 10:00" */
  detail: string;
  /** milissegundos até a próxima mudança de fase */
  msToNext: number;
}

const HOLIDAYS = new Set([
  '2026-01-01', '2026-02-16', '2026-02-17', '2026-04-03', '2026-04-21', '2026-05-01', '2026-06-04',
  '2026-09-07', '2026-10-12', '2026-11-02', '2026-11-20', '2026-12-24', '2026-12-25', '2026-12-31',
  '2027-01-01', '2027-02-08', '2027-02-09', '2027-03-26', '2027-04-21', '2027-05-27', '2027-09-07',
  '2027-10-12', '2027-11-02', '2027-11-15', '2027-11-20', '2027-12-24', '2027-12-31',
]);

const MIN = 60_000;
const PRE = 9 * 60 + 45;
const OPEN = 10 * 60;
const CLOSING = 16 * 60 + 55;
const CLOSE = 17 * 60;

/** Partes da data/hora atuais em São Paulo. */
function spParts(now: Date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Sao_Paulo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
      weekday: 'short',
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  return {
    day: `${parts.year}-${parts.month}-${parts.day}`,
    minutes: Number(parts.hour) * 60 + Number(parts.minute) + Number(parts.second) / 60,
    weekday: parts.weekday as string,
  };
}

export function isTradingDay(day: string): boolean {
  const wd = new Date(`${day}T12:00:00Z`).getUTCDay();
  return wd !== 0 && wd !== 6 && !HOLIDAYS.has(day);
}

function nextTradingDay(day: string): string {
  const d = new Date(`${day}T12:00:00Z`);
  do d.setUTCDate(d.getUTCDate() + 1);
  while (!isTradingDay(d.toISOString().slice(0, 10)));
  return d.toISOString().slice(0, 10);
}

const weekdayFmt = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', timeZone: 'UTC' });

function duration(ms: number): string {
  const m = Math.max(0, Math.ceil(ms / MIN));
  const h = Math.floor(m / 60);
  return h > 0 ? `${h}h${String(m % 60).padStart(2, '0')}` : `${m} min`;
}

export function marketSession(now = new Date()): SessionStatus {
  const { day, minutes } = spParts(now);
  const until = (target: number) => (target - minutes) * MIN;

  if (isTradingDay(day)) {
    if (minutes >= OPEN && minutes < CLOSING) {
      return { phase: 'open', label: 'Pregão aberto', detail: `fecha em ${duration(until(CLOSE))}`, msToNext: until(CLOSING) };
    }
    if (minutes >= CLOSING && minutes < CLOSE) {
      return { phase: 'closing', label: 'Leilão de fechamento', detail: `encerra em ${duration(until(CLOSE))}`, msToNext: until(CLOSE) };
    }
    if (minutes >= PRE && minutes < OPEN) {
      return { phase: 'pre', label: 'Pré-abertura', detail: `abre em ${duration(until(OPEN))}`, msToNext: until(OPEN) };
    }
    if (minutes < PRE) {
      return { phase: 'closed', label: 'Pregão fechado', detail: `abre hoje às 10:00`, msToNext: until(PRE) };
    }
  }
  const next = nextTradingDay(day);
  const daysAhead = Math.round((Date.parse(`${next}T12:00:00Z`) - Date.parse(`${day}T12:00:00Z`)) / 86_400_000);
  const when = daysAhead === 1 ? 'amanhã' : weekdayFmt.format(new Date(`${next}T12:00:00Z`)).replace('.', '');
  const msToNext = (daysAhead * 24 * 60 - minutes + PRE) * MIN;
  return { phase: 'closed', label: 'Pregão fechado', detail: `abre ${when} às 10:00`, msToNext };
}
