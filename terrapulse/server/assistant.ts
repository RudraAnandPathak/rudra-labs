/** AI Research Assistant: retrieval-augmented generation.
 *  Provider chain: Google Gemini → Cloudflare Workers AI → retrieved evidence without AI. */
import { baseDocs, countryFactSheet, detectCountries, fallbackAnswer, retrieve, type Doc } from "../src/lib/shared/retrieval";
import { cleanQuestion } from "../src/lib/shared/validation";
import type { Catalog, CountryInfo, Fact, Indicator, Projections } from "../src/lib/shared/types";
import { GEMINI_DEFAULT_MODEL, geminiGenerate, ProviderError } from "./gemini";
import type { FetchLike } from "./http";

/** Default Workers AI model (used only as the fallback provider). */
export const DEFAULT_MODEL = "@cf/google/gemma-4-26b-a4b-it";
export const COUNTRY_INDICATORS = ["temperature_anomaly", "precipitation", "forest_share", "tree_cover_loss", "tree_cover_loss_fire", "burnt_area", "pm25", "water_stress", "freshwater_per_capita", "co2_per_capita", "methane_emissions"];

export const SYSTEM_PROMPT = `You are the TerraPulse environmental research assistant.
Rules you must follow:
1. Use ONLY the numbered evidence provided. Never invent numbers, dates, trends, places or sources. If the evidence does not answer the question, say so plainly and suggest which TerraPulse module to use.
2. Structure the answer with these headings, each on its own line, omitting a heading if it has no content:
Retrieved data:
Scientific explanation:
Interpretation:
3. Under "Retrieved data" restate only facts from evidence items of type DATA, citing them like [1].
4. Under "Scientific explanation" use only evidence of type EXPLANATION, cited like [2].
5. Under "Interpretation" give a brief, cautious synthesis, clearly your own reading of the evidence. Do not claim causation from correlation. Treat projections as scenario-dependent, not forecasts. Mention a key limitation.
6. Be concise: under 230 words. Use plain sentences or short bullet points starting with "- ".`;

export interface AssistantData { facts: Fact[]; catalog: Catalog; countries: CountryInfo[]; loadIndicator: (id: string) => Promise<Indicator | undefined>; projections: () => Promise<Projections | undefined> }

export async function gatherEvidence(question: string, data: AssistantData) {
  const found = detectCountries(question, data.countries);
  let cdocs: Doc[] = [];
  if (found.length) {
    const inds = await Promise.all(COUNTRY_INDICATORS.map(i => data.loadIndicator(i).catch(() => undefined)));
    const proj = await data.projections().catch(() => undefined);
    const rec = Object.fromEntries(COUNTRY_INDICATORS.map((k, i) => [k, inds[i]]));
    cdocs = found.flatMap(c => countryFactSheet(c, rec, data.catalog.sources, proj));
  }
  const docs = retrieve(question, baseDocs(data.facts, data.catalog.sources), cdocs);
  return { found, docs };
}

export function buildPrompt(question: string, docs: Doc[]): string {
  const ev = docs.map((d, i) => `[${i + 1}] (${d.type === "data" ? "DATA" : d.type === "explanation" ? "EXPLANATION" : "DATASET DESCRIPTION"}) ${d.title}: ${d.text.replace(/ \[keywords:.*\]$/, "")} (Source: ${d.source})`).join("\n");
  return `Evidence:\n${ev}\n\nQuestion: ${question}`;
}

/** Extract answer text from any Workers AI text-generation response shape:
 *  legacy `{ response }`, OpenAI chat completions `{ choices[0].message.content }`,
 *  Responses API `{ output_text }`, or message blocks `{ content: [{ type: "text", text }] }`. */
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

/** Remove any reasoning the model printed before its answer. */
export function stripThinking(t: string): string {
  return t.replace(/<think>[\s\S]*?<\/think>/gi, "").replace(/<thought>[\s\S]*?<\/thought>/gi, "").trim();
}

/** Citation groups the model may write: [1], [1, 3], [2-4] or [2–4]. */
const CITE_GROUP = /\[(\d+(?:\s*[,–-]\s*\d+)*)\]/g;

/** Reject model output that is too short or cites evidence numbers that do not exist. */
export function validateAnswer(text: string, nDocs: number): string | null {
  const t = text.trim();
  if (t.length < 20) return null;
  for (const m of t.matchAll(CITE_GROUP)) {
    const nums = m[1].split(/\s*[,–-]\s*/).map(Number);
    if (nums.some(n => n < 1 || n > nDocs)) return null;
  }
  return t;
}

