import { clientKey, errorResponse, json, readAsset, rateLimit, type Env } from "../../server/http";
import { answer, providersFromEnv } from "../../server/assistant";
import type { Catalog, CountryInfo, Fact, Indicator, Projections } from "../../src/lib/shared/types";
import { ValidationError } from "../../src/lib/shared/validation";

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  try {
    if (!(request.headers.get("content-type") ?? "").includes("application/json")) throw new ValidationError("Send JSON: {\"question\": \"...\"}.");
    const len = Number(request.headers.get("content-length") ?? 0);
    if (len > 4096) throw new ValidationError("Request too large.");
    if (!rateLimit(`ai:${clientKey(request)}`, 10, 6)) return json({ error: "You are asking questions very quickly – please wait a minute." }, 429);
    const body = await request.json().catch(() => { throw new ValidationError("Invalid JSON body."); }) as { question?: unknown };
    const [facts, catalog, countries] = await Promise.all([
      readAsset<Fact[]>(env, request, "/data/facts.json"), readAsset<Catalog>(env, request, "/data/catalog.json"), readAsset<CountryInfo[]>(env, request, "/data/geo/countries-index.json"),
    ]);
    const result = await answer(String(body.question ?? ""), {
      facts, catalog, countries,
      loadIndicator: id => readAsset<Indicator>(env, request, `/data/indicators/${id}.json`),
      projections: () => readAsset<Projections>(env, request, "/data/projections.json"),
    }, providersFromEnv(env));
    return json(result);
  } catch (e) { return errorResponse(e); }
};

export const onRequestGet: PagesFunction<Env> = async () => json({ error: "Use POST with {\"question\": \"...\"}." }, 405, { allow: "POST" });
