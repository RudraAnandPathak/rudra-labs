/** Shared helpers for TerraPulse Pages Functions. */
import { ValidationError } from "../src/lib/shared/validation";

export interface Env {
  ASSETS: Fetcher;
  /** Google Gemini API key (Pages secret). Primary AI provider for the research assistant. */
  GEMINI_API_KEY?: string;
  /** Gemini model id (plain variable), default gemini-3.5-flash-lite. */
  GEMINI_MODEL?: string;
  /** Workers AI binding: fallback AI provider. */
  AI?: Ai;
  AI_MODEL?: string;
  FIRMS_MAP_KEY?: string;
  /** NASA API key (Pages secret) for the asteroid feed. Optional: DEMO_KEY is used when it is missing. */
  NASA_API_KEY?: string;
}

export const SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "DENY",
  "Cross-Origin-Resource-Policy": "same-origin",
};

export function json(body: unknown, status = 200, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...SECURITY_HEADERS, ...extra },
  });
}

export function errorResponse(e: unknown): Response {
  if (e instanceof ValidationError) return json({ error: e.message }, 400);
  if (e instanceof UpstreamError) return json({ error: e.message, upstream: e.upstream }, 502);
  console.error("unhandled", e);
  return json({ error: "Internal error." }, 500);
}

export class UpstreamError extends Error {
  constructor(message: string, public upstream: string) { super(message); this.name = "UpstreamError"; }
}

export type FetchLike = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

/** Fetch an upstream with a timeout and one retry on transient errors. */
export async function fetchUpstream(url: string, { timeoutMs = 15000, retries = 1, fetcher = fetch as FetchLike, name = "upstream", init = {} as RequestInit } = {}): Promise<Response> {
  let last: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const r = await fetcher(url, { ...init, signal: ctrl.signal, headers: { "user-agent": "TerraPulse/1.0 (Rudra Labs)", ...(init.headers ?? {}) } });
      if (r.status === 429 || r.status >= 500) { last = new UpstreamError(`${name} returned HTTP ${r.status}.`, name); continue; }
      if (!r.ok) throw new UpstreamError(`${name} returned HTTP ${r.status}.`, name);
      return r;
    } catch (e) {
      last = (e as Error).name === "AbortError" ? new UpstreamError(`${name} did not respond within ${timeoutMs / 1000} s.`, name) : e;
      if (e instanceof UpstreamError && !String(e.message).match(/HTTP (429|5\d\d)/)) throw e;
    } finally { clearTimeout(t); }
  }
  throw last instanceof UpstreamError ? last : new UpstreamError(`${name} is unreachable.`, name);
}

/** Edge cache wrapper using the Cache API (no-op when caches are unavailable, e.g. in tests). */
export async function cached(request: Request, key: string, ttlSeconds: number, produce: () => Promise<Response>, waitUntil?: (p: Promise<unknown>) => void): Promise<Response> {
  const c = (globalThis as unknown as { caches?: { default?: Cache } }).caches?.default;
  const cacheKey = new Request(new URL(`/__cache/${encodeURIComponent(key)}`, request.url).toString());
  if (c) {
    const hit = await c.match(cacheKey);
    if (hit) { const h = new Response(hit.body, hit); h.headers.set("x-terrapulse-cache", "HIT"); return h; }
  }
  const res = await produce();
  if (c && res.status === 200) {
    const copy = new Response(res.clone().body, res);
    copy.headers.set("cache-control", `public, max-age=${ttlSeconds}`);
    const p = c.put(cacheKey, copy);
    if (waitUntil) waitUntil(p); else await p;
  }
  const out = new Response(res.body, res);
  out.headers.set("cache-control", `public, max-age=${Math.min(ttlSeconds, 600)}`);
  out.headers.set("x-terrapulse-cache", "MISS");
  return out;
}

/** Best-effort per-isolate rate limiter. For production abuse protection add a Cloudflare WAF rate-limiting rule (documented in DEPLOYMENT.md). */
const buckets = new Map<string, { tokens: number; at: number }>();
export function rateLimit(key: string, capacity: number, refillPerMinute: number, now = Date.now()): boolean {
  const b = buckets.get(key) ?? { tokens: capacity, at: now };
  b.tokens = Math.min(capacity, b.tokens + ((now - b.at) / 60000) * refillPerMinute);
  b.at = now;
  if (b.tokens < 1) { buckets.set(key, b); return false; }
  b.tokens -= 1;
  buckets.set(key, b);
  if (buckets.size > 5000) buckets.clear();
  return true;
}

export function clientKey(req: Request): string {
  return req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for") ?? "anon";
}

export async function readAsset<T>(env: Env, request: Request, path: string): Promise<T> {
  const r = await env.ASSETS.fetch(new URL(path, request.url).toString());
  if (!r.ok) throw new UpstreamError(`Static data ${path} not found.`, "assets");
  return r.json() as Promise<T>;
}