export interface AiRunner { run: (model: string, input: { messages: { role: string; content: string }[]; max_tokens: number; temperature: number }) => Promise<unknown> }

/** One AI text generator. Providers are tried in order; the first valid answer wins. */
export interface TextProvider { id: "gemini" | "workers-ai"; label: string; model: string; generate: (system: string, user: string) => Promise<string> }

export function geminiProvider(apiKey: string, model = GEMINI_DEFAULT_MODEL, fetcher?: FetchLike): TextProvider {
  return { id: "gemini", label: "Google Gemini", model, generate: (system, user) => geminiGenerate(system, user, { apiKey, model, fetcher }) };
}

export function workersAiProvider(ai: AiRunner, model = DEFAULT_MODEL, timeoutMs = 20000): TextProvider {
  return {
    id: "workers-ai", label: "Cloudflare Workers AI", model,
    generate: async (system, user) => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        const out = await Promise.race([
          ai.run(model, { messages: [{ role: "system", content: system }, { role: "user", content: user }], max_tokens: 600, temperature: 0.2 }),
          new Promise((_, rej) => { timer = setTimeout(() => rej(new ProviderError(`Workers AI did not respond within ${timeoutMs / 1000} s`)), timeoutMs); }),
        ]);
        const text = extractText(out).trim();
        if (!text) throw new ProviderError("Workers AI returned an empty answer");
        return text;
      } catch (e) {
        throw e instanceof ProviderError ? e : new ProviderError(`Workers AI error: ${String((e as Error)?.message ?? e).slice(0, 120)}`);
      } finally { clearTimeout(timer); }
    },
  };
}

export interface AiEnv { GEMINI_API_KEY?: string; GEMINI_MODEL?: string; AI?: unknown; AI_MODEL?: string }

/** Provider order: Gemini (if its key is set), then Workers AI (if the binding exists). */
export function providersFromEnv(env: AiEnv, fetcher?: FetchLike): TextProvider[] {
  const list: TextProvider[] = [];
  const key = env.GEMINI_API_KEY?.trim();
  if (key) list.push(geminiProvider(key, env.GEMINI_MODEL?.trim() || GEMINI_DEFAULT_MODEL, fetcher));
  if (env.AI) list.push(workersAiProvider(env.AI as AiRunner, env.AI_MODEL?.trim() || DEFAULT_MODEL));
  return list;
}

export interface AssistantResponse {
  mode: "ai" | "retrieval"; answer: string; countries: string[]; model?: string; provider?: string; notice?: string;
  citations: { n: number; title: string; source: string; url?: string; type: Doc["type"] }[];
}

export async function answer(rawQuestion: string, data: AssistantData, providers: TextProvider[] = []): Promise<AssistantResponse> {
  const question = cleanQuestion(rawQuestion);
  const { found, docs } = await gatherEvidence(question, data);
  const citations = docs.map((d, i) => ({ n: i + 1, title: d.title, source: d.source, url: d.url, type: d.type }));
  const base = { countries: found.map(c => c.name), citations };
  if (!docs.length) return { mode: "retrieval", answer: fallbackAnswer(question, docs), ...base };
  if (!providers.length) return { mode: "retrieval", answer: fallbackAnswer(question, docs), notice: "No AI provider is configured for this deployment, so the retrieved evidence is shown directly.", ...base };
  const prompt = buildPrompt(question, docs);
  const failures: string[] = [];
  for (const p of providers) {
    try {
      const raw = stripThinking(await p.generate(SYSTEM_PROMPT, prompt));
      const text = validateAnswer(raw, docs.length);
      if (!text) throw new ProviderError(raw.length < 20 ? "answer too short" : "answer cited evidence that does not exist");
      const notice = failures.length ? `${failures.join("; ")}. This answer was written by ${p.label} instead.` : undefined;
      return { mode: "ai", answer: text, model: p.model, provider: p.label, ...(notice ? { notice } : {}), ...base };
    } catch (e) {
      const reason = e instanceof ProviderError ? e.message : "unexpected error";
      console.warn("assistant provider failure", p.id, p.model, reason);
      failures.push(`${p.label} unavailable (${reason})`);
    }
  }
  return { mode: "retrieval", answer: fallbackAnswer(question, docs), notice: `No AI provider returned a usable answer, so the retrieved evidence is shown directly. ${failures.join("; ")}.`, ...base };
}
