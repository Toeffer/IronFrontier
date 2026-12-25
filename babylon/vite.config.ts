import { defineConfig } from 'vite'
// Relative base: the build runs from any local folder or static server.
export default defineConfig({ base: './', build: { outDir: 'dist', chunkSizeWarningLimit: 8000 } })
