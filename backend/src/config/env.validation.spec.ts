import { validateEnv } from './env.validation';

const base = {
  NODE_ENV: 'development',
  PORT: '3000',
  DATABASE_URL: 'file:./dev.db',
  FRONTEND_URL: 'http://localhost:5173',
  JWT_SECRET: 'Zq8vN2kLp4Rt7Wx1Yb5Hc9Jd3Mf6Gs0Qe-Ua_Vi2Ko8Ln4Pz7Tr1Sw5Xy9Bc3D',
  ENCRYPTION_KEY: '3f9a1c7e5b2d8f4a6c0e9b7d5f3a1c8e2b4d6f8a0c2e4b6d8f0a2c4e6b8d0f2a',
  MARKET_DATA_PROVIDER: 'simulated',
};

describe('validateEnv', () => {
  it('aceita uma configuração com segredos fortes', () => {
    expect(validateEnv(base).JWT_EXPIRES_IN).toBe('15m');
  });

  it('recusa a chave de exemplo (zeros) e o JWT_SECRET de exemplo', () => {
    expect(() => validateEnv({ ...base, ENCRYPTION_KEY: '0'.repeat(64) })).toThrow(/ENCRYPTION_KEY/);
    expect(() =>
      validateEnv({ ...base, JWT_SECRET: 'troque-este-segredo-por-um-valor-aleatorio-com-pelo-menos-32-caracteres' }),
    ).toThrow(/JWT_SECRET/);
  });

  it('em produção exige origens HTTPS exatas no CORS', () => {
    expect(() => validateEnv({ ...base, NODE_ENV: 'production' })).toThrow(/HTTPS/);
    expect(() => validateEnv({ ...base, NODE_ENV: 'production', FRONTEND_URL: '*' })).toThrow(/HTTPS/);
    expect(validateEnv({ ...base, NODE_ENV: 'production', FRONTEND_URL: 'https://app.lastro.dev' }).NODE_ENV).toBe('production');
  });
});
