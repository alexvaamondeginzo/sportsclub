import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests against a real local Supabase stack (`supabase start`)
 * and a production build of the app. Run in CI (job "e2e"); locally:
 *   supabase start && npm run build && npm run test:e2e
 * The env vars come from `supabase status` (see .github/workflows/ci.yml).
 */
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false, // one story, in order: platform → club A → club B
  workers: 1,
  retries: 0, // the story is serial: a retry would replay it on top of its own data
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  globalSetup: "./tests/e2e/global-setup.ts",
  use: {
    baseURL: "http://localhost:3000",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    locale: "es-ES",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run start",
    url: "http://localhost:3000/api/health",
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
