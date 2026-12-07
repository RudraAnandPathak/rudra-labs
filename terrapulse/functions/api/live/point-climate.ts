import { cached, clientKey, errorResponse, json, rateLimit, type Env } from "../../../server/http";
import { pointClimate } from "../../../server/live";
import { parseLatLon } from "../../../src/lib/shared/validation";

export const onRequestGet: PagesFunction<Env> = async ({ request, waitUntil }) => {
  try {
    const p = new URL(request.url).searchParams;
    const { lat, lon } = parseLatLon(p.get("lat"), p.get("lon"));
    if (!rateLimit(`pc:${clientKey(request)}`, 30, 30)) return json({ error: "Too many requests – please wait a minute." }, 429);
    return await cached(request, `pc:${lat.toFixed(2)}:${lon.toFixed(2)}`, 24 * 3600, async () => json(await pointClimate(p)), waitUntil);
  } catch (e) { return errorResponse(e); }
};
