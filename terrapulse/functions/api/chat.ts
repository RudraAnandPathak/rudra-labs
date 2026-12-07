import { chat, parseMessages } from "../../server/chat";
import { ProviderError } from "../../server/gemini";
import { clientKey, json, readAsset, rateLimit, type Env } from "../../server/http";
import type { Catalog, CountryInfo, Fact, Indicator, Projections } from "../../src/lib/shared/types";

/** POST /api/chat – general assistant. Secret: GEMINI_API_KEY. Upstream error text is never returned to the browser. */
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== new URL(request.url).host) return json({ error: "Forbidden." }, 403);
  const key = env.GEMINI_API_KEY?.trim();
  if (!key) return json({ error: "The assistant is not configured yet." }, 503);
  if (!(request.headers.get("content-type") ?? "").includes("application/json")) return json({ error: "Send JSON." }, 400);
  if (Number(request.headers.get("content-length") ?? 0) > 30000) return json({ error: "Request too large." }, 413);
  if (!rateLimit(`chat:${clientKey(request)}`, 12, 4)) return json({ error: "You are sending messages very quickly. Please wait a minute." }, 429);

  const body = await request.json().catch(() => null);
  const parsed = parseMessages(body);
  if (!parsed.ok) return json({ error: parsed.error }, 400);

  try {
    const data = await Promise.all([
      readAsset<Fact[]>(env, request, "/data/facts.json"), readAsset<Catalog>(env, request, "/data/catalog.json"), readAsset<CountryInfo[]>(env, request, "/data/geo/countries-index.json"),
    ]).then(([facts, catalog, countries]) => ({
      facts, catalog, countries,
      loadIndicator: (id: string) => readAsset<Indicator>(env, request, `/data/indicators/${id}.json`),
      projections: () => readAsset<Projections>(env, request, "/data/projections.json"),
    })).catch(() => null);
    const out = await chat(parsed.messages, data, { apiKey: key, model: env.GEMINI_MODEL?.trim() || undefined });
    return json({ reply: out.reply, sources: out.sources });
  } catch (e) {
    const msg = e instanceof ProviderError ? e.message : "";
    console.warn("chat failure", msg);
    if (/429/.test(msg)) return json({ error: "The assistant is busy right now (free-tier limit). Please try again in a minute." }, 429);
    if (/did not respond/.test(msg)) return json({ error: "The assistant timed out. Please try again." }, 504);
    return json({ error: "The assistant could not answer right now. Please try again." }, 502);
  }
};

export const onRequest: PagesFunction<Env> = async () => json({ error: "Use POST with {\"messages\": [...]}." }, 405, { allow: "POST" });
