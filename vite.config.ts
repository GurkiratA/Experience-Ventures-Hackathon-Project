/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { hostedRelayPreview } from './src/phone-link/server/hostedPreview.ts'
import { phoneRelay } from './src/phone-link/server/relayPlugin.ts'

// `npm run phone` serves in phone mode: every browser on the local network shares one demo
// through a small relay in the dev server (src/phone-link). `--mode hosted` builds the copy put
// online, which shares through api/relay.ts; `npm run preview:hosted` serves it with that relay.
// `npm run dev` and plain builds have none.
export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), ...(mode === 'phone' ? [phoneRelay()] : []), ...(mode === 'hosted' ? [hostedRelayPreview()] : [])],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    css: false,
  },
}))
