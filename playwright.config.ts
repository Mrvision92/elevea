import { defineConfig, devices } from "@playwright/test";

/**
 * Tests de bout en bout sur l'application locale (Supabase local + mode démo).
 *   npm run dev        (dans un autre terminal, ou laissé à Playwright)
 *   npm run test:e2e
 */
export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    locale: "fr-BE",
    timezoneId: "Europe/Brussels",
  },
  projects: [
    { name: "mobile", use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 844 }, isMobile: false, hasTouch: true } },
    { name: "tablette", use: { ...devices["Desktop Chrome"], viewport: { width: 768, height: 1024 } }, testMatch: /public\.spec/ },
    { name: "bureau", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } }, testMatch: /public\.spec/ },
  ],
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
