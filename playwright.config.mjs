import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  reporter: [['list']],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    ...devices['Pixel 7'],
    // Il service worker metterebbe in cache versioni vecchie della pagina durante i test
    serviceWorkers: 'block',
    locale: 'it-IT',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'telefono', use: { browserName: 'chromium' } }],
  webServer: {
    command: `node tests/server.mjs`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: true,
    env: { PORT: String(PORT) },
  },
});
