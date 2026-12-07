import type { Env } from "../../_lib/env";
import { handle, json, methodNotAllowed, readBody } from "../../_lib/http";
import { rateLimit } from "../../_lib/ratelimit";
import { SearchBody } from "../../../lib/schemas";
import { searchServices, suggestions } from "../../../lib/engine/search";
import { summarizeService } from "../../../lib/engine/present";

export const onRequestPost: PagesFunction<Env> = handle(async ({ request, env }) => {
  await rateLimit(env, request, "search", 240, 600);
  const body = await readBody(request, SearchBody, 8 * 1024);
  const r = searchServices(body.query, { limit: body.limit, category: body.category, state: body.state });
  return json({
    ok: true, query: r.query, intent: r.intent,
    results: r.hits.map((h) => ({ ...summarizeService(h.service), score: Math.round(h.score * 10) / 10, confidence: h.confidence, matched: h.matched })),
    schemes: r.schemes.map((s) => ({ id: s.id, name: s.name, level: s.level, category: s.category, officialUrl: s.officialUrl, serviceId: s.serviceId ?? null })),
    // When nothing matches, say so and offer the nearest services and the national portals rather than guessing.
    suggestions: r.hits.length ? [] : suggestions(body.query).map(summarizeService),
    fallback: r.hits.length ? null : { message: { en: "No verified service matches this search yet. Try other words, browse by category, or check the official national portals.", hi: "इस खोज से कोई सत्यापित सेवा नहीं मिली। दूसरे शब्द आज़माएँ, श्रेणी से खोजें, या आधिकारिक राष्ट्रीय पोर्टल देखें।" }, portals: [{ name: "National Portal of India", url: "https://www.india.gov.in/" }, { name: "UMANG", url: "https://web.umang.gov.in/" }] },
  });
});
export const onRequest: PagesFunction<Env> = async () => methodNotAllowed("POST");
