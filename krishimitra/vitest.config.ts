import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname) } },
  test: { include: ["tests/lib/**/*.test.ts", "tests/functions/**/*.test.ts"], environment: "node" },
});
