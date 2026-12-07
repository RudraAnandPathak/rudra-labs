const memory = new Map<string, { start: number; hits: number }>();
export interface RateResult { allowed: boolean; remaining: number; retryAfterSec: number }
async function sha(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("");
}
/** Fixed-window limiter stored in D1 so it holds across isolates. The client address is hashed and never stored in clear text. */
export async function rateLimit(db: D1Database | undefined, request: Request, limit = 12, windowSec = 60, now = Date.now()): Promise<RateResult> {
  const ip = request.headers.get("cf-connecting-ip") ?? request.headers.get("x-forwarded-for") ?? "local";
  const key = await sha(`counselor:${ip}`);
  const windowStart = Math.floor(now / 1000 / windowSec) * windowSec;
  const retryAfterSec = Math.max(1, windowStart + windowSec - Math.floor(now / 1000));
  try {
    if (!db) throw new Error("no db");
    await db.prepare("DELETE FROM rate_limits WHERE window_start < ?").bind(windowStart - windowSec * 5).run();
    await db.prepare("INSERT INTO rate_limits (key, window_start, hits) VALUES (?, ?, 1) ON CONFLICT(key, window_start) DO UPDATE SET hits = hits + 1").bind(key, windowStart).run();
    const row = await db.prepare("SELECT hits FROM rate_limits WHERE key = ? AND window_start = ?").bind(key, windowStart).first<{ hits: number }>();
    const hits = row?.hits ?? 1;
    return { allowed: hits <= limit, remaining: Math.max(0, limit - hits), retryAfterSec };
  } catch {
    // The database limiter failed: fall back to a per-isolate counter rather than leaving the endpoint open.
    const m = memory.get(key); const rec = m && m.start === windowStart ? m : { start: windowStart, hits: 0 };
    rec.hits += 1; memory.set(key, rec);
    if (memory.size > 500) memory.clear();
    return { allowed: rec.hits <= limit, remaining: Math.max(0, limit - rec.hits), retryAfterSec };
  }
}
