import { cached, clientKey, errorResponse, fetchUpstream, json, rateLimit, type Env } from "../../../server/http";
import { normaliseProjects } from "../../../server/live";
import { parseSearchTerm } from "../../../src/lib/shared/validation";

/** GET /api/live/projects?q=hydropower+Nepal – proxies the World Bank project search, cached 6 h. */
export const onRequestGet: PagesFunction<Env> = async ({ request, waitUntil }) => {
  try {
    if (!rateLimit(`wbp:${clientKey(request)}`, 20, 20)) return json({ error: "Too many requests – please wait a minute." }, 429, { "retry-after": "60" });
    const q = parseSearchTerm(new URL(request.url).searchParams.get("q"));
    return await cached(request, `wbp:${q.toLowerCase()}`, 21600, async () => {
      const r = await fetchUpstream(`https://search.worldbank.org/api/v2/projects?format=json&rows=25&qterm=${encodeURIComponent(q)}`, { name: "World Bank project search" });
      return json(normaliseProjects(q, await r.json()));
    }, waitUntil);
  } catch (e) { return errorResponse(e); }
};
