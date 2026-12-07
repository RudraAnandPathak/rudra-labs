import { api, DataError } from "./data";
import { baseDocs, countryDocs, detectCountries, fallbackAnswer, retrieve, CORE, type Doc } from "./shared/retrieval";
import { cleanQuestion, isOperationalMisuse, SCOPE_REFUSAL } from "./shared/validation";
import type { Indicator } from "./shared/types";

export interface Citation { n: number; title: string; source: string; url?: string; type: Doc["type"] }
export interface AssistantAnswer { mode: "ai" | "retrieval" | "offline"; answer: string; citations: Citation[]; countries: string[]; model?: string; notice?: string; usedReport?: boolean }
export interface ReportContext { title: string; text: string }

/** Kept in sync with server/assistant.ts COUNTRY_INDICATORS (checked by a unit test). */
export const COUNTRY_INDICATORS = [...CORE.filter(i => i !== "projects"), "clean_cooking", "elec_access_rural", "broadband_subs", "low_carbon_share_elec", "air_passengers", "container_teu", "water_stress", "sanitation_safely"];

export async function askAssistant(question: string, report?: ReportContext | null, fetcher: typeof fetch = fetch): Promise<AssistantAnswer> {
  const q = cleanQuestion(question);
  try {
    const r = await fetcher("/api/assistant", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ question: q, ...(report ? { report } : {}) }) });
    const type = r.headers.get("content-type") ?? "";
    if (type.includes("json")) {
      const body = await r.json();
      if (r.ok) return body as AssistantAnswer;
      if (r.status === 400 || r.status === 413 || r.status === 429) throw new DataError(body.error ?? "Request rejected.", r.status);
    }
  } catch (e) {
    if (e instanceof DataError) throw e;
  }
  return localAnswer(q, report);
}

/** Runs the same retrieval in the browser when the API is unreachable (static hosting, outage). */
export async function localAnswer(q: string, report?: ReportContext | null): Promise<AssistantAnswer> {
  if (isOperationalMisuse(q)) return { mode: "offline", answer: SCOPE_REFUSAL, countries: [], citations: [], usedReport: false, notice: "This question is outside AegisGrid's scope." };
  const [facts, catalog, countries] = await Promise.all([api.facts(), api.catalog(), api.countries()]);
  const found = detectCountries(q, countries.countries);
  let cdocs: Doc[] = [];
  if (found.length) {
    const inds = (await Promise.all(COUNTRY_INDICATORS.map(i => api.indicator(i).catch(() => undefined)))).filter((i): i is Indicator => !!i);
    const projects = await api.projects().catch(() => undefined);
    cdocs = found.flatMap(c => countryDocs(c, inds, projects?.projects));
  }
  const rdoc: Doc | null = report ? { id: "report", type: "report", title: `Report: ${report.title}`, text: report.text, source: "AegisGrid Report Studio" } : null;
  const docs = retrieve(q, baseDocs(facts, catalog.sources), cdocs, rdoc);
  return {
    mode: "offline", answer: fallbackAnswer(q, docs), countries: found.map(c => c.name), usedReport: !!rdoc,
    citations: docs.map((d, i) => ({ n: i + 1, title: d.title, source: d.source, url: d.url, type: d.type })),
    notice: "The AegisGrid API was not reachable, so this answer was assembled in your browser directly from the data, without AI.",
  };
}
