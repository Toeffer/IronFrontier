import { defineConfig } from '@playwright/test'
import base from './playwright.config'
export default defineConfig({
  ...base,
  testDir: 'tests/playthrough',
  outputDir: '.local/playthrough-results',
  use: { ...base.use, baseURL: 'http://127.0.0.1:43872', actionTimeout: 12000 },
  workers: 1,
  webServer: {
    command: 'npm run preview -- --port 43872 --strictPort',
    url: 'http://127.0.0.1:43872',
    reuseExistingServer: false,
  },
})
