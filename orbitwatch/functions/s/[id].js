import { edgeCachedJson, satcatCatnrUrl, parseCatnr } from '../_lib/celestrak.js';
import { sharePage } from '../_lib/share.js';

// GET /s/:catnr — shareable satellite link with a rich preview card.
export async function onRequestGet({ params, request, env, waitUntil }) {
  const origin = new URL(request.url).origin;
  const catnr = parseCatnr(params.id);
  if (!catnr) return Response.redirect(`${origin}/`, 302);
  let name = `NORAD ${catnr}`;
  let desc = 'Track this object live on a 3D globe, see its orbit and when it passes over you.';
  try {
    const rec = (await edgeCachedJson({ url: satcatCatnrUrl(catnr, env), ttl: 86400, waitUntil }))?.[0];
    if (rec?.OBJECT_NAME) {
      name = rec.OBJECT_NAME;
      const bits = [rec.OBJECT_ID && `COSPAR ${rec.OBJECT_ID}`, rec.LAUNCH_DATE && `launched ${rec.LAUNCH_DATE}`,
        rec.APOGEE != null && rec.PERIGEE != null && `${rec.PERIGEE}–${rec.APOGEE} km altitude`].filter(Boolean);
      desc = `${bits.join(' · ')}. Live position, orbit and passes over your city on OrbitWatch.`;
    }
  } catch { /* fall back to the generic card */ }
  return sharePage({ origin, title: `${name} — live on OrbitWatch`, description: desc, target: `/?sat=${catnr}` });
}
