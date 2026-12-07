/**
 * Retrieval for the AI Research Assistant. Pure TypeScript so it runs both in the Pages
 * Function (before calling the LLM) and in the browser (non-AI fallback).
 *
 * Documents come from three places:
 *  - explanatory notes (knowledge.ts) – labelled "explanation"
 *  - computed facts from global series (facts.json) – labelled "data"
 *  - per-country fact sheets assembled on demand from indicator snapshots – labelled "data"
 */
import { KNOWLEDGE } from "./knowledge";
import type { CountryInfo, Fact, Indicator, Projections, SourceMeta } from "./types";
import { olsTrend } from "./timeseries";

export type DocType = "data" | "explanation" | "source";
export interface Doc { id: string; type: DocType; title: string; text: string; source: string; url?: string }

const STOP = new Set("a an and are as at be by can do does for from has have how i in is it its me of on or show tell that the this to was what when where which who why with about between compare explain happening recent summarize summarise".split(" "));

export function tokenize(s: string): string[] {
  return s.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}.]+/gu, " ").split(/\s+/)
    .map(t => t.replace(/\.$/, "")).filter(t => t.length > 1 && !STOP.has(t))
    .map(t => (t.length > 4 && t.endsWith("s") && !t.endsWith("ss") ? t.slice(0, -1) : t));
}

/** Okapi BM25 ranking. */
export function bm25(query: string, docs: Doc[], k = 6, k1 = 1.4, b = 0.75): { doc: Doc; score: number }[] {
  const q = [...new Set(tokenize(query))];
  if (!q.length) return [];
  const toks = docs.map(d => tokenize(`${d.title} ${d.title} ${d.text}`));
  const avgdl = toks.reduce((s, t) => s + t.length, 0) / Math.max(toks.length, 1);
  const df = new Map<string, number>();
  for (const t of toks) for (const w of new Set(t)) df.set(w, (df.get(w) ?? 0) + 1);
  const N = docs.length;
  return docs.map((doc, i) => {
    const tf = new Map<string, number>();
    for (const w of toks[i]) tf.set(w, (tf.get(w) ?? 0) + 1);
    let score = 0;
    for (const w of q) {
      const f = tf.get(w);
      if (!f) continue;
      const idf = Math.log(1 + (N - (df.get(w) ?? 0) + 0.5) / ((df.get(w) ?? 0) + 0.5));
      score += (idf * f * (k1 + 1)) / (f + k1 * (1 - b + (b * toks[i].length) / avgdl));
    }
    return { doc, score };
  }).filter(r => r.score > 0).sort((a, b2) => b2.score - a.score).slice(0, k);
}

const ALIASES: Record<string, string> = {
  usa: "USA", us: "USA", "united states": "USA", america: "USA", uk: "GBR", britain: "GBR", "united kingdom": "GBR",
  russia: "RUS", "south korea": "KOR", "north korea": "PRK", drc: "COD", congo: "COG", "ivory coast": "CIV", uae: "ARE",
};

/** Find countries mentioned in free text (longest names first to avoid partial matches). */
export function detectCountries(text: string, countries: CountryInfo[]): CountryInfo[] {
  const t = ` ${text.toLowerCase().replace(/[^\p{L}\s]/gu, " ").replace(/\s+/g, " ")} `;
  const found = new Map<string, CountryInfo>();
  const byIso = new Map(countries.map(c => [c.iso3, c]));
  const names = [...countries].sort((a, b) => b.name.length - a.name.length);
  let rest = t;
  for (const c of names) {
    const n = ` ${c.name.toLowerCase()} `;
    if (rest.includes(n)) { found.set(c.iso3, c); rest = rest.replace(n, " "); }
  }
  for (const [alias, iso] of Object.entries(ALIASES)) {
    if (rest.includes(` ${alias} `) && byIso.has(iso)) found.set(iso, byIso.get(iso)!);
  }
  return [...found.values()].slice(0, 4);
}

const fmt = (v: number, d = 2) => (Math.abs(v) >= 1000 ? Math.round(v).toLocaleString("en-US") : v.toFixed(d));

