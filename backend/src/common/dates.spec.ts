import { darfDueDate, dayKey, parseDay, todayB3, weekdaysBetween } from './dates';

describe('dates', () => {
  it('prazo do DARF é o último dia útil do mês seguinte', () => {
    expect(dayKey(darfDueDate('2026-01'))).toBe('2026-02-27'); // 28/02/2026 é sábado
    expect(dayKey(darfDueDate('2026-04'))).toBe('2026-05-29'); // 31/05/2026 é domingo
    expect(dayKey(darfDueDate('2026-12'))).toBe('2027-01-29'); // virada de ano
    expect(dayKey(darfDueDate('2026-06'))).toBe('2026-07-31');
  });

  it('rejeita datas inválidas', () => {
    expect(() => parseDay('2026-02-30')).toThrow();
    expect(() => parseDay('30/01/2026')).toThrow();
  });

  it('calcula "hoje" no fuso de São Paulo', () => {
    // 01:30 UTC do dia 10 ainda é dia 9 em São Paulo (UTC-3)
    expect(dayKey(todayB3(new Date('2026-03-10T01:30:00Z')))).toBe('2026-03-09');
  });

  it('lista apenas dias úteis', () => {
    const days = weekdaysBetween(parseDay('2026-11-27'), parseDay('2026-12-01'));
    expect(days.map(dayKey)).toEqual(['2026-11-27', '2026-11-30', '2026-12-01']);
  });
});
