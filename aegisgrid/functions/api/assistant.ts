import { clientKey, errorResponse, json, readAsset, rateLimit, type Env } from "../../server/http";
import { answer, DEFAULT_MODEL, type AiRunner } from "../../server/assistant";
import type { Catalog, CountryIndex, Fact, Indicator, ProjectsFile } from "../../src/lib/shared/types";
import { ValidationError, parseReportContext } from "../../src/lib/shared/validation";

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  try {
    if (!(request.headers.get("content-type") ?? "").includes("application/json")) throw new ValidationError("Send JSON: {\"question\": \"...\"}.");
    const raw = await request.text();
    if (raw.length > 8192) return json({ error: "Request too large." }, 413);
    if (!rateLimit(`ai:${clientKey(request)}`, 10, 6)) return json({ error: "You are asking questions very quickly – please wait a minute." }, 429, { "retry-after": "60" });
    let body: { question?: unknown; report?: unknown };
    try { body = JSON.parse(raw); } catch { throw new ValidationError("Invalid JSON body."); }
    const report = parseReportContext(body.report);
    const [facts, catalog, countries] = await Promise.all([
      readAsset<Fact[]>(env, request, "/data/facts.json"), readAsset<Catalog>(env, request, "/data/catalog.json"), readAsset<CountryIndex>(env, request, "/data/countries.json"),
    ]);
    const result = await answer(String(body.question ?? ""), {
      facts, catalog, countries,
      loadIndicator: id => readAsset<Indicator>(env, request, `/data/indicators/${id}.json`),
      projects: () => readAsset<ProjectsFile>(env, request, "/data/projects.json"),
    }, env.AI as unknown as AiRunner | undefined, env.AI_MODEL || DEFAULT_MODEL, report);
    return json(result);
  } catch (e) { return errorResponse(e); }
};

export const onRequestGet: PagesFunction<Env> = async () => json({ error: "Use POST with {\"question\": \"...\"}." }, 405, { allow: "POST" });
