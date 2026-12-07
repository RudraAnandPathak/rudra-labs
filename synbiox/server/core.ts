// Core server utilities: env typing, upstream fetch, caching, rate limiting, JSON responses.
// Runs inside Cloudflare Pages Functions (Workers runtime). Never import from client code.

export interface Env {
  DB?: D1Database;
  FILES?: R2Bucket;
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  NCBI_API_KEY?: string;
  NCBI_EMAIL?: string;
  NCBI_TOOL?: string;
  OPENFDA_API_KEY?: string;
}

export interface Ctx {
  env: Env;
  request: Request;
  url: URL;
  waitUntil: (p: Promise<unknown>) => void;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public source?: string,
  ) {
    super(message);
  }
}

export class UpstreamError extends ApiError {
  constructor(source: string, status: number, detail?: string) {
    super(
      status === 404 ? 404 : 502,
      status === 404 ? "not_found" : "upstream_error",
      `${source} ${status === 404 ? "returned no record" : "is unavailable or returned an error"}${detail ? `: ${detail}` : ""}`,
      source,
    );
  }
}

const SECURITY_HEADERS: Record<string, string> = {
  "content-type": "application/json; charset=utf-8",
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
};

export function json(data: unknown, init: { status?: number; cacheSeconds?: number } = {}): Response {
  const headers = new Headers(SECURITY_HEADERS);
  if (init.cacheSeconds && init.cacheSeconds > 0) {
    headers.set("cache-control", `public, max-age=${Math.min(init.cacheSeconds, 600)}, s-maxage=${init.cacheSeconds}`);
  } else {
    headers.set("cache-control", "no-store");
  }
  return new Response(JSON.stringify(data), { status: init.status ?? 200, headers });
}

export function errorResponse(err: unknown): Response {
  if (err instanceof ApiError) {
    return json({ error: { code: err.code, message: err.message, source: err.source } }, { status: err.status });
  }
  console.error("Unhandled error", err);
  return json({ error: { code: "internal_error", message: "An unexpected server error occurred." } }, { status: 500 });
}

// ---------- upstream fetch ----------

export interface FetchOpts {
  source: string;
  timeoutMs?: number;
  method?: string;
  headers?: Record<string, string>;
  body?: string;
  allow404?: boolean;
}

export async function upstream(url: string, opts: FetchOpts): Promise<Response | null> {
  // One retry for idempotent requests on timeouts / 5xx / 429 — public scientific APIs have transient hiccups.
  const attempts = (opts.method ?? "GET") === "GET" ? 2 : 1;
  for (let i = 0; i < attempts; i++) {
    try {
      return await upstreamOnce(url, opts);
    } catch (e) {
      const retriable = e instanceof UpstreamError && /timed out|network failure|HTTP (5\d\d|429)/.test(e.message);
      if (!retriable || i === attempts - 1) throw e;
      await new Promise((r) => setTimeout(r, 400 + Math.random() * 400));
    }
  }
  return null;
}

async function upstreamOnce(url: string, opts: FetchOpts): Promise<Response | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 20000);
  try {
    const res = await fetch(url, {
      method: opts.method ?? "GET",
      headers: { "user-agent": "SynBioX/1.0 (Rudra Labs; scientific education platform)", ...(opts.headers ?? {}) },
      body: opts.body,
      signal: controller.signal,
    });
    if (res.status === 404 && opts.allow404) return null;
    if (!res.ok) {
      let detail = "";
      try {
        detail = (await res.text()).slice(0, 200);
      } catch {
        /* ignore */
      }
      throw new UpstreamError(opts.source, res.status, `HTTP ${res.status}${detail ? ` ${detail}` : ""}`);
    }
    return res;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    const aborted = e instanceof Error && e.name === "AbortError";
    throw new UpstreamError(opts.source, 504, aborted ? "request timed out" : "network failure");
  } finally {
    clearTimeout(timer);
  }
}

export async function upstreamJson<T = unknown>(url: string, opts: FetchOpts): Promise<T | null> {
  const res = await upstream(url, opts);
  if (!res) return null;
  try {
    return (await res.json()) as T;
  } catch {
    throw new UpstreamError(opts.source, 502, "invalid JSON");
  }
}

export async function upstreamText(url: string, opts: FetchOpts): Promise<string | null> {
  const res = await upstream(url, opts);
  if (!res) return null;
  return res.text();
}

// ---------- caching (memory + D1) ----------

const memCache = new Map<string, { value: string; expires: number }>();
const MEM_MAX = 400;

function memGet(key: string): string | null {
  const hit = memCache.get(key);
  if (!hit) return null;
  if (hit.expires < Date.now()) {
    memCache.delete(key);
    return null;
  }
  return hit.value;
}

function memSet(key: string, value: string, ttlSec: number) {
  if (memCache.size >= MEM_MAX) {
    const first = memCache.keys().next().value;
    if (first !== undefined) memCache.delete(first);
  }
  memCache.set(key, { value, expires: Date.now() + ttlSec * 1000 });
}

export interface Cached<T> {
  data: T;
  cachedAt: string;
  fromCache: boolean;
}

