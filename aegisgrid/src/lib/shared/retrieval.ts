/** Retrieval for the AegisGrid research assistant (used by the Pages Function and the browser fallback). */
import { KNOWLEDGE } from "./knowledge";
import type { Country, Fact, Indicator, Project, SourceEntry } from "./types";

export type DocType = "data" | "explanation" | "source" | "report";
export interface Doc { id: string; type: DocType; title: string; text: string; source: string; url?: string }

const STOP = new Set("a an and are as at be by can do does for from has have how i in is it its me of on or show tell that the this to was what when where which who why with about between compare explain versus vs summarise summarize available indicators indicator selected country countries".split(" "));

export function tokenize(s: string): string[] {
  return s.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}.%]+/gu, " ").split(/\s+/)
    .map(t => t.replace(/\.$/, "")).filter(t => t.length > 1 && !STOP.has(t))
    .map(t => (t.length > 4 && t.endsWith("s") && !t.endsWith("ss") ? t.slice(0, -1) : t));
}

export function bm25(query: string, docs: Doc[], k = 6, k1 = 1.4, b = 0.75): { doc: Doc; score: number }[] {
  const q = [...new Set(tokenize(query))];
  if (!q.length || !docs.length) return [];
  const toks = docs.map(d => tokenize(`${d.title} ${d.title} ${d.text}`));
  const avgdl = toks.reduce((s, t) => s + t.length, 0) / toks.length;
  const df = new Map<string, number>();
  for (const t of toks) for (const w of new Set(t)) df.set(w, (df.get(w) ?? 0) + 1);
  return docs.map((doc, i) => {
    const tf = new Map<string, number>();
    for (const w of toks[i]) tf.set(w, (tf.get(w) ?? 0) + 1);
    let score = 0;
    for (const w of q) {
      const f = tf.get(w);
      if (!f) continue;
      const idf = Math.log(1 + (docs.length - (df.get(w) ?? 0) + 0.5) / ((df.get(w) ?? 0) + 0.5));
      score += (idf * f * (k1 + 1)) / (f + k1 * (1 - b + (b * toks[i].length) / avgdl));
    }
    return { doc, score };
  }).filter(r => r.score > 0).sort((a, c) => c.score - a.score).slice(0, k);
}

const ALIASES: Record<string, string> = { usa: "USA", us: "USA", "united states": "USA", america: "USA", uk: "GBR", britain: "GBR", russia: "RUS", "south korea": "KOR", korea: "KOR", uae: "ARE", vietnam: "VNM", "viet nam": "VNM", egypt: "EGY", iran: "IRN", turkey: "TUR", türkiye: "TUR", drc: "COD", "ivory coast": "CIV" };

/** Detect countries mentioned in text, longest names first. World Bank names include forms like "Egypt, Arab Rep."; the part before the comma is matched too. */
export function detectCountries(text: string, countries: Country[]): Country[] {
  const t = ` ${text.toLowerCase().replace(/[^\p{L}\s]/gu, " ").replace(/\s+/g, " ")} `;
  const byIso = new Map(countries.map(c => [c.iso3, c]));
  const names = countries.flatMap(c => [[c.name.toLowerCase(), c] as const, [c.name.split(",")[0].toLowerCase(), c] as const])
    .map(([n, c]) => [n.replace(/[^\p{L}\s]/gu, " ").replace(/\s+/g, " ").trim(), c] as const)
    .filter(([n]) => n.length > 2).sort((a, b) => b[0].length - a[0].length);
  const found = new Map<string, Country>();
  let rest = t;
  for (const [n, c] of names) if (rest.includes(` ${n} `)) { found.set(c.iso3, c); rest = rest.replace(` ${n} `, " "); }
  for (const [a, iso] of Object.entries(ALIASES)) if (rest.includes(` ${a} `) && byIso.has(iso)) found.set(iso, byIso.get(iso)!);
  return [...found.values()].slice(0, 4);
}

const fmt = (v: number) => (Math.abs(v) >= 1e9 ? (v / 1e9).toFixed(2) + " billion" : Math.abs(v) >= 1e6 ? (v / 1e6).toFixed(2) + " million" : Math.abs(v) >= 1000 ? Math.round(v).toLocaleString("en-US") : v.toFixed(Math.abs(v) < 10 ? 2 : 1));

