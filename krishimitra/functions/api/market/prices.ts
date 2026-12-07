import { z } from "zod";
import type { Env } from "../../_lib/env";
import { handle, HttpError, json, methodNotAllowed } from "../../_lib/http";
import { rateLimit } from "../../_lib/ratelimit";
import { fetchJson } from "../../_lib/fetchjson";
import { normalizeApiRecords, MARKET_NOTE, MarketParseError, type MandiPrice } from "../../../lib/market";

const Q = z.object({ commodity: z.string().max(60).optional(), state: z.string().max(60).optional(), district: z.string().max(60).optional(), market: z.string().max(60).optional(), limit: z.coerce.number().int().min(1).max(500).default(200) });
const TTL = 30 * 60;

async function sha(s: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].slice(0, 12).map((x) => x.toString(16).padStart(2, "0")).join("");
}

export const onRequestGet: PagesFunction<Env> = handle(async ({ request, env }) => {
  await rateLimit(env, request, "market", 90, 600);
  const q = Q.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!q.success) throw new HttpError(422, "invalid_request", `${q.error.issues[0].path.join(".")}: ${q.error.issues[0].message}`);

  // Honest default: no endpoint configured means no data, never made-up data.
  if (!env.MANDI_API_URL || !env.MANDI_API_KEY) {
    return json({ ok: true, configured: false, prices: [], message: "Live mandi prices are not connected on this server. The administrator must set MANDI_API_URL and MANDI_API_KEY (see docs). You can still import a price file (CSV) in the app.", note: MARKET_NOTE });
  }
  let target: URL;
  try { target = new URL(env.MANDI_API_URL); } catch { throw new HttpError(500, "market_misconfigured", "MANDI_API_URL is not a valid URL."); }
  if (target.protocol !== "https:" || !/(^|\.)data\.gov\.in$/.test(target.hostname)) throw new HttpError(500, "market_misconfigured", "MANDI_API_URL must be an https data.gov.in address.");
  const p = q.data;
  target.searchParams.set("api-key", env.MANDI_API_KEY);
  target.searchParams.set("format", "json");
  target.searchParams.set("limit", String(p.limit));
  if (p.commodity) target.searchParams.set("filters[commodity]", p.commodity);
  if (p.state) target.searchParams.set("filters[state]", p.state);
  if (p.district) target.searchParams.set("filters[district]", p.district);
  if (p.market) target.searchParams.set("filters[market]", p.market);

  const key = await sha(JSON.stringify([p.commodity, p.state, p.district, p.market, p.limit]));
  const now = Math.floor(Date.now() / 1000);
  const respond = (prices: MandiPrice[], fetchedAt: string, stale: boolean, rejected: number) => json({ ok: true, configured: true, prices, fetchedAt, stale, rejected, source: "AGMARKNET via data.gov.in (Government of India)", sourceUrl: "https://data.gov.in", note: MARKET_NOTE });
  if (env.DB) {
    try {
      const hit = await env.DB.prepare("SELECT fetched_at, payload FROM market_cache WHERE cache_key = ?1").bind(key).first<{ fetched_at: number; payload: string }>();
      if (hit && now - hit.fetched_at < TTL) { const c = JSON.parse(hit.payload) as { prices: MandiPrice[]; rejected: number }; return respond(c.prices, new Date(hit.fetched_at * 1000).toISOString(), false, c.rejected); }
    } catch { /* cache is optional */ }
  }
  try {
    const raw = await fetchJson(target.toString(), { errorCode: "market_unavailable", errorMessage: "The mandi price service is not available right now", timeoutMs: 12_000 });
    let parsed;
    try { parsed = normalizeApiRecords(raw); } catch (e) { if (e instanceof MarketParseError) throw new HttpError(502, "market_unavailable", e.message); throw e; }
    if (env.DB) { try { await env.DB.prepare("INSERT INTO market_cache (cache_key, fetched_at, payload) VALUES (?1, ?2, ?3) ON CONFLICT(cache_key) DO UPDATE SET fetched_at = ?2, payload = ?3").bind(key, now, JSON.stringify(parsed)).run(); } catch { /* ignore */ } }
    return respond(parsed.prices, new Date(now * 1000).toISOString(), false, parsed.rejected);
  } catch (e) {
    // Upstream failed: serve the last cached copy if there is one, clearly marked as old.
    if (env.DB) {
      try {
        const hit = await env.DB.prepare("SELECT fetched_at, payload FROM market_cache WHERE cache_key = ?1").bind(key).first<{ fetched_at: number; payload: string }>();
        if (hit) { const c = JSON.parse(hit.payload) as { prices: MandiPrice[]; rejected: number }; return respond(c.prices, new Date(hit.fetched_at * 1000).toISOString(), true, c.rejected); }
      } catch { /* fall through */ }
    }
    throw e;
  }
});
export const onRequest: PagesFunction<Env> = async () => methodNotAllowed("GET");
