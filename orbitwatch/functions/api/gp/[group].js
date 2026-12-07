import { GP_GROUPS, cachedFetch, gpUrl, json } from '../../_lib/celestrak.js';

// GET /api/gp/:group  -> raw CelesTrak OMM JSON array for an allow-listed group.
export async function onRequestGet({ params, env, waitUntil }) {
  const group = String(params.group || '').toLowerCase();
  const cfg = GP_GROUPS[group];
  if (!cfg) return json({ error: 'Unknown group', allowed: Object.keys(GP_GROUPS) }, 400);
  return cachedFetch({ env, waitUntil, key: `gp:${group}`, url: gpUrl(group, env), ttl: cfg.ttl });
}
