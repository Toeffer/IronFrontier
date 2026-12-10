import { defineConfig } from '@playwright/test'
import base from './playwright.config'
export default defineConfig({
  ...base,
  testDir: 'tests/benchmark',
  use: { ...base.use, baseURL: 'http://127.0.0.1:43873' },
  webServer: {
    command: 'npm run preview -- --port 43873 --strictPort',
    url: 'http://127.0.0.1:43873',
    reuseExistingServer: false,
  },
})