/**
 * Cache wrapper. Values are wrapped with the time they were fetched so the UI can show
 * honest "retrieved at" timestamps even when serving from cache.
 */
export async function cached<T>(ctx: Ctx, key: string, ttlSec: number, fn: () => Promise<T>, source?: string): Promise<Cached<T>> {
  const fullKey = `v1:${key}`;
  const mem = memGet(fullKey);
  if (mem) {
    const parsed = JSON.parse(mem) as { data: T; cachedAt: string };
    return { ...parsed, fromCache: true };
  }
  const db = ctx.env.DB;
  if (db) {
    try {
      const row = await db
        .prepare("SELECT value FROM api_cache WHERE cache_key = ?1 AND expires_at > ?2")
        .bind(fullKey, Date.now())
        .first<{ value: string }>();
      if (row) {
        memSet(fullKey, row.value, Math.min(ttlSec, 300));
        const parsed = JSON.parse(row.value) as { data: T; cachedAt: string };
        return { ...parsed, fromCache: true };
      }
    } catch (e) {
      console.warn("D1 cache read failed", e);
    }
  }
  const data = await fn();
  const payload = JSON.stringify({ data, cachedAt: new Date().toISOString() });
  memSet(fullKey, payload, ttlSec);
  if (db && payload.length < 900_000) {
    ctx.waitUntil(
      db
        .prepare(
          "INSERT INTO api_cache (cache_key, value, source, created_at, expires_at) VALUES (?1, ?2, ?3, ?4, ?5) " +
            "ON CONFLICT(cache_key) DO UPDATE SET value = excluded.value, created_at = excluded.created_at, expires_at = excluded.expires_at",
        )
        .bind(fullKey, payload, source ?? null, Date.now(), Date.now() + ttlSec * 1000)
        .run()
        .catch((e) => console.warn("D1 cache write failed", e)),
    );
  }
  return { data, cachedAt: new Date().toISOString(), fromCache: false };
}

// ---------- rate limiting ----------

export const RATE_LIMITS = {
  data: { limit: 120, windowSec: 60 },
  ai: { limit: 12, windowSec: 60 },
  upload: { limit: 8, windowSec: 600 },
} as const;
export type RateGroup = keyof typeof RATE_LIMITS;

const memBuckets = new Map<string, { count: number; start: number }>();

async function clientKey(request: Request): Promise<string> {
  const ip = request.headers.get("cf-connecting-ip") ?? request.headers.get("x-forwarded-for") ?? "local";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`synbiox:${ip}`));
  return [...new Uint8Array(digest)].slice(0, 8).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function rateLimit(ctx: Ctx, group: RateGroup): Promise<void> {
  const { limit, windowSec } = RATE_LIMITS[group];
  const now = Date.now();
  const windowStart = Math.floor(now / (windowSec * 1000)) * windowSec * 1000;
  const bucket = `${group}:${await clientKey(ctx.request)}:${windowStart}`;
  let count: number;
  const db = ctx.env.DB;
  if (db && group !== "data") {
    // Durable counter for expensive groups (AI, uploads) so limits hold across isolates.
    try {
      const row = await db
        .prepare(
          "INSERT INTO rate_limits (bucket, count, window_start) VALUES (?1, 1, ?2) " +
            "ON CONFLICT(bucket) DO UPDATE SET count = count + 1 RETURNING count",
        )
        .bind(bucket, windowStart)
        .first<{ count: number }>();
      count = row?.count ?? 1;
      if (Math.random() < 0.02) {
        ctx.waitUntil(db.prepare("DELETE FROM rate_limits WHERE window_start < ?1").bind(now - 3600_000).run().catch(() => undefined));
      }
    } catch {
      count = bumpMem(bucket, windowStart);
    }
  } else {
    count = bumpMem(bucket, windowStart);
  }
  if (count > limit) {
    throw new ApiError(429, "rate_limited", `Too many requests. The limit for this feature is ${limit} per ${windowSec / 60} minute(s). Please wait and try again.`);
  }
}

function bumpMem(bucket: string, start: number): number {
  const cur = memBuckets.get(bucket);
  if (!cur || cur.start !== start) {
    if (memBuckets.size > 5000) memBuckets.clear();
    memBuckets.set(bucket, { count: 1, start });
    return 1;
  }
  cur.count += 1;
  return cur.count;
}

// ---------- small helpers ----------

export function stripTags(s: string | undefined | null): string {
  if (!s) return "";
  return s
    .replace(/<\/?(i|b|em|strong|sup|sub|u|span|a)(\s[^>]*)?>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .replace(/\s+([.,;:)])/g, "$1")
    .trim();
}

export function asArray<T>(v: T | T[] | undefined | null): T[] {
  if (v === undefined || v === null) return [];
  return Array.isArray(v) ? v : [v];
}

export async function sha256Hex(data: ArrayBuffer | string): Promise<string> {
  const buf = typeof data === "string" ? new TextEncoder().encode(data) : data;
  const digest = await crypto.subtle.digest("SHA-256", buf);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
