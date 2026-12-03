import { parseDay } from '../../common/dates';
import { SimulatedMarketProvider } from './simulated.provider';

describe('SimulatedMarketProvider', () => {
  it('é determinístico: duas instâncias geram o mesmo histórico', async () => {
    const a = new SimulatedMarketProvider();
    const b = new SimulatedMarketProvider();
    const from = parseDay('2025-01-01');
    const to = parseDay('2025-03-31');
    expect(await a.history('PETR4', from, to)).toEqual(await b.history('PETR4', from, to));
  });

  it('gera apenas dias úteis', async () => {
    const h = await new SimulatedMarketProvider().history('VALE3', parseDay('2025-06-01'), parseDay('2025-06-08'));
    expect(h.map((x) => x.day)).toEqual(['2025-06-02', '2025-06-03', '2025-06-04', '2025-06-05', '2025-06-06']);
  });

  it('mantém preços positivos e numa faixa plausível em torno da referência', async () => {
    const p = new SimulatedMarketProvider();
    const h = await p.history('MGLU3', parseDay('2023-01-02'), parseDay('2026-06-30'));
    for (const { closeCents } of h) {
      expect(closeCents).toBeGreaterThan(940 * 0.25);
      expect(closeCents).toBeLessThan(940 * 4);
    }
  });

  it('cotação viva oscila a cada tick e calcula variação contra o fechamento anterior', async () => {
    const p = new SimulatedMarketProvider();
    const before = await p.quote('ITUB4');
    for (let i = 0; i < 20; i++) p.tick(['ITUB4']);
    const after = await p.quote('ITUB4');
    expect(after.prevCloseCents).toBe(before.prevCloseCents);
    expect(after.changeCents).toBe(after.priceCents - after.prevCloseCents);
    expect(after.source).toBe('SIMULATED');
  });

  it('rejeita ticker fora do catálogo', async () => {
    await expect(new SimulatedMarketProvider().quote('XXXX3')).rejects.toThrow(/desconhecido/);
  });
});
