import { sanitizeText } from './sanitize.transform';

describe('sanitizeText', () => {
  it('remove tags HTML e scripts', () => {
    expect(sanitizeText('<script>alert(1)</script>Olá')).toBe('alert(1)Olá');
    expect(sanitizeText('<img src=x onerror=alert(1)>texto')).toBe('texto');
  });

  it('remove pseudo-protocolo javascript:', () => {
    expect(sanitizeText('javascript:alert(1)')).toBe('alert(1)');
  });

  it('preserva quebras de linha e acentos', () => {
    expect(sanitizeText('  Linha 1\nLinha 2 — ção  ')).toBe('Linha 1\nLinha 2 — ção');
  });

  it('não altera valores que não são string', () => {
    expect(sanitizeText(42)).toBe(42);
  });
});
