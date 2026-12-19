/** Student Mode explanations ("Explained simply"), written by Gemini from a chart's own numbers.
 *  Every number in the AI text must match a number in the data; otherwise the template explanation is used. */
import { geminiGenerate, type GeminiOptions } from "./gemini";
import type { Apod } from "./space";
import {
  allowedNumbersFromFacts, apodTemplate, numbersAreGrounded, numbersIn, shortUnit, templateExplanation, timeLabel, fmtValue, fmtSignedValue,
  type Explanation, type Lang, type SeriesFacts,
} from "../src/lib/shared/student";

const LANG_RULE: Record<Lang, string> = {
  en: "Write in simple English.",
  hi: "Write in simple, everyday Hindi (Devanagari script) that a Class 8 student in India understands. Write numbers with the digits 0-9 exactly as given, and keep units such as ppm, °C and km as they are. Scientific names of organisations may stay in English.",
};

export const EXPLAIN_SYSTEM = `You explain science data to school students in India, Class 8 to 10, for TerraPulse, a climate and space data website.
Reply with JSON only: {"what": string, "meaning": string, "compare": string}.
- "what": what the chart or picture shows, in 1-2 short sentences.
- "meaning": what the numbers tell us, in 2-3 short sentences.
- "compare": one everyday comparison that helps a student picture it, in 1-2 sentences.
Rules:
- Use only the facts given. Copy any number exactly as given, with its unit. Do not add any other numbers, dates, percentages or statistics.
- Do not claim causes, effects or predictions that are not in the facts. You may mention widely taught school science without numbers.
- No jargon without explaining it. No markdown, no emojis, no headings. Each field under 60 words.
- Be calm and factual, not alarming.`;

function factsText(f: SeriesFacts): string {
  const u = shortUnit(f.unit);
  return [
    `Chart title: ${f.title}`, f.coverage ? `Area covered: ${f.coverage}` : "", `Unit: ${f.unit}`, `How often: ${f.frequency}`,
    `Type of evidence: ${f.kind.replace("_", " ")}`, f.baseline ? `Values are differences from the ${f.baseline} average (the baseline)` : "",
    `First value: ${fmtValue(f.first.v)} ${u} in ${timeLabel(f.first.t)}`, `Latest value: ${fmtValue(f.latest.v)} ${u} in ${timeLabel(f.latest.t)}`,
    `Change from first to latest: ${fmtSignedValue(f.change)} ${u}`, `Lowest value: ${fmtValue(f.min)} ${u}`, `Highest value: ${fmtValue(f.max)} ${u}`,
    f.trendPerDecade !== null ? `Long-term trend: ${fmtSignedValue(f.trendPerDecade)} ${u} per decade` : "",
    f.provider ? `Data from: ${f.provider}` : "",
  ].filter(Boolean).join("\n");
}

/** Parse and check the model's JSON. Returns null if it is malformed, too long or mentions numbers not in the data. */
export function parseExplanation(raw: string, allowed: number[]): Explanation | null {
  let obj: unknown;
  try { obj = JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/g, "")); } catch { return null; }
  const o = obj as Partial<Record<keyof Explanation, unknown>>;
  const out = {} as Explanation;
  for (const k of ["what", "meaning", "compare"] as const) {
    const v = typeof o?.[k] === "string" ? (o[k] as string).replace(/[*#_`]/g, "").replace(/\s+/g, " ").trim() : "";
    if (!v || v.length > 700 || /[०-९]/.test(v)) return null;
    if (!numbersAreGrounded(v, allowed)) return null;
    out[k] = v;
  }
  return out;
}

export async function explainSeries(f: SeriesFacts, lang: Lang, opts: GeminiOptions | null): Promise<{ explanation: Explanation; source: "ai" | "template" }> {
  if (opts) {
    try {
      const raw = await geminiGenerate(`${EXPLAIN_SYSTEM}\n${LANG_RULE[lang]}`, `Facts about the chart:\n${factsText(f)}`, { ...opts, json: true, temperature: 0.3, maxOutputTokens: 1400 });
      const parsed = parseExplanation(raw, allowedNumbersFromFacts(f));
      if (parsed) return { explanation: parsed, source: "ai" };
      console.warn("explain: AI text rejected by the number check", f.id);
    } catch (e) { console.warn("explain: AI failed", (e as Error).message); }
  }
  return { explanation: templateExplanation(f, lang), source: "template" };
}

export async function explainApod(a: Apod, lang: Lang, opts: GeminiOptions | null): Promise<{ explanation: Explanation; source: "ai" | "template" }> {
  if (opts) {
    try {
      const facts = `Picture title: ${a.title}\nDate: ${a.date}\nCredit: ${a.credit}\nNASA's description: ${a.explanation.slice(0, 2500)}`;
      const raw = await geminiGenerate(`${EXPLAIN_SYSTEM}\nThis time you are explaining NASA's Astronomy Picture of the Day instead of a chart. Use only NASA's description.\n${LANG_RULE[lang]}`,
        facts, { ...opts, json: true, temperature: 0.3, maxOutputTokens: 1400 });
      const allowed = numbersIn(`${a.explanation} ${a.title} ${a.date}`);
      const parsed = parseExplanation(raw, allowed);
      if (parsed) return { explanation: parsed, source: "ai" };
    } catch (e) { console.warn("explain apod: AI failed", (e as Error).message); }
  }
  return { explanation: apodTemplate(a, lang), source: "template" };
}
