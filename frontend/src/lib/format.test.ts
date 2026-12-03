import { brl, brlSigned, centsToInput, parseBrlToCents, pctSigned } from './format';

describe('formatação monetária (pt-BR, centavos)', () => {
  it('formata centavos como reais', () => {
    expect(brl(123456)).toBe('R$ 1.234,56');
    expect(brl(5)).toBe('R$ 0,05');
  });

  it('mostra sinal explícito em resultados', () => {
    expect(brlSigned(1230)).toBe('+R$ 12,30');
    expect(brlSigned(-400)).toBe('−R$ 4,00');
    expect(brlSigned(0)).toBe('R$ 0,00');
  });

  it('formata percentuais com sinal', () => {
    expect(pctSigned(1.234)).toBe('+1,23%');
    expect(pctSigned(-0.5)).toBe('−0,50%');
  });

  it('converte texto digitado em centavos sem erro de ponto flutuante', () => {
    expect(parseBrlToCents('37,12')).toBe(3712);
    expect(parseBrlToCents('1.234,56')).toBe(123456);
    expect(parseBrlToCents('R$ 0,10')).toBe(10);
    expect(parseBrlToCents('19.99')).toBe(1999);
    expect(parseBrlToCents('')).toBeNull();
  });

  it('ida e volta entre input e centavos', () => {
    expect(parseBrlToCents(centsToInput(987654))).toBe(987654);
  });
});
