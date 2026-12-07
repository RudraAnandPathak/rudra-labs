import { buildClauses, collapse, splitSentences } from "./text";
import type { Page } from "./types";

export interface Chunk { id: string; page: number; section?: string; text: string }
export interface Hit { chunk: Chunk; score: number }

/** Groups clauses into passages of up to ~650 characters. Each passage keeps its page and heading for citation. */
export function buildChunks(pages: Page[], max = 650): Chunk[] {
  const clauses = buildClauses(pages);
  const out: Chunk[] = []; let cur: Chunk | null = null;
  for (const c of clauses) {
    const pieces = c.text.length > max ? splitSentences(c.text) : [c.text];
    for (const piece of pieces) {
      if (cur && cur.page === c.page && cur.section === c.section && cur.text.length + piece.length < max && !c.kv) cur.text += " " + piece;
      else { if (cur) out.push(cur); cur = { id: `c${out.length + 1}`, page: c.page, section: c.section, text: piece }; }
    }
  }
  if (cur) out.push(cur);
  return out.map((c, i) => ({ ...c, id: `c${i + 1}`, text: collapse(c.text) }));
}

const STOP = new Set("a an the of to in on at for and or is are was were be been by with as it this that these those what which who whom how when where why do does did if i we you my our your can will shall should must may any all from into about than then there their its not no per".split(" "));
const GROUPS = [
  ["emd", "earnest", "deposit", "security", "bond"], ["deadline", "date", "due", "closing", "end", "submission", "submit", "late", "miss", "missed"], ["turnover", "revenue", "income", "financial"],
  ["payment", "paid", "pay", "invoice", "bill", "advance"], ["penalty", "penalties", "damages", "liquidated", "fine", "forfeit", "forfeited", "blacklist"], ["experience", "similar", "completed", "past", "executed"],
  ["document", "enclosure", "annexure", "certificate", "submit", "copy", "attach"], ["technical", "specification", "capability", "requirement", "scope"], ["duration", "period", "completion", "months", "delivery", "timeline"],
  ["contact", "email", "phone", "officer", "helpdesk"], ["evaluation", "award", "criteria", "l1", "lowest", "score", "weightage", "qcbs"], ["certification", "iso", "cmmi", "bis", "nabl", "certified"],
];
export const stem = (w: string) => w.replace(/(?:ies)$/, "y").replace(/(?:ing|ed|es|s)$/, (m) => (w.length - m.length >= 4 ? "" : m));
export const tokens = (s: string) => (s.toLowerCase().match(/[a-z0-9]+(?:\.[0-9]+)?/g) ?? []).filter((t) => !STOP.has(t) && t.length > 1).map(stem);
const SYN = new Map<string, Set<string>>();
for (const g of GROUPS) for (const w of g) { const k = stem(w); if (!SYN.has(k)) SYN.set(k, new Set()); for (const o of g) SYN.get(k)!.add(stem(o)); }

/** BM25 over passages, with a small synonym list for tender vocabulary (EMD, earnest money, bid security, and so on). */
export function search(chunks: Chunk[], query: string, k = 6): Hit[] {
  const q = tokens(query); if (!q.length || !chunks.length) return [];
  const docs = chunks.map((c) => tokens(`${c.section ?? ""} ${c.text}`));
  const N = docs.length, avg = docs.reduce((a, d) => a + d.length, 0) / N || 1;
  const df = new Map<string, number>(); for (const d of docs) for (const t of new Set(d)) df.set(t, (df.get(t) ?? 0) + 1);
  const weights = new Map<string, number>(); for (const t of q) weights.set(t, 1);
  for (const t of q) for (const s of SYN.get(t) ?? []) if (!weights.has(s)) weights.set(s, 0.45);
  const k1 = 1.2, b = 0.75;
  const hits: Hit[] = chunks.map((chunk, i) => {
    const d = docs[i]; const tf = new Map<string, number>(); for (const t of d) tf.set(t, (tf.get(t) ?? 0) + 1);
    let score = 0;
    for (const [t, w] of weights) { const f = tf.get(t) ?? 0; if (!f) continue; const n = df.get(t) ?? 0; const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5)); score += w * idf * ((f * (k1 + 1)) / (f + k1 * (1 - b + (b * d.length) / avg))); }
    return { chunk, score };
  });
  return hits.filter((h) => h.score > 0).sort((a, b2) => b2.score - a.score).slice(0, k);
}
const GENERIC = new Set("bidder contractor tender bid required require requires mandatory applicable whether tell explain summari summarise summarize mean means happen happens work works seller supplier firm company".split(" ").map(stem));
/**
 * A passage counts as an answer source only when it covers most of what the question is about: more than half of the
 * distinctive query terms (or a synonym of them) must appear. Generic words like "contractor" or "required" do not count.
 */
export function relevant(hits: Hit[], query: string, min = 1.2): Hit[] {
  const q = [...new Set(tokens(query))].filter((t) => !GENERIC.has(t));
  if (!q.length) return [];
  return hits.filter((h) => {
    if (h.score < min) return false;
    const have = new Set(tokens(`${h.chunk.section ?? ""} ${h.chunk.text}`));
    const matched = q.filter((t) => have.has(t) || [...(SYN.get(t) ?? [])].some((s) => have.has(s))).length;
    return q.length === 1 ? matched === 1 : matched / q.length > 0.5;
  });
}
