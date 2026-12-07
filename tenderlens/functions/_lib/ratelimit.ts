import type { Env } from "./env";
import { HttpError } from "./http";

const memory = new Map<string, { count: number; reset: number }>();

async function hash(s: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].slice(0, 16).map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Fixed-window limiter. The client address is hashed with the current window and a fixed label, so
 * counters cannot be traced back to an address and expire with their window. Uses D1 when bound and
 * an in-isolate map otherwise (adequate for local development, best-effort in production).
 */
export async function rateLimit(env: Env, request: Request, bucket: string, limit: number, windowSeconds: number, subject?: string): Promise<void> {
  const ip = subject ?? request.headers.get("cf-connecting-ip") ?? "local";
  const now = Math.floor(Date.now() / 1000);
  const windowStart = now - (now % windowSeconds);
  const key = await hash(`${bucket}|${ip}|${windowStart}|tenderlens-rl`);
  let count: number;
  if (env.DB) {
    try {
      const row = await env.DB.prepare("INSERT INTO rate_limits (key, window_start, count) VALUES (?1, ?2, 1) ON CONFLICT(key, window_start) DO UPDATE SET count = count + 1 RETURNING count").bind(key, windowStart).first<{ count: number }>();
      count = row?.count ?? 1;
      if (Math.random() < 0.01) await env.DB.prepare("DELETE FROM rate_limits WHERE window_start < ?1").bind(now - 172_800).run();
    } catch {
      count = bump(key, windowStart + windowSeconds);
    }
  } else count = bump(key, windowStart + windowSeconds);
  if (count > limit) throw new HttpError(429, "rate_limited", "Too many requests. Wait a little and try again.");
}

function bump(key: string, reset: number): number {
  const now = Date.now() / 1000;
  for (const [k, v] of memory) if (v.reset < now) memory.delete(k);
  const cur = memory.get(key) ?? { count: 0, reset };
  cur.count++;
  memory.set(key, cur);
  return cur.count;
}
