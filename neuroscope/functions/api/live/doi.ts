import { cached, clientKey, errorResponse, fetchUpstream, json, rateLimit, type Env } from "../../../server/http";
import { ValidationError, parseDoi } from "../../../src/lib/shared/validation";

/** Verify a DOI against Crossref (title, year, venue, publisher, reference count). Used to confirm that a record exists. */
export const onRequestGet: PagesFunction<Env> = async ({ request, waitUntil }) => {
  try {
    if (!rateLimit(`doi:${clientKey(request)}`, 20, 20)) return json({ error: "Too many lookups. Please wait a minute." }, 429, { "retry-after": "60" });
    const doi = parseDoi(new URL(request.url).searchParams.get("doi")); if (!doi) throw new ValidationError("Provide a valid DOI, such as 10.1038/nature14539.");
    return await cached(request, `live-doi:${doi}`, 86400, async () => {
      let r: Response; try { r = await fetchUpstream(`https://api.crossref.org/works/${encodeURIComponent(doi)}`, { name: "Crossref" }); } catch (e) { if ((e as Error).message.includes("HTTP 404")) return json({ found: false, doi, source: "Crossref" }); throw e; }
      const m = ((await r.json()) as { message: Record<string, unknown> }).message as { title?: string[]; issued?: { "date-parts"?: number[][] }; "container-title"?: string[]; publisher?: string; type?: string; "reference-count"?: number; "is-referenced-by-count"?: number; author?: { given?: string; family?: string }[] };
      return json({ found: true, doi, source: "Crossref", retrieved: new Date().toISOString(), title: m.title?.[0] ?? null, year: m.issued?.["date-parts"]?.[0]?.[0] ?? null, venue: m["container-title"]?.[0] ?? null, publisher: m.publisher ?? null, type: m.type ?? null, referenceCount: m["reference-count"] ?? null, citedByCount: m["is-referenced-by-count"] ?? null, authors: (m.author ?? []).slice(0, 6).map(a => `${a.given ?? ""} ${a.family ?? ""}`.trim()) });
    }, waitUntil);
  } catch (e) { return errorResponse(e); }
};
