import { describe, expect, it } from 'vitest';
import { isTradingDay, marketSession } from './session';

// horários em São Paulo (UTC−3)
const at = (iso: string) => new Date(`${iso}-03:00`);

describe('marketSession', () => {
  it('pregão aberto no meio da tarde de um dia útil', () => {
    const s = marketSession(at('2026-12-01T14:30:00'));
    expect(s.phase).toBe('open');
    expect(s.detail).toBe('fecha em 2h30');
  });

  it('leilão de fechamento entre 16:55 e 17:00', () => {
    expect(marketSession(at('2026-12-01T16:57:00')).phase).toBe('closing');
  });

  it('pré-abertura entre 09:45 e 10:00', () => {
    expect(marketSession(at('2026-12-01T09:50:00'))).toMatchObject({ phase: 'pre', detail: 'abre em 10 min' });
  });

  it('fechado no fim de semana, com a próxima abertura na segunda', () => {
    const s = marketSession(at('2026-12-05T11:00:00')); // sábado
    expect(s.phase).toBe('closed');
    expect(s.detail).toMatch(/abre seg/);
  });

  it('considera feriados da B3', () => {
    expect(isTradingDay('2026-12-25')).toBe(false);
    expect(marketSession(at('2026-12-24T12:00:00')).phase).toBe('closed');
    expect(isTradingDay('2026-12-28')).toBe(true);
  });
});
