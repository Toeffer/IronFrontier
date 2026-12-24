import { defineConfig } from '@playwright/test'
const url = 'http://127.0.0.1:43871/fabrik/'
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 90000,
  // „Neues Spiel“ erzeugt eine Welt mit 1.024 × 1.024 Zellen: bis zu 5 s, mit drei Browsern nebeneinander mehr.
  expect: { timeout: 15000 },
  workers: 1,
  use: {
    baseURL: url,
    actionTimeout: 18000,
    channel: process.env.IRON_FRONTIER_BROWSER === 'chrome' ? 'chrome' : 'msedge',
    viewport: { width: 1280, height: 720 },
  },
  webServer: { command: 'node scripts/serve-test.mjs', url, reuseExistingServer: false, stdout: process.env.IF_LAB ? 'pipe' : 'ignore' },
})
