import { json, bad, timingSafeEqual } from "../../_lib/http.js";

// GET /api/admin/stats   header: Authorization: Bearer <ADMIN_KEY>
// Reads usage from Workers Analytics Engine through Cloudflare's SQL API.
// Needs secrets: ADMIN_KEY, CF_ACCOUNT_ID, CF_API_TOKEN (Account Analytics: Read).

const DATASET = "disha_events";

export async function onRequestGet({ request, env }) {
  const auth = request.headers.get("authorization") || "";
  const key = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!env.ADMIN_KEY || !timingSafeEqual(key, env.ADMIN_KEY)) return bad("Not authorised.", 401);
  if (!env.CF_ACCOUNT_ID || !env.CF_API_TOKEN) {
    return json({ ok: false, error: "Stats are not configured yet: add the CF_ACCOUNT_ID and CF_API_TOKEN secrets (see docs/DEPLOY.md)." }, 503);
  }

  const days = Math.min(90, Math.max(1, Number(new URL(request.url).searchParams.get("days")) || 30));
  const cacheKey = new Request(`https://cache.disha.internal/admin-stats/${days}`);
  const cached = await caches.default.match(cacheKey);
  if (cached) return new Response(cached.body, { headers: { "content-type": "application/json", "cache-control": "no-store", "x-disha-cache": "hit" } });

  const range = `timestamp > NOW() - INTERVAL '${days}' DAY`;
  const queries = {
    totals: `SELECT blob1 AS event, SUM(_sample_interval) AS n FROM ${DATASET} WHERE ${range} GROUP BY event ORDER BY n DESC`,
    today: `SELECT blob1 AS event, SUM(_sample_interval) AS n FROM ${DATASET} WHERE timestamp > NOW() - INTERVAL '1' DAY GROUP BY event`,
    daily: `SELECT toStartOfInterval(timestamp, INTERVAL '1' DAY) AS day, blob1 AS event, SUM(_sample_interval) AS n FROM ${DATASET} WHERE ${range} GROUP BY day, event ORDER BY day`,
    countries: `SELECT blob3 AS country, SUM(_sample_interval) AS n FROM ${DATASET} WHERE ${range} AND blob1 = 'page_view' GROUP BY country ORDER BY n DESC LIMIT 12`,
    sections: `SELECT blob2 AS section, SUM(_sample_interval) AS n FROM ${DATASET} WHERE ${range} AND blob1 = 'page_view' GROUP BY section ORDER BY n DESC`,
    subjects: `SELECT blob4 AS subject, SUM(_sample_interval) AS n FROM ${DATASET} WHERE ${range} AND blob1 IN ('subject_open', 'plan_generate') GROUP BY subject ORDER BY n DESC LIMIT 12`,
  };

  const out = { ok: true, days, generatedAt: new Date().toISOString() };
  try {
    const entries = await Promise.all(Object.entries(queries).map(async ([name, sql]) => [name, await runSql(env, sql)]));
    for (const [name, rows] of entries) out[name] = rows;
  } catch (e) {
    return json({ ok: false, error: `Could not read stats: ${e.message}` }, 502);
  }

  const body = JSON.stringify(out);
  await caches.default.put(cacheKey, new Response(body, { headers: { "content-type": "application/json", "cache-control": "max-age=60" } }));
  return new Response(body, { headers: { "content-type": "application/json", "cache-control": "no-store" } });
}

async function runSql(env, sql) {
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${env.CF_ACCOUNT_ID}/analytics_engine/sql`, {
    method: "POST",
    headers: { authorization: `Bearer ${env.CF_API_TOKEN}` },
    body: `${sql} FORMAT JSON`,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${res.status} ${text.slice(0, 200)}`);
  const data = JSON.parse(text);
  return (data.data || []).map((r) => ({ ...r, n: Number(r.n) || 0 }));
}
