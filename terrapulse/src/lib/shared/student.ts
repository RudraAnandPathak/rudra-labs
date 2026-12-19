/** Student Mode logic shared by the browser and the server.
 *  Everything here is computed from a chart's own numbers, so quizzes always have a correct answer
 *  and the fallback explanation never states anything the data does not show. */
import type { DataKind, Series } from "./types";

export type Lang = "en" | "hi";

export interface Point { t: string | number; v: number }
export interface SeriesFacts {
  id: string; title: string; unit: string; kind: DataKind; baseline: string | null; frequency: string; coverage: string;
  provider: string; first: Point; latest: Point; min: number; max: number; change: number;
  direction: "up" | "down" | "flat"; trendPerDecade: number | null;
}

export interface Explanation { what: string; meaning: string; compare: string }
export interface QuizQuestion { id: string; question: string; options: string[]; answer: number; why: string }

/** The year (or year-month) a point belongs to, as a short label. */
export function timeLabel(t: string | number): string {
  const s = String(t);
  if (/^\d{4}-\d{2}/.test(s)) {
    const [y, m] = s.split("-");
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return `${months[Number(m) - 1] ?? m} ${y}`;
  }
  return s.replace(/-Q(\d)$/, " Q$1");
}

/** Round a value to a sensible number of decimals for a student-facing sentence. */
export function fmtValue(v: number): string {
  const a = Math.abs(v);
  const d = a >= 100 ? 1 : a >= 10 ? 1 : a >= 1 ? 2 : 2;
  const r = Number(v.toFixed(d));
  return (a >= 1000 ? Math.round(r).toLocaleString("en-US") : String(r));
}
export function fmtSignedValue(v: number): string { return (v > 0 ? "+" : v < 0 ? "−" : "") + fmtValue(Math.abs(v)); }

/** Units read more naturally without the word "anomaly" or long qualifiers inside a sentence. */
export function shortUnit(unit: string): string {
  return unit.replace(/\s*anomaly$/, "").replace(/\s*\(relative to[^)]*\)/, "").trim();
}

export function seriesFacts(s: Series, provider = ""): SeriesFacts {
  if (!s.points.length) throw new Error("Series has no points");
  const first = { t: s.points[0][0], v: s.points[0][1] };
  const last = s.points[s.points.length - 1];
  const latest = { t: last[0], v: last[1] };
  const vals = s.points.map(p => p[1]);
  const min = Math.min(...vals), max = Math.max(...vals);
  const change = latest.v - first.v;
  const range = max - min || Math.abs(latest.v) || 1;
  const direction = Math.abs(change) < 0.1 * range ? "flat" : change > 0 ? "up" : "down";
  return {
    id: s.id, title: s.title, unit: s.unit, kind: s.kind, baseline: s.baseline, frequency: s.frequency, coverage: s.coverage ?? "",
    provider, first, latest, min, max, change, direction, trendPerDecade: s.summary.trend ? s.summary.trend.per_decade : null,
  };
}

