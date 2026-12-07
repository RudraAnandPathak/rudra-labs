import { SATCAT_GROUPS, cachedFetch, satcatUrl, json } from '../../_lib/celestrak.js';

// GET /api/satcat/:group -> raw CelesTrak SATCAT JSON (owner, launch date/site, type...).
export async function onRequestGet({ params, env, waitUntil }) {
  const group = String(params.group || '').toLowerCase();
  const cfg = SATCAT_GROUPS[group];
  if (!cfg) return json({ error: 'Unknown SATCAT group', allowed: Object.keys(SATCAT_GROUPS) }, 400);
  return cachedFetch({ env, waitUntil, key: `satcat:${group}`, url: satcatUrl(cfg.query, env), ttl: cfg.ttl });
}
