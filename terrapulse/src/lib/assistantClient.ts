import { api, DataError } from "./data";
import { baseDocs, countryFactSheet, detectCountries, fallbackAnswer, retrieve, type Doc } from "./shared/retrieval";
import { cleanQuestion } from "./shared/validation";
import type { Indicator } from "./shared/types";

export interface Citation { n: number; title: string; source: string; url?: string; type: Doc["type"] }
export interface AssistantAnswer { mode: "ai" | "retrieval" | "offline"; answer: string; citations: Citation[]; countries: string[]; model?: string; provider?: string; notice?: string }

export const COUNTRY_INDICATORS = ["temperature_anomaly", "precipitation", "forest_share", "tree_cover_loss", "tree_cover_loss_fire", "burnt_area", "pm25", "water_stress", "freshwater_per_capita", "co2_per_capita", "methane_emissions"];

export async function askAssistant(question: string): Promise<AssistantAnswer> {
  const q = cleanQuestion(question);
  try {
    const r = await fetch("/api/assistant", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ question: q }) });
    const type = r.headers.get("content-type") ?? "";
    if (type.includes("json")) {
      const body = await r.json();
      if (r.ok) return body as AssistantAnswer;
      if (r.status === 400 || r.status === 429) throw new DataError(body.error ?? "Request rejected.", r.status);
    }
  } catch (e) {
    if (e instanceof DataError) throw e;
  }
  return localAnswer(q);
}

/** Runs the same retrieval in the browser when the API is not reachable (e.g. static preview). */
export async function localAnswer(q: string): Promise<AssistantAnswer> {
  const [facts, catalog, countries] = await Promise.all([api.facts(), api.catalog(), api.countries()]);
  const found = detectCountries(q, countries);
  let cdocs: Doc[] = [];
  if (found.length) {
    const [inds, proj] = await Promise.all([Promise.all(COUNTRY_INDICATORS.map(i => api.indicator(i).catch(() => undefined))), api.projections().catch(() => undefined)]);
    const rec: Record<string, Indicator | undefined> = Object.fromEntries(COUNTRY_INDICATORS.map((k, i) => [k, inds[i]]));
    cdocs = found.flatMap(c => countryFactSheet(c, rec, catalog.sources, proj));
  }
  const docs = retrieve(q, baseDocs(facts, catalog.sources), cdocs);
  return {
    mode: "offline", answer: fallbackAnswer(q, docs), countries: found.map(c => c.name),
    citations: docs.map((d, i) => ({ n: i + 1, title: d.title, source: d.source, url: d.url, type: d.type })),
    notice: "The TerraPulse API was not reachable, so this answer was assembled in your browser directly from the data, without AI.",
  };
}
