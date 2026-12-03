/**
 * Datas de pregão são tratadas como "dias" (YYYY-MM-DD), armazenados como 00:00 UTC.
 * O "hoje" é calculado no fuso da B3 (America/Sao_Paulo).
 */

export const B3_TIMEZONE = 'America/Sao_Paulo';

export function dayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function monthKey(date: Date): string {
  return date.toISOString().slice(0, 7);
}

export function parseDay(key: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) throw new Error(`Data inválida: ${key}`);
  const d = new Date(`${key}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime()) || dayKey(d) !== key) throw new Error(`Data inválida: ${key}`);
  return d;
}

/** Dia atual em São Paulo, como Date 00:00 UTC. */
export function todayB3(now: Date = new Date()): Date {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: B3_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
  return parseDay(parts);
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 86_400_000);
}

export function isWeekday(date: Date): boolean {
  const d = date.getUTCDay();
  return d !== 0 && d !== 6;
}

/**
 * Último dia útil (seg–sex) do mês seguinte ao `month` (YYYY-MM).
 * Prazo do DARF de renda variável. Não considera feriados nacionais.
 */
export function darfDueDate(month: string): Date {
  const [y, m] = month.split('-').map(Number);
  // dia 0 do mês m+2 = último dia do mês m+1
  let d = new Date(Date.UTC(y, m + 1, 0));
  while (!isWeekday(d)) d = addDays(d, -1);
  return d;
}

/** Lista de dias úteis (seg–sex) entre `from` e `to`, inclusive. */
export function weekdaysBetween(from: Date, to: Date): Date[] {
  const out: Date[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) if (isWeekday(d)) out.push(d);
  return out;
}
