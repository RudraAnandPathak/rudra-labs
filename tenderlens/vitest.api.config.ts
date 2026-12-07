import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname) } },
  test: { include: ["tests/functions/**/*.test.ts"], environment: "node", globalSetup: ["tests/functions/globalSetup.ts"], testTimeout: 60_000, hookTimeout: 90_000, fileParallelism: false },
});
