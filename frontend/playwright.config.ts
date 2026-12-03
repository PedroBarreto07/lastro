import { defineConfig, devices } from '@playwright/test';

/**
 * E2E: sobe a API (banco SQLite isolado prisma/e2e.db, cotações simuladas) e o Vite.
 *   npm run e2e:install   (uma vez — baixa o Chromium)
 *   npm run e2e
 * PW_CHANNEL=chrome usa o Google Chrome instalado; PW_VIDEO=off desliga a gravação.
 */
const channel = process.env.PW_CHANNEL;
const withChannel = channel ? { channel } : {};

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 2 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: process.env.PW_VIDEO === 'off' ? 'off' : 'retain-on-failure',
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    ...withChannel,
  },
  projects: [
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'], ...withChannel } },
    {
      name: 'mobile-chromium',
      use: { ...devices['Pixel 7'], ...withChannel },
      testMatch: /(responsive|trading)\.spec\.ts/,
    },
  ],
  webServer: [
    {
      command: 'npm run e2e:server',
      cwd: '../backend',
      url: 'http://localhost:3000/api/health',
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: {
        DATABASE_URL: 'file:./e2e.db',
        NODE_ENV: 'test',
        SCRYPT_LOG_N: '14',
        THROTTLE_AUTH_LIMIT: '1000',
        MARKET_DATA_PROVIDER: 'simulated',
        MARKET_TICK_MS: '1000',
      },
    },
    {
      command: 'npm run dev',
      url: 'http://localhost:5173',
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
});