// ------------------------------------------------------------------ deterministic shuffling
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rng(seed: number) {
  let a = seed || 1;
  return () => { a ^= a << 13; a ^= a >>> 17; a ^= a << 5; return ((a >>> 0) % 100000) / 100000; };
}
/** Shuffle options with a seed, returning the options and the new index of the correct one. */
export function shuffle(options: string[], correct: number, seed: string): { options: string[]; answer: number } {
  const r = rng(hash(seed));
  const idx = options.map((_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
  return { options: idx.map(i => options[i]), answer: idx.indexOf(correct) };
}

export const OTHER_PROVIDERS = [
  "NASA Goddard Institute for Space Studies", "NOAA Global Monitoring Laboratory", "National Snow and Ice Data Center",
  "Food and Agriculture Organization (FAO)", "University of Maryland / Global Forest Watch", "Copernicus Climate Change Service (ECMWF)",
  "NOAA National Centers for Environmental Information", "World Bank Climate Change Knowledge Portal",
];

const KIND_WORDS: Record<DataKind, { en: string; hi: string }> = {
  observed: { en: "measured directly by instruments", hi: "उपकरणों से सीधे मापा गया" },
  satellite_estimate: { en: "worked out from satellite measurements", hi: "उपग्रहों के माप से निकाला गया" },
  reanalysis: { en: "rebuilt by a model from many past measurements", hi: "कई पुराने मापों से मॉडल द्वारा दोबारा बनाया गया" },
  modelled: { en: "calculated by a scientific model", hi: "वैज्ञानिक मॉडल से गणना किया गया" },
  projection: { en: "a possible future from a climate model", hi: "जलवायु मॉडल से एक संभावित भविष्य" },
  compiled: { en: "collected from official national reports", hi: "देशों की आधिकारिक रिपोर्टों से इकट्ठा किया गया" },
};

/** Three questions built only from the chart's own numbers and source, so the marked answer is always right. */
export function buildQuiz(f: SeriesFacts, lang: Lang): QuizQuestion[] {
  const u = shortUnit(f.unit);
  const a = fmtValue(f.first.v), b = fmtValue(f.latest.v);
  const t0 = timeLabel(f.first.t), t1 = timeLabel(f.latest.t);
  const hi = lang === "hi";

  const dirOpts = hi ? ["बढ़ा है", "घटा है", "लगभग उतना ही रहा"] : ["It went up", "It went down", "It stayed about the same"];
  const dirIdx = f.direction === "up" ? 0 : f.direction === "down" ? 1 : 2;
  const q1 = shuffle(dirOpts, dirIdx, `${f.id}:q1:${lang}`);
  const q1why = hi ? `${t0} में यह ${a} ${u} था और ${t1} में ${b} ${u} है।` : `It was ${a} ${u} in ${t0} and ${b} ${u} in ${t1}.`;

  // Latest value plus three distinct distractors taken from the same chart.
  const cands = [f.latest.v, f.first.v, f.max, f.min, f.latest.v * 1.25 + (f.latest.v === 0 ? 1 : 0), f.latest.v * 0.75 - (f.latest.v === 0 ? 1 : 0), f.latest.v * 1.5 + 2];
  const seen = new Set<string>();
  const vals: string[] = [];
  for (const c of cands) { const s = `${fmtValue(c)} ${u}`; if (!seen.has(s)) { seen.add(s); vals.push(s); } if (vals.length === 4) break; }
  const q2 = shuffle(vals, 0, `${f.id}:q2:${lang}`);
  const q2why = hi ? `डेटा का सबसे नया मान (${t1}) ${b} ${u} है।` : `The most recent value in the data (${t1}) is ${b} ${u}.`;

  let q3: QuizQuestion;
  if (f.provider) {
    const others = OTHER_PROVIDERS.filter(p => p !== f.provider);
    const pick = shuffle(others, 0, `${f.id}:pick`).options.slice(0, 3);
    const s3 = shuffle([f.provider, ...pick], 0, `${f.id}:q3:${lang}`);
    q3 = {
      id: "source", question: hi ? "यह डेटा किस संस्था से आता है?" : "Which organisation does this data come from?", ...s3,
      why: hi ? `यह डेटा ${f.provider} से आता है। TerraPulse हर संख्या के साथ उसका स्रोत दिखाता है।` : `It comes from ${f.provider}. TerraPulse shows the source under every chart.`,
    };
  } else {
    const kinds: DataKind[] = ["observed", "satellite_estimate", "modelled", "projection"];
    const opts = kinds.map(k => KIND_WORDS[k][lang]);
    const s3 = shuffle(opts, Math.max(0, kinds.indexOf(f.kind)), `${f.id}:q3k:${lang}`);
    q3 = { id: "kind", question: hi ? "यह डेटा किस तरह का है?" : "What kind of evidence is this?", ...s3, why: KIND_WORDS[f.kind][lang] };
  }

  return [
    { id: "direction", question: hi ? `${t0} से ${t1} तक, यह मान बढ़ा है, घटा है या लगभग उतना ही रहा?` : `Between ${t0} and ${t1}, what happened to this value?`, ...q1, why: q1why },
    { id: "latest", question: hi ? `सबसे नया मान (${t1}) क्या है?` : `What is the latest value (${t1})?`, ...q2, why: q2why },
    q3,
  ];
}

/** Plain explanation written from the numbers alone. Used when the AI explanation is unavailable. */
export function templateExplanation(f: SeriesFacts, lang: Lang, displayTitle?: string): Explanation {
  const u = shortUnit(f.unit);
  const title = (displayTitle || f.title).replace(/\s*\([^)]*\)\s*$/, "");
  const cov = f.coverage && !f.coverage.includes("(") && !title.toLowerCase().includes(f.coverage.toLowerCase()) ? f.coverage : "";
  const unitEn = u === "pH" ? "on the pH scale" : `in ${u}`;
  const unitHi = u === "pH" ? "pH पैमाने पर मापा गया है" : `इसकी इकाई ${u} है`;
  const a = fmtValue(f.first.v), b = fmtValue(f.latest.v), ch = fmtSignedValue(f.change);
  const t0 = timeLabel(f.first.t), t1 = timeLabel(f.latest.t);
  if (lang === "hi") {
    const dir = f.direction === "up" ? "बढ़ा है" : f.direction === "down" ? "घटा है" : "लगभग उतना ही रहा है";
    return {
      what: `यह चार्ट "${title}" दिखाता है${cov ? ` (${cov})` : ""}। ${unitHi} और डेटा ${t0} से ${t1} तक का है। यह डेटा ${KIND_WORDS[f.kind].hi} है।`,
      meaning: `${t0} में यह ${a} ${u} था और ${t1} में ${b} ${u} है, यानी यह ${dir} (कुल बदलाव ${ch} ${u})।${f.baseline ? ` यहाँ हर मान ${f.baseline} के औसत से तुलना है, इसलिए 0 का मतलब है "उस औसत जितना"।` : ""}`,
      compare: "इसे दीवार पर बने अपनी लंबाई के निशानों की तरह समझिए: एक निशान सिर्फ़ एक दिन बताता है, पर कई सालों के निशान मिलकर असली कहानी दिखाते हैं।",
    };
  }
  const dir = f.direction === "up" ? "went up" : f.direction === "down" ? "went down" : "stayed about the same";
  return {
    what: `This chart shows ${title}${cov ? ` (${cov})` : ""}, measured ${unitEn}, from ${t0} to ${t1}. The data is ${KIND_WORDS[f.kind].en}.`,
    meaning: `It was ${a} ${u} in ${t0} and ${b} ${u} in ${t1}, so it ${dir} (a change of ${ch} ${u}).${f.baseline ? ` Each value is compared with the ${f.baseline} average, so 0 means "the same as that average".` : ""}`,
    compare: "Think of it like the height marks on your wall at home: one mark tells you about a single day, but the line of marks over many years shows the real story.",
  };
}

// ------------------------------------------------------------------ guarding AI text
/** Numbers a piece of text is allowed to mention: the ones in the facts, plus small counting numbers. */
export function allowedNumbersFromFacts(f: SeriesFacts): number[] {
  const out = [f.first.v, f.latest.v, f.min, f.max, f.change, Math.abs(f.change)];
  if (f.trendPerDecade !== null) out.push(f.trendPerDecade, Math.abs(f.trendPerDecade));
  for (const t of [f.first.t, f.latest.t, f.baseline ?? ""]) for (const m of String(t).match(/\d+(?:\.\d+)?/g) ?? []) out.push(Number(m));
  for (const m of `${f.unit} ${f.title} ${f.coverage} ${f.frequency}`.match(/\d+(?:\.\d+)?/g) ?? []) out.push(Number(m));
  return out;
}
export function numbersIn(text: string): number[] {
  return (text.replace(/(\d),(\d{3})/g, "$1$2").match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
}
/** True when every number in `text` is a small counting number or matches an allowed number (to rounding). */
export function numbersAreGrounded(text: string, allowed: number[]): boolean {
  return numbersIn(text).every(n => {
    if (Number.isInteger(n) && n <= 12) return true;
    return allowed.some(a => {
      const x = Math.abs(a);
      if (x === n) return true;
      const tol = Math.max(0.006 * x, Math.pow(10, -Math.max(0, (String(n).split(".")[1] ?? "").length)) * 0.51);
      return Math.abs(x - n) <= tol;
    });
  });
}

/** Plain fallback for NASA's Astronomy Picture of the Day: the title plus NASA's own first sentences. */
export function apodTemplate(a: { title: string; credit: string; explanation: string }, lang: Lang): Explanation {
  const sentences = a.explanation.match(/[^.!?]+[.!?]+/g) ?? [a.explanation];
  const firstTwo = sentences.slice(0, 2).map(x => x.trim()).join(" ");
  if (lang === "hi") {
    return {
      what: `आज की तस्वीर का नाम है "${a.title}"। श्रेय: ${a.credit}।`,
      meaning: `NASA के खगोलशास्त्री इसके बारे में (अंग्रेज़ी में) लिखते हैं: "${firstTwo}"`,
      compare: "हर दिन NASA ब्रह्मांड की एक नई तस्वीर चुनता है। इसे रोज़ देखना अंतरिक्ष के बारे में थोड़ा-थोड़ा सीखने का आसान तरीका है।",
    };
  }
  return {
    what: `Today's picture is "${a.title}" (credit: ${a.credit}).`,
    meaning: `NASA's astronomers describe it like this: "${firstTwo}"`,
    compare: "Every day NASA picks a new picture of our universe. Looking at it daily is an easy way to learn a little about space at a time.",
  };
}
