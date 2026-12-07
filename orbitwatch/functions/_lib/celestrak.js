// OrbitWatch — CelesTrak access layer for Pages Functions.
//
// Rules this module enforces (CelesTrak usage policy):
//  * GP data is checked by CelesTrak only every 2 hours -> we never re-download a
//    group more often than its TTL (>= 2 h).
//  * On a non-200 answer we back off for 15 minutes instead of retrying.
//  * Only the .org domain is used.
//
// Free-plan constraint: Workers/Pages Functions get 10 ms CPU per request, so
// large payloads are NEVER JSON-parsed here. Bodies are stored and served as raw
// bytes (I/O time does not count as CPU time).

export const CELESTRAK = 'https://celestrak.org';
export const UA = 'OrbitWatch/1.0 (Rudra Labs; Cloudflare Pages)';

const HOUR = 3600;

// Allow-listed GP groups (keys are what the browser asks for).
export const GP_GROUPS = {
  active: { ttl: 2 * HOUR, label: 'Active satellites' },
  stations: { ttl: 2 * HOUR, label: 'Space stations' },
  visual: { ttl: 2 * HOUR, label: 'Brightest' },
  'last-30-days': { ttl: 2 * HOUR, label: "Last 30 days' launches" },
  'fengyun-1c-debris': { ttl: 12 * HOUR, label: 'Fengyun-1C debris' },
  'iridium-33-debris': { ttl: 12 * HOUR, label: 'Iridium 33 debris' },
  'cosmos-2251-debris': { ttl: 12 * HOUR, label: 'Cosmos 2251 debris' },
};

// Allow-listed SATCAT groups.
export const SATCAT_GROUPS = {
  active: { ttl: 24 * HOUR, query: 'GROUP=ACTIVE' },
  'last-30-days': { ttl: 2 * HOUR, query: 'GROUP=LAST-30-DAYS' },
};

export const BACKOFF_SECONDS = 15 * 60;
export const LOCK_SECONDS = 90;

// CELESTRAK_BASE exists only so local development can point at a mock server
// (see scripts/mock-celestrak.mjs). Production leaves it unset.
export function baseOf(env) {
  const b = env?.CELESTRAK_BASE;
  return b && /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(b) ? b : CELESTRAK;
}
export function gpUrl(group, env) {
  return `${baseOf(env)}/NORAD/elements/gp.php?GROUP=${encodeURIComponent(group)}&FORMAT=JSON`;
}
export function gpCatnrUrl(catnr, env) {
  return `${baseOf(env)}/NORAD/elements/gp.php?CATNR=${catnr}&FORMAT=JSON`;
}
export function satcatUrl(query, env) {
  return `${baseOf(env)}/satcat/records.php?${query}&FORMAT=JSON`;
}
export function satcatCatnrUrl(catnr, env) {
  return `${baseOf(env)}/satcat/records.php?CATNR=${catnr}&FORMAT=JSON`;
}

export function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...extra },
  });
}

/** First non-whitespace byte must be '[' — CelesTrak answers "No GP data found" as text. */
export function looksLikeJsonArray(buf) {
  const view = new Uint8Array(buf);
  for (let i = 0; i < Math.min(view.length, 64); i++) {
    const c = view[i];
    if (c === 0x20 || c === 0x0a || c === 0x0d || c === 0x09) continue;
    return c === 0x5b; // '['
  }
  return false;
}

