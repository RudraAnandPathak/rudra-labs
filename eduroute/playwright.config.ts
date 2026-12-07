import { defineConfig, devices } from "@playwright/test";
/** Runs against the built app served by `npm run pages:dev` (Pages Functions + local D1) on port 8788. */
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 30_000,
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:8788",
    // Set E2E_CHANNEL=chrome to use an installed Google Chrome instead of the downloaded Playwright Chromium.
    ...(process.env.E2E_CHANNEL ? { channel: process.env.E2E_CHANNEL } : {}),
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
});
