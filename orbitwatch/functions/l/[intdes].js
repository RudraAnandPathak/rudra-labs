import { parseIntdesLaunch } from '../_lib/celestrak.js';
import { sharePage } from '../_lib/share.js';

// GET /l/:yyyy-nnn — shareable launch link (opens the launch in the timeline).
export async function onRequestGet({ params, request }) {
  const origin = new URL(request.url).origin;
  const launch = parseIntdesLaunch(params.intdes);
  if (!launch) return Response.redirect(`${origin}/`, 302);
  return sharePage({
    origin,
    title: `Launch ${launch} — OrbitWatch`,
    description: `Every object from launch ${launch}, tracked live on a 3D globe.`,
    target: `/?launch=${launch}`,
  });
}
