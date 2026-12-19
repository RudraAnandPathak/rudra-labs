import { explainApod, explainSeries } from "../../server/explain";
import { cached, clientKey, json, rateLimit, readAsset, type Env } from "../../server/http";
import { apodToday } from "../../server/space";
import { seriesFacts, type Lang } from "../../src/lib/shared/student";
import type { Catalog, Series } from "../../src/lib/shared/types";

/** POST /api/explain – Student Mode "Explained simply" text for a chart ({kind:"series", id, lang}) or today's APOD ({kind:"apod", lang}).
 *  Uses GEMINI_API_KEY when set; answers are cached at the edge, so each chart and language costs one AI call per data update. */
export const onRequestPost: PagesFunction<Env> = async ({ request, env, waitUntil }) => {
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== new URL(request.url).host) return json({ error: "Forbidden." }, 403);
  if (!(request.headers.get("content-type") ?? "").includes("application/json")) return json({ error: "Send JSON." }, 400);
  if (Number(request.headers.get("content-length") ?? 0) > 2000) return json({ error: "Request too large." }, 413);
  const body = await request.json().catch(() => null) as { kind?: unknown; id?: unknown; lang?: unknown } | null;
  const lang: Lang = body?.lang === "hi" ? "hi" : "en";
  const key = env.GEMINI_API_KEY?.trim();
  const ai = key ? { apiKey: key, model: env.GEMINI_MODEL?.trim() || undefined } : null;
  if (!rateLimit(`explain:${clientKey(request)}`, 30, 15)) return json({ error: "Too many requests. Please wait a minute." }, 429);

  try {
    if (body?.kind === "series") {
      const id = typeof body.id === "string" ? body.id : "";
      if (!/^[a-z0-9_]{2,40}$/.test(id)) return json({ error: "Unknown chart." }, 400);
      const series = await readAsset<Series>(env, request, `/data/series/${id}.json`).catch(() => null);
      if (!series?.points?.length) return json({ error: "Unknown chart." }, 404);
      const catalog = await readAsset<Catalog>(env, request, "/data/catalog.json").catch(() => null);
      const provider = catalog?.sources.find(s => s.id === series.source)?.provider ?? "";
      const facts = seriesFacts(series, provider);
      const cacheKey = `explain-v1-${id}-${lang}-${String(facts.latest.t)}-${ai ? "ai" : "t"}`;
      return await cached(request, cacheKey, 7 * 86400, async () => keep(await explainSeries(facts, lang, ai), !!ai), waitUntil);
    }
    if (body?.kind === "apod") {
      const apod = await apodToday();
      return await cached(request, `explain-apod-v1-${apod.date}-${lang}-${ai ? "ai" : "t"}`, 86400, async () => keep(await explainApod(apod, lang, ai), !!ai), waitUntil);
    }
    return json({ error: "Unknown request." }, 400);
  } catch (e) {
    console.warn("explain failure", (e as Error).message);
    return json({ error: "The explanation could not be prepared right now." }, 502);
  }
};

/** AI answers are cached (status 200). A template answer given because the AI failed is sent with 203 so it is not cached and the next visitor gets a fresh AI try. */
function keep(result: { source: string }, aiConfigured: boolean): Response {
  return json(result, aiConfigured && result.source !== "ai" ? 203 : 200);
}

export const onRequest: PagesFunction<Env> = async () => json({ error: "Use POST." }, 405, { allow: "POST" });
