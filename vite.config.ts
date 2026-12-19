import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  server: { host: true, port: Number(process.env.PORT) || 5173 },
  build: { target: 'es2022', chunkSizeWarningLimit: 1200, assetsInlineLimit: 0, modulePreload: false },
})
