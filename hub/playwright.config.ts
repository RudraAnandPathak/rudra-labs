import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 45_000,
  retries: 0,
  use: { baseURL: 'http://127.0.0.1:8788', launchOptions: { args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } },
  webServer: {
    command: 'npx wrangler pages dev out --port 8788 --ip 127.0.0.1 --local',
    url: 'http://127.0.0.1:8788',
    reuseExistingServer: true,
    timeout: 90_000,
  },
});
