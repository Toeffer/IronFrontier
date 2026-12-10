import { defineConfig } from 'vitest/config'
export default defineConfig({
  base: './',
  test: { include: ['tests/unit/**/*.test.ts', 'tests/integration/**/*.test.ts'] },
  build: { target: 'es2022', chunkSizeWarningLimit: 3200 },
})
