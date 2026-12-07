import { defineConfig } from "vitest/config";
import path from "node:path";

// Unit tests (no server needed). API tests use vitest.api.config.ts because they start a local Cloudflare runtime.
export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname) } },
  test: { include: ["tests/lib/**/*.test.ts"], environment: "node" },
});
