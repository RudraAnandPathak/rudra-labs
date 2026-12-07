import { cached, clientKey, errorResponse, json, rateLimit, type Env } from "../../../server/http";
import { fires, parseBbox } from "../../../server/live";
import { parseDays } from "../../../src/lib/shared/validation";

export const onRequestGet: PagesFunction<Env> = async ({ request, env, waitUntil }) => {
  try {
    const p = new URL(request.url).searchParams;
    const bbox = parseBbox(p.get("bbox"));
    const days = parseDays(p.get("days"), 5);
    if (!env.FIRMS_MAP_KEY) return json(await fires(p, undefined));
    if (!rateLimit(`fi:${clientKey(request)}`, 12, 12)) return json({ error: "Too many requests – please wait a minute." }, 429);
    return await cached(request, `fires:${bbox.map(v => v.toFixed(1)).join(",")}:${days}`, 1800, async () => json(await fires(p, env.FIRMS_MAP_KEY)), waitUntil);
  } catch (e) { return errorResponse(e); }
};
