import { analyzeAbstract, polarity, type Analysis } from "./shared/analysis";
import { tokenize } from "./shared/text";
import type { Card, Detail } from "./shared/types";

export interface Paper { card: Card; detail: Detail; analysis: Analysis; refs: number[]; citedBy: number[] }
export interface PairReport {
  a: number; b: number; similarity: number | null; sharedTopics: string[]; sharedKeywords: string[]; sharedAuthors: string[]; sharedRefs: number[];
  directCitation: "a cites b" | "b cites a" | "both" | "none";
  topicallyClose: boolean; possibleDisagreements: { aSentence: string; bSentence: string; aPolarity: string; bPolarity: string; shared: string[] }[]; verdict: string;
}
const GENERIC = new Set(["result", "show", "studi", "paper", "analysi", "approach", "method", "propos", "present", "found", "find", "signific", "effect", "increas", "reduc", "improv", "higher", "lower", "model", "data", "work", "demonstr", "provid", "also", "using", "base"]);

export function buildPaper(card: Card, detail: Detail, refs: number[], citedBy: number[], types: string[], sources: string[]): Paper {
  return { card, detail, refs, citedBy, analysis: analyzeAbstract(detail.ab, { type: types[card.ty], venue: card.v, source: sources[card.s] }) };
}
const findings = (p: Paper) => p.analysis.sections.find(s => s.key === "findings")?.extracts.map(e => e.sentence) ?? [];

/** Conservative comparison. A "possible disagreement" needs topical closeness AND opposite polarity AND at least two shared content words. It is a prompt to read both papers, never a verdict. */
export function comparePair(a: Paper, b: Paper, sim: number | null): PairReport {
  const inter = <T,>(x: T[], y: T[]) => x.filter(v => y.includes(v));
  const sharedTopics = inter(a.detail.tp, b.detail.tp), sharedKeywords = inter(a.detail.kw.map(k => k.toLowerCase()), b.detail.kw.map(k => k.toLowerCase()));
  const an = new Set(a.detail.au.map(x => x[0].toLowerCase())); const sharedAuthors = b.detail.au.map(x => x[0]).filter(n => an.has(n.toLowerCase()));
  const sharedRefs = inter(a.refs, b.refs);
  const ab = a.refs.includes(b.card.i), ba = b.refs.includes(a.card.i);
  const topicallyClose = (sim !== null && sim >= 0.5) || sharedTopics.length >= 1 || sharedKeywords.length >= 2;
  const dis: PairReport["possibleDisagreements"] = [];
  if (topicallyClose) for (const sa of findings(a)) for (const sb of findings(b)) {
    const pa = polarity(sa), pb = polarity(sb); if (!pa || !pb || pa === pb) continue;
    const ta = new Set(tokenize(sa).filter(t => t.length >= 4 && !GENERIC.has(t))); const shared = [...new Set(tokenize(sb).filter(t => t.length >= 4 && !GENERIC.has(t) && ta.has(t)))];
    if (shared.length >= 2) dis.push({ aSentence: sa, bSentence: sb, aPolarity: pa, bPolarity: pb, shared });
  }
  const verdict = dis.length ? "The findings sentences point in opposite directions on shared terms. This may reflect a real disagreement, or different populations, methods or definitions. Read both papers before concluding anything."
    : !topicallyClose ? "These papers are not clearly about the same question, so comparing their findings directly would be misleading."
    : "No opposing findings were detected in the abstracts. This does not show that the papers agree: abstracts are short and often omit caveats.";
  return { a: a.card.i, b: b.card.i, similarity: sim, sharedTopics, sharedKeywords, sharedAuthors, sharedRefs, directCitation: ab && ba ? "both" : ab ? "a cites b" : ba ? "b cites a" : "none", topicallyClose, possibleDisagreements: dis.slice(0, 3), verdict };
}
export function cosine(a: Float32Array, b: Float32Array): number { let d = 0, na = 0, nb = 0; for (let i = 0; i < a.length; i++) { d += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; } return na && nb ? d / Math.sqrt(na * nb) : 0; }
