import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests run against the production web build and the API, on their own ports,
 * using the disposable test database (NODE_ENV=test → DB_TEST_NAME). Your dev servers on
 * 4000/5173 and the development database are never touched.
 *
 * Locally you can reuse an installed browser instead of downloading Playwright's Chromium:
 *   PLAYWRIGHT_CHANNEL=chrome npm run test:e2e      (or msedge)
 */
const API_PORT = Number(process.env.E2E_API_PORT ?? 4100);
const WEB_PORT = Number(process.env.E2E_WEB_PORT ?? 4173);
export const WEB_URL = `http://127.0.0.1:${WEB_PORT}`;
const API_URL = `http://127.0.0.1:${API_PORT}`;
const isCI = Boolean(process.env.CI);

export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/global-setup.ts',
  // The suite shares one database, so tests run in a single worker, in file order.
  fullyParallel: false,
  workers: 1,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: isCI ? [['github'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL: WEB_URL,
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    locale: 'en-IN',
    timezoneId: 'Asia/Kolkata',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      name: 'api',
      command: 'npx tsx --conditions=development apps/api/src/server.ts',
      url: `${API_URL}/api/v1/health`,
      reuseExistingServer: !isCI,
      timeout: 60_000,
      env: {
        NODE_ENV: 'test',
        API_PORT: String(API_PORT),
        WEB_ORIGIN: WEB_URL,
      },
    },
    {
      name: 'web',
      // Serves the production build (SSR, CSP and the /api + /socket.io proxy).
      command:
        'npm run build -w @ember-olive/shared && npm run build -w @ember-olive/web && node apps/web/server.js',
      url: WEB_URL,
      reuseExistingServer: !isCI,
      timeout: 180_000,
      env: {
        NODE_ENV: 'production',
        WEB_PORT: String(WEB_PORT),
        WEB_HOST: '127.0.0.1',
        API_INTERNAL_URL: API_URL,
      },
    },
  ],
});
