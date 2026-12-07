import type { Corpus, Filters } from "./shared/search";
import { sentences, tokenize } from "./shared/text";
import { analyzeAbstract } from "./shared/analysis";
import type { EvidenceItem } from "./shared/validation";

export interface Evidence extends EvidenceItem { n: number; discipline: string; passage: string }
export interface Answer { question: string; mode: "model" | "retrieval" | "none"; text: string; model?: string; notice?: string; evidence: Evidence[]; at: string }

const GENERIC_Q = new Set(["what", "which", "who", "how", "does", "do", "is", "are", "the", "of", "in", "and", "about", "evidence", "studies", "research", "papers", "say", "tell", "me", "can", "show", "know"]);

/** Retrieve evidence from the static index. Runs in the browser; nothing about the question is stored. */
export async function retrieve(corpus: Corpus, question: string, filters: Filters = {}, k = 6): Promise<{ evidence: Evidence[]; unknown: string[] }> {
  const r = await corpus.search({ q: question, mode: "hybrid", pageSize: k * 2, filters });
  const meaningful = r.queryTerms.filter(t => !GENERIC_Q.has(t));
  if (!r.hits.length || (meaningful.length && r.unknownTerms.length >= meaningful.length)) return { evidence: [], unknown: r.unknownTerms };
  const qTerms = new Set(tokenize(question));
  const out: Evidence[] = [];
  for (const h of r.hits) {
    if (out.length >= k) break;
    const d = await corpus.detail(h.id); if (!d) continue;
    const a = analyzeAbstract(d.ab, { type: corpus.manifest.types[h.card.ty], venue: h.card.v, source: corpus.manifest.sources[h.card.s] });
    out.push({ n: out.length + 1, id: h.id, title: h.card.t, authors: h.card.a.slice(0, 3).join(", ") + (h.card.n > 3 ? " et al." : ""), year: h.card.y, venue: h.card.v, doi: h.card.doi, kind: a.evidence.kind,
      text: d.ab.slice(0, 1400), discipline: corpus.manifest.disciplines[h.card.k]?.label ?? "", passage: bestPassage(d.ab, qTerms) });
  }
  return { evidence: out, unknown: r.unknownTerms };
}

/** The abstract sentence that shares the most query terms. Quoted verbatim, so it can be checked. */
export function bestPassage(abstract: string, q: Set<string>): string {
  const ss = sentences(abstract); if (!ss.length) return "";
  let best = ss[0], bs = -1;
  ss.forEach((s, i) => { const t = new Set(tokenize(s)); let sc = 0; q.forEach(x => { if (t.has(x)) sc++; }); sc += i === ss.length - 1 ? 0.2 : 0; if (sc > bs) { bs = sc; best = s; } });
  return best.length > 420 ? best.slice(0, 417) + "…" : best;
}

/** Answer built without any language model: the most relevant verbatim sentence from each retrieved paper, with citations. */
export function extractiveAnswer(ev: Evidence[]): string {
  return ev.slice(0, 4).map(e => `${e.passage} [${e.n}]`).join(" ");
}

export async function ask(corpus: Corpus, question: string, filters: Filters = {}): Promise<Answer> {
  const at = new Date().toISOString(); const { evidence } = await retrieve(corpus, question, filters);
  if (!evidence.length) return { question, mode: "none", text: "The index has no papers that match this question closely enough to answer from. Try different or more specific terms, or loosen the filters. NeuroScope will not answer from general knowledge.", evidence: [], at };
  try {
    const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 35000);
    const res = await fetch("/api/assistant", { method: "POST", headers: { "content-type": "application/json" }, signal: ctrl.signal, body: JSON.stringify({ question, evidence: evidence.map(e => ({ id: e.id, title: e.title, authors: e.authors, year: e.year, venue: e.venue, doi: e.doi, kind: e.kind, text: e.text })) }) }).finally(() => clearTimeout(t));
    const ct = res.headers.get("content-type") ?? "";
    if (!res.ok || !ct.includes("json")) { const msg = ct.includes("json") ? ((await res.json()) as { error?: string }).error : undefined; return { question, mode: "retrieval", text: extractiveAnswer(evidence), notice: msg ?? "The assistant service is not reachable, so the most relevant passages are shown directly.", evidence, at }; }
    const d = (await res.json()) as { mode: "model" | "retrieval"; answer?: string; model?: string; notice?: string };
    if (d.mode === "model" && d.answer) return { question, mode: "model", text: d.answer, model: d.model, evidence, at };
    return { question, mode: "retrieval", text: extractiveAnswer(evidence), notice: d.notice, evidence, at };
  } catch { return { question, mode: "retrieval", text: extractiveAnswer(evidence), notice: "The assistant service did not respond, so the most relevant passages are shown directly.", evidence, at }; }
}
