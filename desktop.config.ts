import { defineConfig } from '@playwright/test'
import base from './playwright.config'
export default defineConfig({
  ...base,
  testDir: 'tests/desktop',
  timeout: 120000,
  workers: 1,
  webServer: undefined,
})
