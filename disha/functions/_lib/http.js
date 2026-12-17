// Small HTTP helpers shared by all Disha functions.

export function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...extra,
    },
  });
}

export function bad(message, status = 400) {
  return json({ ok: false, error: message }, status);
}

export async function readJson(request, maxBytes = 20000) {
  const text = await request.text();
  if (text.length > maxBytes) throw new Error("Request too large");
  try {
    return JSON.parse(text || "{}");
  } catch {
    throw new Error("Invalid JSON");
  }
}

/**
 * Best-effort per-visitor limit using the edge cache (no database writes, free).
 * Not exact across data centres — it is a guard against abuse, not billing.
 */
export async function softLimit(request, bucket, limit, windowSec) {
  try {
    const ip = request.headers.get("cf-connecting-ip") || "anon";
    const slot = Math.floor(Date.now() / 1000 / windowSec);
    const key = new Request(`https://limits.disha.internal/${bucket}/${encodeURIComponent(ip)}/${slot}`);
    const cache = caches.default;
    const hit = await cache.match(key);
    const count = hit ? Number(await hit.text()) || 0 : 0;
    if (count >= limit) return false;
    await cache.put(key, new Response(String(count + 1), { headers: { "cache-control": `max-age=${windowSec}` } }));
    return true;
  } catch {
    return true;
  }
}

/** Loads a JSON data file that is deployed with the site. */
export async function loadAsset(env, request, path) {
  const url = new URL(path, request.url);
  const res = await env.ASSETS.fetch(new Request(url.toString()));
  if (!res.ok) return null;
  return res.json();
}

export function timingSafeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const enc = new TextEncoder();
  const x = enc.encode(a);
  const y = enc.encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] || 0) ^ (y[i] || 0);
  return diff === 0;
}
