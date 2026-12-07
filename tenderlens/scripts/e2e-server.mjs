// Starts what the browser tests need: local D1 + R2, the built site, and a stand-in for the Gemini API (never the real one).
import { spawn, execFileSync } from "node:child_process";
import { mkdtempSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
if (!existsSync("out/index.html")) { console.error("Run `npm run build` first."); process.exit(1); }
const state = mkdtempSync(path.join(tmpdir(), "tl-e2e-"));
execFileSync("npx", ["wrangler", "d1", "migrations", "apply", "tenderlens", "--local", "--persist-to", state], { stdio: "ignore" });
const kids = [
  spawn("node", ["scripts/gemini-stub.mjs"], { env: { ...process.env, STUB_PORT: "8795" }, stdio: "inherit" }),
  spawn("npx", ["wrangler", "pages", "dev", "out", "--port", "8790", "--d1", "DB=REPLACE_WITH_YOUR_D1_DATABASE_ID", "--r2", "BUCKET", "--persist-to", state,
    "--binding", "GEMINI_API_KEY=test-key-not-real-0000", "GEMINI_BASE_URL=http://127.0.0.1:8795/v1beta", "AI_DAILY_LIMIT=500"], { stdio: "inherit", detached: true }),
];
const stop = () => { for (const k of kids) { try { process.kill(-k.pid, "SIGTERM"); } catch { k.kill("SIGTERM"); } } try { execFileSync("pkill", ["-f", "workerd"]); } catch {} process.exit(0); };
process.on("SIGTERM", stop); process.on("SIGINT", stop);
setInterval(() => {}, 1 << 30);