async function fetchUpstream(url, fetchImpl) {
  const res = await fetchImpl(url, {
    headers: { 'user-agent': UA, accept: 'application/json' },
    cf: { cacheTtl: 0 },
  });
  if (res.status !== 200) {
    // Always consume/cancel the body so the connection is released.
    try { res.body?.cancel(); } catch { /* ignore */ }
    const err = new Error(`CelesTrak HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  const buf = await res.arrayBuffer();
  if (!looksLikeJsonArray(buf)) {
    const err = new Error('CelesTrak returned no data for this query');
    err.status = 404;
    throw err;
  }
  return buf;
}

/**
 * Stale-while-revalidate cache in KV.
 * Returns a Response with raw JSON bytes and X-OrbitWatch-* headers.
 */
export async function cachedFetch({ env, waitUntil, key, url, ttl, fetchImpl = fetch, now = Date.now() }) {
  const kv = env.ORBIT_KV;
  const headersFor = (state, fetchedAt) => ({
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'public, max-age=300',
    'x-orbitwatch-cache': state,
    'x-orbitwatch-fetched-at': new Date(fetchedAt).toISOString(),
    'access-control-expose-headers': 'x-orbitwatch-cache, x-orbitwatch-fetched-at',
  });

  // No KV bound (e.g. a misconfigured preview): pass straight through, short browser cache.
  if (!kv) {
    const buf = await fetchUpstream(url, fetchImpl);
    return new Response(buf, { headers: headersFor('BYPASS', now) });
  }

  const refresh = async () => {
    if (await kv.get(`backoff:${key}`)) throw Object.assign(new Error('Upstream in back-off'), { status: 503 });
    if (await kv.get(`lock:${key}`)) throw Object.assign(new Error('Refresh already running'), { status: 409 });
    await kv.put(`lock:${key}`, '1', { expirationTtl: LOCK_SECONDS });
    try {
      const buf = await fetchUpstream(url, fetchImpl);
      const fetchedAt = Date.now();
      await kv.put(`data:${key}`, buf, { metadata: { fetchedAt } });
      return { buf, fetchedAt };
    } catch (e) {
      if (e.status !== 404) await kv.put(`backoff:${key}`, String(e.status || 'err'), { expirationTtl: BACKOFF_SECONDS });
      throw e;
    } finally {
      await kv.delete(`lock:${key}`);
    }
  };

  const cached = await kv.getWithMetadata(`data:${key}`, { type: 'arrayBuffer' });
  const fetchedAt = cached?.metadata?.fetchedAt || 0;
  if (cached?.value) {
    const ageSec = (now - fetchedAt) / 1000;
    if (ageSec < ttl) return new Response(cached.value, { headers: headersFor('HIT', fetchedAt) });
    // Stale: serve immediately, refresh in the background.
    const p = refresh().catch(() => {});
    if (waitUntil) waitUntil(p);
    return new Response(cached.value, { headers: headersFor('STALE', fetchedAt) });
  }

  try {
    const fresh = await refresh();
    return new Response(fresh.buf, { headers: headersFor('MISS', fresh.fetchedAt) });
  } catch (e) {
    const status = e.status === 404 ? 404 : 503;
    return json({ error: 'Orbit data is temporarily unavailable. Please try again in a few minutes.', detail: e.message }, status, { 'retry-after': '120' });
  }
}

/** Small, per-object lookups use the edge Cache API (no KV write quota used). */
export async function edgeCachedJson({ url, ttl, fetchImpl = fetch, cache = globalThis.caches?.default, waitUntil }) {
  const cacheKey = new Request(url);
  if (cache) {
    const hit = await cache.match(cacheKey);
    if (hit) return hit.json();
  }
  const buf = await fetchUpstream(url, fetchImpl);
  if (cache) {
    const resp = new Response(buf, { headers: { 'content-type': 'application/json', 'cache-control': `public, max-age=${ttl}` } });
    const p = cache.put(cacheKey, resp);
    if (waitUntil) waitUntil(p); else await p;
  }
  return JSON.parse(new TextDecoder().decode(buf));
}

export function parseCatnr(raw) {
  const s = String(raw || '').trim();
  if (!/^\d{1,9}$/.test(s)) return null;
  const n = Number(s);
  return n > 0 ? n : null;
}

export function parseIntdesLaunch(raw) {
  const s = String(raw || '').trim().toUpperCase();
  return /^\d{4}-\d{3}$/.test(s) ? s : null;
}

export function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
