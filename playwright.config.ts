import { defineConfig } from '@playwright/test'

// ENGINE=webkit tests the engine behind Safari. Set SITE_URL to test the published site. CHANNEL=msedge uses an installed browser.
const site = process.env.SITE_URL

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  // GitHub's machines are slow at times. A test that needs its second try is listed as flaky.
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : 4,
  use: {
    baseURL: site ?? 'http://localhost:4174/claynotes/',
    actionTimeout: 10_000,
    browserName: process.env.ENGINE === 'webkit' ? 'webkit' : 'chromium',
    channel: process.env.CHANNEL,
    screenshot: 'only-on-failure',
    viewport: { width: 820, height: 1180 },
  },
  webServer: site
    ? undefined
    : { command: 'pnpm build && pnpm preview --port 4174 --strictPort', url: 'http://localhost:4174/claynotes/' },
})
