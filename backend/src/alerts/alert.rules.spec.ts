import { isValidNewAlert, shouldTrigger } from './alert.rules';

describe('Regras de alerta de preço', () => {
  it('ABOVE dispara quando o preço atinge ou passa o alvo', () => {
    expect(shouldTrigger('ABOVE', 5000, 4999)).toBe(false);
    expect(shouldTrigger('ABOVE', 5000, 5000)).toBe(true);
    expect(shouldTrigger('ABOVE', 5000, 5100)).toBe(true);
  });

  it('BELOW dispara quando o preço cai até o alvo', () => {
    expect(shouldTrigger('BELOW', 3000, 3001)).toBe(false);
    expect(shouldTrigger('BELOW', 3000, 2990)).toBe(true);
  });

  it('não aceita alerta que já nasceria disparado', () => {
    expect(isValidNewAlert('ABOVE', 4000, 4100)).toBe(false);
    expect(isValidNewAlert('ABOVE', 4200, 4100)).toBe(true);
    expect(isValidNewAlert('BELOW', 4200, 4100)).toBe(false);
  });
});