/** Build a factual, source-attributed sheet for one country from indicator snapshots. */
export function countryFactSheet(c: CountryInfo, indicators: Record<string, Indicator | undefined>, sources: SourceMeta[], projections?: Projections): Doc[] {
  const docs: Doc[] = [];
  const src = (id: string) => sources.find(s => s.id === id);
  for (const ind of Object.values(indicators)) {
    if (!ind || ind.id === "land_area") continue;
    const s = ind.data[c.iso3];
    if (!s?.length) continue;
    const last = s[s.length - 1];
    let text = `${c.name}: ${ind.title} was ${fmt(last[1])} ${ind.unit} in ${last[0]}.`;
    const recent = s.filter(([y]) => y >= last[0] - 19);
    if (recent.length >= 8) {
      try {
        const tr = olsTrend(recent.map(p => p[0]), recent.map(p => p[1]));
        const sig = tr.pValue < 0.05 ? "statistically significant at the 5% level" : "not statistically significant at the 5% level";
        const tu = ind.unit === "%" ? "percentage points" : ind.unit;
        text += ` Linear trend ${recent[0][0]}–${last[0]}: ${tr.slope >= 0 ? "+" : ""}${fmt(tr.slope * 10, 3)} ${tu} per decade (${sig}).`;
      } catch { /* constant series */ }
    }
    if (ind.id === "forest_share") {
      const first = s[0];
      text += ` In ${first[0]} it was ${fmt(first[1])}%, a change of ${fmt(last[1] - first[1])} percentage points.`;
    }
    const meta = src(ind.source);
    docs.push({ id: `${c.iso3}_${ind.id}`, type: "data", title: `${c.name} – ${ind.title}`, text,
      source: meta ? `${meta.provider} – ${meta.dataset}` : ind.source, url: meta?.origin_url });
  }
  const p = projections?.data[c.iso3];
  if (p) {
    const parts = Object.entries(p).map(([ssp, per]) => `${projections!.scenarios[ssp] ?? ssp}: ${per["2040-2059"]} °C by 2040–2059 and ${per["2080-2099"]} °C by 2080–2099`);
    docs.push({ id: `${c.iso3}_proj`, type: "data", title: `${c.name} – CMIP6 temperature projections`,
      text: `Projected change in annual mean temperature for ${c.name} relative to 1995–2014 (CMIP6 ensemble median; scenario projections, not forecasts): ${parts.join("; ")}.`,
      source: "World Bank Climate Change Knowledge Portal – CMIP6", url: "https://climateknowledgeportal.worldbank.org/" });
  }
  return docs;
}

export function baseDocs(facts: Fact[], sources: SourceMeta[]): Doc[] {
  const k: Doc[] = KNOWLEDGE.map(d => ({ id: d.id, type: "explanation", title: d.title, text: `${d.text} [keywords: ${d.tags.join(", ")}]`, source: d.ref, url: d.refUrl }));
  const f: Doc[] = facts.map(x => {
    const s = sources.find(z => z.id === x.source);
    return { id: x.id, type: "data", title: x.title, text: x.text, source: s ? `${s.provider} – ${s.dataset}` : x.source, url: s?.origin_url };
  });
  const s: Doc[] = sources.map(x => ({ id: `src_${x.id}`, type: "source", title: `Dataset: ${x.dataset}`,
    text: `${x.dataset} by ${x.provider}. ${x.methodology} Coverage: ${x.coverage}. Period: ${x.period}. Unit: ${x.unit}. Limitations: ${x.limitations.join(" ")}`,
    source: x.provider, url: x.origin_url }));
  return [...k, ...f, ...s];
}

export interface RetrievalResult { countries: CountryInfo[]; docs: Doc[] }

/** Retrieve evidence for a question: country sheets first (when countries are mentioned), then BM25 over the rest. */
/** Indicators used to give a balanced picture when a question about a country is general. */
export const CORE_COUNTRY_INDICATORS = ["temperature_anomaly", "forest_share", "tree_cover_loss", "pm25", "water_stress", "co2_per_capita", "proj"];

export function retrieve(question: string, base: Doc[], countryDocs: Doc[], k = 8): Doc[] {
  const ranked = bm25(question, base, k).map(r => r.doc);
  const isos = [...new Set(countryDocs.map(d => d.id.slice(0, 3)))];
  const specific = countryDocs.length ? bm25(question, countryDocs, 4 * Math.max(isos.length, 1)) : [];
  // A question is "specific" if it matches indicator vocabulary strongly; otherwise use the core set.
  const strong = specific.filter(r => r.score > 2.5).map(r => r.doc);
  const core = CORE_COUNTRY_INDICATORS.flatMap(ind => isos.map(iso => countryDocs.find(d => d.id === `${iso}_${ind}`)).filter((d): d is Doc => !!d));
  const perCountry = isos.length ? Math.ceil(strong.length / isos.length) : 0;
  const cdFinal = perCountry >= 2 ? strong : [...strong, ...core];
  const seen = new Set<string>();
  const cd = cdFinal.filter(d => (seen.has(d.id) ? false : (seen.add(d.id), true))).slice(0, Math.max(8, 5 * isos.length));
  return [...cd, ...ranked.filter(d => !seen.has(d.id))].slice(0, cd.length + Math.min(k, isos.length ? 4 : k));
}

/** Non-AI fallback: a structured answer built only from retrieved documents. */
export function fallbackAnswer(question: string, docs: Doc[]): string {
  if (!docs.length) return `TerraPulse found no datasets or notes matching "${question}". Try naming an indicator (temperature, CO₂, methane, forest, wildfire, sea level, air quality, water) or a country.`;
  const data = docs.filter(d => d.type === "data");
  const expl = docs.filter(d => d.type === "explanation");
  const srcs = docs.filter(d => d.type === "source");
  const cite = (d: Doc) => `[${docs.indexOf(d) + 1}]`;
  let out = "";
  if (data.length) out += "Retrieved data:\n" + data.map(d => `• ${d.text} ${cite(d)}`).join("\n") + "\n\n";
  if (expl.length) out += "Scientific background:\n" + expl.slice(0, 2).map(d => `• ${d.title}: ${d.text.replace(/ \[keywords:.*\]$/, "")} ${cite(d)}`).join("\n") + "\n\n";
  if (srcs.length && !data.length) out += "Relevant datasets:\n" + srcs.slice(0, 3).map(d => `• ${d.text} ${cite(d)}`).join("\n") + "\n\n";
  out += "This summary was assembled directly from TerraPulse data without AI interpretation.";
  return out;
}
