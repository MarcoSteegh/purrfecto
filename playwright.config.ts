import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? 'github' : 'html',

  use: {
    baseURL: 'http://localhost:5173',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    // Grotere timeouts omdat de dev-server en CSV-laden asynchroon zijn
    navigationTimeout: 60_000,
    actionTimeout: 15_000,
  },

  // buildCards() herbouwt bij sommige acties alle kaarten; onder parallelle
  // belasting duurt dat langer dan Playwrights standaard expect-timeout van 5 s.
  expect: {
    timeout: 30_000,
  },

  // Start de Vite dev-server vóór de E2E-tests
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:5173',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    // Wacht tot de dev-server daadwerkelijk reageert
    launchTimeout: 120_000,
  },

  // Alleen Chromium lokaal en in CI (sneller, minder dependencies)
  projects: [
    {
      name: 'chromium',
      use: devices['Desktop Chrome'],
    },
  ],
});
