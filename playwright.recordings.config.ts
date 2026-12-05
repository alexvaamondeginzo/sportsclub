import { defineConfig } from "@playwright/test";

/**
 * Screen recordings of the real app for the social-media videos, in a demo
 * club with made-up people, against the local stack (workflow «Grabar
 * vídeos de la app»). Not a test suite: it only records.
 */
export default defineConfig({
  testDir: "tests/recordings",
  testMatch: /.*\.rec\.ts/,
  workers: 1,
  retries: 0,
  timeout: 120_000,
  reporter: "list",
  globalSetup: "./tests/recordings/demo.ts",
  use: { baseURL: "http://localhost:3000", locale: "es-ES", actionTimeout: 15_000 },
  webServer: { command: "npm run start", url: "http://localhost:3000/api/health", reuseExistingServer: false, timeout: 60_000 },
});
