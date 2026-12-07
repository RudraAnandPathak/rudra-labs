import { CATEGORY_BY_ID, DEPT_BY_ID, SERVICES, SCHEMES } from "../data";
import type { Scheme, Service } from "../data/types";
import { compact, normalize, termMatch, tokens } from "./text";

export type Intent = "apply" | "complaint" | "eligibility" | "documents" | "info";
export interface ServiceHit { service: Service; score: number; confidence: "high" | "medium" | "low"; matched: string[] }
export interface SearchResult { query: string; intent: Intent; hits: ServiceHit[]; schemes: Scheme[]; didYouMean?: string }

const INTENT_CUES: [Intent, RegExp][] = [
  ["complaint", /(complain|grievance|shikayat|शिकायत|not working|problem|issue|delay|pending|bribe|रिश्वत|देरी)/i],
  ["eligibility", /(eligib|qualif|पात्र|am i|can i get|kaun|who can)/i],
  ["documents", /(document|dastavez|दस्तावेज़|दस्तावेज|checklist|papers|what do i need|kya chahiye|क्या चाहिए)/i],
  ["apply", /(apply|application|how to|kaise|कैसे|banwa|बनवा|register|registration|पंजीकरण|आवेदन)/i],
];
export function detectIntent(q: string): Intent {
  for (const [i, re] of INTENT_CUES) if (re.test(q)) return i;
  return "info";
}

interface Doc { id: string; name: string[]; keys: string[][]; keyStrings: string[]; text: string[] }
const index = new Map<string, Doc>();
function docFor(s: Service): Doc {
  let d = index.get(s.id);
  if (!d) {
    const dep = DEPT_BY_ID[s.departmentId];
    d = {
      id: s.id,
      name: tokens(`${s.name.en} ${s.name.hi}`),
      keys: s.keywords.map((k) => tokens(k)),
      keyStrings: s.keywords.map((k) => compact(k)),
      text: tokens(`${s.summary.en} ${s.summary.hi} ${CATEGORY_BY_ID[s.category].name.en} ${CATEGORY_BY_ID[s.category].name.hi} ${dep?.name.en ?? ""}`),
    };
    index.set(s.id, d);
  }
  return d;
}
const best = (q: string, terms: string[]) => terms.reduce((m, t) => Math.max(m, termMatch(q, t)), 0);

export function scoreService(query: string, s: Service): { score: number; matched: string[] } {
  const qt = tokens(query);
  if (!qt.length) return { score: 0, matched: [] };
  const d = docFor(s);
  const matched = new Set<string>();
  let score = 0;
  for (const q of qt) {
    const n = best(q, d.name) * 5;
    const k = d.keys.reduce((m, ks) => Math.max(m, best(q, ks)), 0) * 4;
    const x = best(q, d.text) * 1.2;
    const top = Math.max(n, k, x);
    if (top > 0) { score += top; matched.add(q); }
  }
  // Phrase bonus: a whole keyword phrase appears in the query, or the whole query is inside a keyword phrase.
  const cq = compact(query);
  for (const ks of d.keyStrings) {
    if (ks.length >= 5 && cq.includes(ks)) { score += 8; break; }
    if (cq.length >= 5 && ks.includes(cq)) { score += 4; break; }
  }
  // A query whose tokens mostly match is a better answer than one matching a single common word.
  const coverage = matched.size / qt.length;
  score *= 0.5 + 0.5 * coverage;
  return { score, matched: [...matched] };
}

export function searchServices(query: string, opts: { limit?: number; category?: string; state?: string } = {}): SearchResult {
  const q = query.trim().slice(0, 300);
  const intent = detectIntent(q);
  const limit = opts.limit ?? 8;
  const hits: ServiceHit[] = [];
  for (const s of SERVICES) {
    if (opts.category && s.category !== opts.category) continue;
    if (opts.state && s.state !== opts.state && s.state !== "IN") continue;
    const { score, matched } = scoreService(q, s);
    if (score >= 4) hits.push({ service: s, score, matched, confidence: "low" });
  }
  hits.sort((a, b) => b.score - a.score || a.service.id.localeCompare(b.service.id));
  const top = hits[0]?.score ?? 0;
  for (const h of hits) h.confidence = h.score >= 12 && h.score >= top * 0.7 ? "high" : h.score >= 7 ? "medium" : "low";
  const out = hits.slice(0, limit);
  const ids = new Set(out.map((h) => h.service.id));
  const schemes = SCHEMES.filter((s) => (s.serviceId && ids.has(s.serviceId)) || scoreScheme(q, s) >= 6).slice(0, 4);
  return { query: q, intent, hits: out, schemes };
}
function scoreScheme(q: string, s: Scheme): number {
  const qt = tokens(q); if (!qt.length) return 0;
  const terms = tokens(`${s.name.en} ${s.name.hi}`);
  return qt.reduce((a, t) => a + best(t, terms) * 5, 0);
}

/** Suggestions when nothing matches: the closest service names by the best single term, so the user is never at a dead end. */
export function suggestions(query: string): Service[] {
  const q = normalize(query);
  if (!q) return [];
  return SERVICES.map((s) => ({ s, sc: tokens(query).reduce((a, t) => a + best(t, docFor(s).text) + best(t, docFor(s).name), 0) })).filter((x) => x.sc > 0).sort((a, b) => b.sc - a.sc).slice(0, 4).map((x) => x.s);
}
