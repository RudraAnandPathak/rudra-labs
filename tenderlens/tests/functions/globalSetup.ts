import { spawn, execFileSync, type ChildProcess } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

// Starts a real local Cloudflare runtime (wrangler pages dev with local D1 and R2) plus a stand-in for the Gemini REST API.
const API = 8791, STUB = 8795;
const procs: ChildProcess[] = [];

async function waitFor(url: string, ms = 60_000) {
  const end = Date.now() + ms;
  while (Date.now() < end) { try { if ((await fetch(url)).ok) return; } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 400)); }
  throw new Error(`Timed out waiting for ${url}`);
}

export default async function setup() {
  const state = mkdtempSync(path.join(tmpdir(), "tl-state-"));
  execFileSync("npx", ["wrangler", "d1", "migrations", "apply", "tenderlens", "--local", "--persist-to", state], { stdio: "ignore" });
  procs.push(spawn("node", ["scripts/gemini-stub.mjs"], { env: { ...process.env, STUB_PORT: String(STUB) }, stdio: "ignore" }));
  procs.push(spawn("npx", ["wrangler", "pages", "dev", "tests/functions/site", "--port", String(API), "--d1", "DB=REPLACE_WITH_YOUR_D1_DATABASE_ID", "--r2", "BUCKET", "--persist-to", state,
    "--binding", "GEMINI_API_KEY=test-key-not-real-0000", `GEMINI_BASE_URL=http://127.0.0.1:${STUB}/v1beta`, "AI_DAILY_LIMIT=200", "MAX_UPLOAD_BYTES=1048576"], { stdio: "ignore", detached: true }));
  await waitFor(`http://127.0.0.1:${API}/api/health`);
  await waitFor(`http://127.0.0.1:${STUB}/`).catch(() => undefined);
  return async () => {
    for (const p of procs) { try { process.kill(-(p.pid as number), "SIGTERM"); } catch { p.kill("SIGTERM"); } }
    execFileSync("pkill", ["-f", "workerd"], { stdio: "ignore" });
    rmSync(state, { recursive: true, force: true });
  };
}
