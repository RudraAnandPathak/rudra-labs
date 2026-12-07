import type { Env } from "./env";
import { HttpError } from "./http";

export interface Ctx { ws: string; db: D1Database; bucket: R2Bucket }

const KEY = /^[A-Za-z0-9_-]{32,128}$/;
async function sha256Hex(s: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * There are no accounts. The browser keeps a random 256-bit key and sends it in `x-workspace-key`. The server stores only its SHA-256,
 * so the stored id cannot be turned back into the key. Anyone who holds the key can open the workspace, so it is never put in a URL.
 */
export async function workspace(request: Request, env: Env, opts: { needBucket?: boolean } = {}): Promise<Ctx> {
  if (!env.DB) throw new HttpError(503, "database_not_configured", "The database is not set up on this server yet.");
  if (opts.needBucket !== false && !env.BUCKET) throw new HttpError(503, "storage_not_configured", "File storage is not set up on this server yet.");
  const key = request.headers.get("x-workspace-key") ?? "";
  if (!KEY.test(key)) throw new HttpError(401, "workspace_key_missing", "A workspace key is required. Reload the page to create one.");
  const ws = await sha256Hex(`tenderlens-workspace:${key}`);
  const now = new Date().toISOString();
  await env.DB.prepare("INSERT INTO workspaces (id, created_at, last_seen_at) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET last_seen_at = excluded.last_seen_at WHERE last_seen_at < ?").bind(ws, now, now, new Date(Date.now() - 3_600_000).toISOString()).run();
  return { ws, db: env.DB, bucket: env.BUCKET as R2Bucket };
}
