import { cached, clientKey, errorResponse, fetchUpstream, json, rateLimit, type Env } from "../../../server/http";
import { parseIntParam, parseLiveQuery } from "../../../src/lib/shared/validation";

interface OAWork { id: string; doi: string | null; display_name: string; publication_year: number | null; publication_date: string | null; cited_by_count: number; type: string | null; primary_location?: { source?: { display_name?: string } | null } | null; authorships?: { author: { display_name: string } }[]; open_access?: { is_oa?: boolean } }

/** Live OpenAlex search, for records that are not in the static index. Metadata only; results are cached at the edge. */
export const onRequestGet: PagesFunction<Env> = async ({ request, env, waitUntil }) => {
  try {
    if (!rateLimit(`live:${clientKey(request)}`, 20, 20)) return json({ error: "Too many live lookups. Please wait a minute." }, 429, { "retry-after": "60" });
    const u = new URL(request.url); const q = parseLiveQuery(u.searchParams.get("q")); const page = parseIntParam(u.searchParams.get("page"), 1, 1, 20); const per = parseIntParam(u.searchParams.get("per"), 10, 1, 25);
    const api = new URL("https://api.openalex.org/works");
    api.searchParams.set("search", q); api.searchParams.set("page", String(page)); api.searchParams.set("per-page", String(per));
    api.searchParams.set("select", "id,doi,display_name,publication_year,publication_date,cited_by_count,type,primary_location,authorships,open_access");
    return await cached(request, `live-search:${q}:${page}:${per}`, 3600, async () => {
      const r = await fetchUpstream(api.toString(), { name: "OpenAlex", init: env.OPENALEX_API_KEY ? { headers: { authorization: `Bearer ${env.OPENALEX_API_KEY}` } } : {} });
      const d = await r.json() as { meta?: { count?: number }; results?: OAWork[] };
      return json({ source: "OpenAlex (live)", retrieved: new Date().toISOString(), total: d.meta?.count ?? 0, page, results: (d.results ?? []).map(w => ({ openalexId: w.id.split("/").pop(), title: w.display_name, year: w.publication_year, date: w.publication_date, doi: w.doi?.replace("https://doi.org/", "") ?? null, citations: w.cited_by_count, type: w.type, venue: w.primary_location?.source?.display_name ?? null, authors: (w.authorships ?? []).slice(0, 6).map(a => a.author.display_name), openAccess: !!w.open_access?.is_oa })) });
    }, waitUntil);
  } catch (e) { return errorResponse(e); }
};
