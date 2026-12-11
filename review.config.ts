import { defineConfig } from '@playwright/test'
import base from './playwright.config'
export default defineConfig({
  ...base,
  testDir: 'tests/review',
  // Playwright empties its output folder at start; the review saves live in test-results/review-saves.
  outputDir: 'test-results/review-output',
  timeout: 120000,
  use: { ...base.use, baseURL: 'http://127.0.0.1:43874' },
  webServer: {
    command: 'npm run preview -- --port 43874 --strictPort',
    url: 'http://127.0.0.1:43874',
    reuseExistingServer: false,
  },
})
