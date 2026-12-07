import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  testMatch: /.*\.spec\.ts/,
  timeout: 90_000,
  workers: 1,
  reporter: [["list"]],
  webServer: { command: "node scripts/e2e-server.mjs", url: "http://localhost:8790/api/health", reuseExistingServer: !process.env.CI, timeout: 120_000, stdout: "ignore" },
  use: {
    baseURL: process.env.BASE_URL ?? "http://localhost:8790",
    trace: "off",
    acceptDownloads: true,
    // Set CHROME_PATH to use an installed Chrome when Playwright's own browser download is unavailable.
    launchOptions: { executablePath: process.env.CHROME_PATH || undefined, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] },
  },
});
