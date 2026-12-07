import { edgeCachedJson, gpCatnrUrl, satcatCatnrUrl, parseCatnr, json } from '../../_lib/celestrak.js';

// GET /api/object/:catnr -> { gp, satcat } for one object (used by share links for
// objects outside the default layers). Small payloads, cached at the edge for 2 h.
export async function onRequestGet({ params, env, waitUntil }) {
  const catnr = parseCatnr(params.id);
  if (!catnr) return json({ error: 'Invalid NORAD catalog number' }, 400);
  const [gp, satcat] = await Promise.allSettled([
    edgeCachedJson({ url: gpCatnrUrl(catnr, env), ttl: 7200, waitUntil }),
    edgeCachedJson({ url: satcatCatnrUrl(catnr, env), ttl: 7200, waitUntil }),
  ]);
  const g = gp.status === 'fulfilled' ? gp.value?.[0] ?? null : null;
  const s = satcat.status === 'fulfilled' ? satcat.value?.[0] ?? null : null;
  if (!g && !s) return json({ error: 'Object not found' }, 404);
  return json({ gp: g, satcat: s }, 200, { 'cache-control': 'public, max-age=600' });
}
