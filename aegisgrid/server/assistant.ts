/** Research Assistant: retrieval first, optional Workers AI phrasing, non-AI fallback. */
import { CORE, baseDocs, countryDocs, detectCountries, fallbackAnswer, retrieve, type Doc } from "../src/lib/shared/retrieval";
import { cleanQuestion, isOperationalMisuse, SCOPE_REFUSAL } from "../src/lib/shared/validation";
import type { Catalog, CountryIndex, Fact, Indicator, ProjectsFile } from "../src/lib/shared/types";

export const DEFAULT_MODEL = "@cf/google/gemma-4-26b-a4b-it";
/** Indicators loaded for detected countries (CORE minus the projects pseudo-entry, plus a few more). */
export const COUNTRY_INDICATORS = [...CORE.filter(i => i !== "projects"), "clean_cooking", "elec_access_rural", "broadband_subs", "low_carbon_share_elec", "air_passengers", "container_teu", "water_stress", "sanitation_safely"];

export const SYSTEM_PROMPT = `You are the AegisGrid infrastructure research assistant.
Rules you must follow:
1. Use ONLY the numbered evidence provided. Never invent numbers, dates, projects, places or sources. If the evidence does not answer the question, say so plainly and suggest which AegisGrid module to use.
2. Structure the answer with these headings, each on its own line, omitting a heading if it has no content:
Retrieved data:
Background:
Interpretation:
3. Under "Retrieved data" restate only facts from evidence of type DATA or REPORT, with their year and unit, citing them like [1].
4. Under "Background" use only evidence of type EXPLANATION or DATASET DESCRIPTION, cited like [2].
5. Under "Interpretation" give a brief, cautious synthesis that is clearly your reading of the evidence. Do not claim causation from correlation. Mention at least one data limitation (missing years, coverage, definitions).
6. Never describe security weaknesses, vulnerabilities or ways to disrupt infrastructure; decline such requests briefly.
7. Be concise: under 230 words. Use plain sentences or short bullet points starting with "- ".`;

export interface AssistantData {
  facts: Fact[]; catalog: Catalog; countries: CountryIndex;
  loadIndicator: (id: string) => Promise<Indicator | undefined>; projects: () => Promise<ProjectsFile | undefined>;
}

export async function gatherEvidence(question: string, data: AssistantData, report?: { title: string; text: string } | null) {
  const found = detectCountries(question, data.countries.countries);
  let cdocs: Doc[] = [];
  if (found.length) {
    const inds = (await Promise.all(COUNTRY_INDICATORS.map(i => data.loadIndicator(i).catch(() => undefined)))).filter((i): i is Indicator => !!i);
    const projects = await data.projects().catch(() => undefined);
    cdocs = found.flatMap(c => countryDocs(c, inds, projects?.projects));
  }
  const rdoc: Doc | null = report ? { id: "report", type: "report", title: `Report: ${report.title}`, text: report.text, source: "AegisGrid Report Studio (user-generated from AegisGrid data)" } : null;
  const docs = retrieve(question, baseDocs(data.facts, data.catalog.sources), cdocs, rdoc);
  return { found, docs };
}

const TYPE_LABEL: Record<Doc["type"], string> = { data: "DATA", explanation: "EXPLANATION", source: "DATASET DESCRIPTION", report: "REPORT" };
export function buildPrompt(question: string, docs: Doc[]): string {
  const ev = docs.map((d, i) => `[${i + 1}] (${TYPE_LABEL[d.type]}) ${d.title}: ${d.text.replace(/ \[keywords:.*\]$/, "")} (Source: ${d.source})`).join("\n");
  return `Evidence:\n${ev}\n\nQuestion: ${question}`;
}

/** Extract answer text from any Workers AI text-generation response shape. */
export function extractText(out: unknown): string {
  if (typeof out === "string") return out;
  const o = (out ?? {}) as Record<string, unknown>;
  if (typeof o.response === "string") return o.response;
  const choices = o.choices as { message?: { content?: unknown } }[] | undefined;
  const c = choices?.[0]?.message?.content;
  if (typeof c === "string") return c;
  if (Array.isArray(c)) return c.map(b => (b as { text?: string }).text ?? "").join("");
  if (typeof o.output_text === "string") return o.output_text;
  if (Array.isArray(o.content)) return (o.content as { type?: string; text?: string }[]).filter(b => b.type === "text").map(b => b.text ?? "").join("");
  if (o.result) return extractText(o.result);
  return "";
}

export function stripThinking(t: string): string {
  return t.replace(/<think>[\s\S]*?<\/think>/gi, "").replace(/<thought>[\s\S]*?<\/thought>/gi, "").trim();
}

/** Reject output that cites evidence numbers that do not exist. */
export function validateAnswer(text: string, nDocs: number): string | null {
  const t = text.trim();
  if (t.length < 20) return null;
  const cites = [...t.matchAll(/\[(\d+)\]/g)].map(m => Number(m[1]));
  if (cites.some(n => n < 1 || n > nDocs)) return null;
  return t;
}

export interface AiRunner { run: (model: string, input: { messages: { role: string; content: string }[]; max_tokens: number; temperature: number }) => Promise<unknown> }

export interface AssistantResponse {
  mode: "ai" | "retrieval"; answer: string; countries: string[]; model?: string; notice?: string; usedReport: boolean;
  citations: { n: number; title: string; source: string; url?: string; type: Doc["type"] }[];
}

export async function answer(rawQuestion: string, data: AssistantData, ai: AiRunner | undefined, model = DEFAULT_MODEL, report?: { title: string; text: string } | null, timeoutMs = 25000): Promise<AssistantResponse> {
  const question = cleanQuestion(rawQuestion);
  if (isOperationalMisuse(question)) return { mode: "retrieval", answer: SCOPE_REFUSAL, countries: [], citations: [], usedReport: false, notice: "This question is outside AegisGrid's scope; no AI model was called." };
  const { found, docs } = await gatherEvidence(question, data, report);
  const citations = docs.map((d, i) => ({ n: i + 1, title: d.title, source: d.source, url: d.url, type: d.type }));
  const base = { countries: found.map(c => c.name), citations, usedReport: docs.some(d => d.type === "report") };
  if (!docs.length) return { mode: "retrieval", answer: fallbackAnswer(question, docs), ...base };
  if (!ai) return { mode: "retrieval", answer: fallbackAnswer(question, docs), notice: "The AI model is not configured for this deployment; showing retrieved evidence.", ...base };
  try {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const out = await Promise.race([
      ai.run(model, { messages: [{ role: "system", content: SYSTEM_PROMPT }, { role: "user", content: buildPrompt(question, docs) }], max_tokens: 650, temperature: 0.2 }),
      new Promise((_, rej) => { timer = setTimeout(() => rej(new Error("AI timeout")), timeoutMs); }),
    ]).finally(() => clearTimeout(timer));
    const raw = stripThinking(extractText(out));
    const text = validateAnswer(raw, docs.length);
    if (!text) throw new Error(`AI answer failed validation (${raw.length} chars)`);
    return { mode: "ai", answer: text, model, ...base };
  } catch (e) {
    console.warn("assistant AI failure", model, (e as Error).message);
    return { mode: "retrieval", answer: fallbackAnswer(question, docs), notice: "The AI service did not return a usable answer, so the retrieved evidence is shown directly.", ...base };
  }
}