/** Factual, dated, source-attributed statements for one country. */
export function countryDocs(c: Country, inds: Indicator[], projects?: Project[]): Doc[] {
  const docs: Doc[] = [];
  for (const ind of inds) {
    const s = ind.data[c.iso3];
    if (!s?.length) continue;
    const last = s[s.length - 1];
    let text = `${c.name}: ${ind.title} was ${fmt(last[1])} ${ind.unit} in ${last[0]}.`;
    const ten = s.find(([y]) => y === last[0] - 10);
    if (ten) text += ` Ten years earlier (${ten[0]}) it was ${fmt(ten[1])} ${ind.unit}.`;
    docs.push({ id: `${c.iso3}_${ind.id}`, type: "data", title: `${c.name} – ${ind.title}`, text, source: `${ind.provider}`, url: ind.origin_url });
  }
  const missing = inds.filter(i => !i.data[c.iso3]?.length).map(i => i.title);
  if (missing.length) docs.push({ id: `${c.iso3}_missing`, type: "data", title: `${c.name} – indicators without data`,
    text: `AegisGrid has no data for ${c.name} on: ${missing.join("; ")}.`, source: "AegisGrid data catalogue" });
  if (projects) {
    const ps = projects.filter(p => p.iso3 === c.iso3);
    if (ps.length) {
      const by: Record<string, number> = {};
      for (const p of ps) by[`${p.category} (${p.status})`] = (by[`${p.category} (${p.status})`] ?? 0) + 1;
      const total = ps.reduce((s, p) => s + (p.commitment_usd ?? 0), 0);
      docs.push({ id: `${c.iso3}_projects`, type: "data", title: `${c.name} – World Bank infrastructure projects`,
        text: `${c.name} has ${ps.length} World Bank-financed infrastructure projects in the AegisGrid tracker: ${Object.entries(by).map(([k, v]) => `${v} ${k}`).join(", ")}. Combined World Bank commitments: US$${fmt(total)} (financing, not total project cost).`,
        source: "World Bank Projects & Operations API", url: "https://projects.worldbank.org/" });
    }
  }
  return docs;
}

export function baseDocs(facts: Fact[], sources: SourceEntry[]): Doc[] {
  return [
    ...KNOWLEDGE.map(k => ({ id: k.id, type: "explanation" as const, title: k.title, text: `${k.text} [keywords: ${k.tags.join(", ")}]`, source: k.ref, url: k.refUrl })),
    ...facts.map(f => ({ id: f.id, type: "data" as const, title: f.title, text: f.text, source: sources.find(s => s.id === f.source)?.provider ?? f.source })),
    ...sources.map(s => ({ id: `src_${s.id}`, type: "source" as const, title: `Dataset: ${s.name}`,
      text: `${s.name} from ${s.provider}. Coverage: ${s.coverage}. Period: ${s.period ?? ""}. ${s.unit ? `Unit: ${s.unit}.` : ""} ${s.description ?? ""} Limitations: ${s.limitations.join(" ")}`,
      source: s.provider, url: s.origin_url })),
  ];
}

export const CORE = ["elec_access", "renewables_share_elec", "elec_demand_pc", "internet_users", "water_basic", "water_safely", "sanitation_basic", "urban_pop_share", "gdp_pc_ppp", "lpi", "projects"];

export function retrieve(question: string, base: Doc[], cdocs: Doc[], report?: Doc | null, k = 7): Doc[] {
  const ranked = bm25(question, base, k).map(r => r.doc);
  const isos = [...new Set(cdocs.map(d => d.id.slice(0, 3)))];
  const strong = bm25(question, cdocs, 4 * Math.max(1, isos.length)).filter(r => r.score > 2.5).map(r => r.doc);
  const wantsAvailability = /available|availability|which indicators|what data|missing/i.test(question);
  const core = CORE.flatMap(id => isos.map(iso => cdocs.find(d => d.id === `${iso}_${id}`)).filter((d): d is Doc => !!d));
  const avail = wantsAvailability ? cdocs.filter(d => d.id.endsWith("_missing")) : [];
  const perCountry = isos.length ? strong.length / isos.length : 0;
  const chosen = [...(report ? [report] : []), ...avail, ...(perCountry >= 2 ? strong : [...strong, ...core])];
  const seen = new Set<string>();
  const cd = chosen.filter(d => (seen.has(d.id) ? false : (seen.add(d.id), true))).slice(0, Math.max(8, 6 * isos.length + (report ? 1 : 0)));
  return [...cd, ...ranked.filter(d => !seen.has(d.id))].slice(0, cd.length + (isos.length ? 3 : k));
}

export function fallbackAnswer(question: string, docs: Doc[]): string {
  if (!docs.length) return `AegisGrid found no records matching "${question}". Try naming a country and an infrastructure topic (electricity, renewables, water, sanitation, Internet, transport, projects).`;
  const cite = (d: Doc) => `[${docs.indexOf(d) + 1}]`;
  const data = docs.filter(d => d.type === "data" || d.type === "report");
  const expl = docs.filter(d => d.type === "explanation");
  let out = "";
  if (data.length) out += "Retrieved data:\n" + data.map(d => `• ${d.type === "report" ? "Report provided: " + d.text.slice(0, 600) + (d.text.length > 600 ? "…" : "") : d.text} ${cite(d)}`).join("\n") + "\n\n";
  if (expl.length) out += "Background:\n" + expl.slice(0, 2).map(d => `• ${d.title}: ${d.text.replace(/ \[keywords:.*\]$/, "")} ${cite(d)}`).join("\n") + "\n\n";
  if (!data.length && !expl.length) out += "Relevant datasets:\n" + docs.slice(0, 3).map(d => `• ${d.text} ${cite(d)}`).join("\n") + "\n\n";
  return out + "Assembled directly from AegisGrid records without AI interpretation.";
}
