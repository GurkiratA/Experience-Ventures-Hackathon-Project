import { defineConfig, devices } from '@playwright/test'

const port = 4173
/** The phone-mode dev server (`npm run phone`), with the relay that joins a phone to the laptop. */
const phonePort = 4174
/** The copy put online, built and served locally with the same relay handler (`npm run preview:hosted`). */
const hostedPort = 4175

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${port}`,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] }, testIgnore: /(phone|hosted)\.spec\.ts/ },
    { name: 'phone', use: { ...devices['Desktop Chrome'], baseURL: `http://localhost:${phonePort}` }, testMatch: /phone\.spec\.ts/ },
    { name: 'hosted', use: { ...devices['Desktop Chrome'], baseURL: `http://localhost:${hostedPort}` }, testMatch: /hosted\.spec\.ts/ },
  ],
  webServer: [
    {
      command: `npm run build && npx vite preview --port ${port} --strictPort`,
      url: `http://localhost:${port}`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      // --bypass-lock: runs beside a `npm run dev` you may have open (Vite allows one dev server per project).
      command: `npx vite --mode phone --port ${phonePort} --strictPort --bypass-lock`,
      url: `http://localhost:${phonePort}`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      // Its own output folder, so it never overwrites the plain build above while that one is served;
      // --bypass-lock: Vite allows one preview server per project, and the plain build has one.
      command: `npx tsc -b && npx vite build --mode hosted --outDir dist-hosted && npx vite preview --mode hosted --outDir dist-hosted --port ${hostedPort} --strictPort --bypass-lock`,
      url: `http://localhost:${hostedPort}`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
})
