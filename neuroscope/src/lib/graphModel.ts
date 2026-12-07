import type { Corpus } from "./shared/search";
import { Graph } from "./citations";
import { fnv1a } from "./shared/text";
import type { Card, Detail } from "./shared/types";

export type NodeKind = "paper" | "author" | "institution" | "topic";
export type EdgeKind = "cites" | "similar" | "authored" | "affiliated" | "topic";
export interface GNode { id: string; kind: NodeKind; label: string; doc?: number; year?: number; cites?: number | null; disc?: number; ref?: string; size?: number }
export interface GEdge { id: string; source: string; target: string; kind: EdgeKind; weight?: number }
export interface Layers { citations: boolean; similarity: boolean; authors: boolean; institutions: boolean; topics: boolean }
export const DEFAULT_LAYERS: Layers = { citations: true, similarity: false, authors: false, institutions: false, topics: false };
export interface Model { nodes: Map<string, GNode>; edges: Map<string, GEdge>; truncated: boolean }
export const pid = (i: number) => `p${i}`;
export const emptyModel = (): Model => ({ nodes: new Map(), edges: new Map(), truncated: false });

const SIM_MIN = 0.55, SIM_PER_NODE = 3;

/** Add the given papers (and every in-index citation among them) to the model, then the optional layers. Never exceeds `cap` nodes. */
export async function addPapers(corpus: Corpus, m: Model, papers: number[], layers: Layers, cap: number): Promise<Model> {
  const g = new Graph(corpus);
  const need = papers.filter(i => !m.nodes.has(pid(i)));
  const room = Math.max(0, cap - m.nodes.size);
  if (need.length > room) m.truncated = true;
  const take = need.slice(0, room);
  const cards = await corpus.cards(take);
  for (const i of take) { const c = cards.get(i); if (c) m.nodes.set(pid(i), paperNode(c)); }
  const all = [...m.nodes.values()].filter(n => n.kind === "paper").map(n => n.doc!);
  const inSet = new Set(all);
  if (layers.citations) await Promise.all(all.map(async i => {
    const r = (await g.refs(i)).r;
    for (const j of r) if (inSet.has(j)) { const id = `c${i}>${j}`; if (!m.edges.has(id)) m.edges.set(id, { id, source: pid(i), target: pid(j), kind: "cites" }); }
  }));
  if (layers.similarity) await Promise.all(all.map(async i => {
    const s = (await g.similar(i)).filter(x => x.score >= SIM_MIN && inSet.has(x.id)).slice(0, SIM_PER_NODE);
    for (const x of s) { const [a, b] = i < x.id ? [i, x.id] : [x.id, i]; const id = `s${a}~${b}`; if (!m.edges.has(id)) m.edges.set(id, { id, source: pid(a), target: pid(b), kind: "similar", weight: x.score }); }
  }));
  if (layers.authors || layers.institutions || layers.topics) await addAttributes(corpus, m, all, layers, cap);
  return m;
}

async function addAttributes(corpus: Corpus, m: Model, papers: number[], layers: Layers, cap: number) {
  const details = new Map<number, Detail>();
  for (const i of papers) { const d = await corpus.detail(i); if (d) details.set(i, d); }
  const meta = layers.institutions ? await corpus.json<[string, string, string][]>("/data/meta-institutions.json") : [];
  const count = new Map<string, { n: GNode; papers: number[]; kind: EdgeKind }>();
  const bump = (key: string, node: GNode, p: number, kind: EdgeKind) => { const e = count.get(key) ?? { n: node, papers: [], kind }; e.papers.push(p); count.set(key, e); };
  for (const [i, d] of details) {
    if (layers.authors) for (const a of d.au.slice(0, 6)) if (a[1]) bump("a:" + a[1], { id: "a:" + a[1], kind: "author", label: a[0], ref: a[1] }, i, "authored");
    if (layers.institutions) for (const a of d.au.slice(0, 6)) for (const ix of a[2]) { const mi = meta[ix]; if (mi) bump("i:" + mi[0], { id: "i:" + mi[0], kind: "institution", label: mi[1], ref: mi[0] }, i, "affiliated"); }
    if (layers.topics) for (const t of d.tp) bump("t:" + t, { id: "t:" + t, kind: "topic", label: t, ref: t }, i, "topic");
  }
  // Only attributes shared by at least two papers add structure; singletons would just bloat the picture.
  const minShared = papers.length > 60 ? 3 : 2;
  const keep = [...count.entries()].filter(([, v]) => new Set(v.papers).size >= minShared).sort((a, b) => b[1].papers.length - a[1].papers.length);
  for (const [key, v] of keep) {
    if (!m.nodes.has(key)) { if (m.nodes.size >= cap) { m.truncated = true; break; } m.nodes.set(key, v.n); }
    for (const p of new Set(v.papers)) { const id = `${v.kind[0]}${key}>${p}`; if (!m.edges.has(id)) m.edges.set(id, { id, source: key, target: pid(p), kind: v.kind }); }
  }
}

export function paperNode(c: Card): GNode {
  const label = c.t.length > 70 ? c.t.slice(0, 67) + "…" : c.t;
  return { id: pid(c.i), kind: "paper", label, doc: c.i, year: c.y, cites: c.c, disc: c.k, size: nodeSize(c.c) };
}
export function nodeSize(c: number | null): number { return Math.max(8, Math.min(38, 8 + Math.log10(Math.max(0, c ?? 0) + 1) * 5.2)); }

/** Papers connected to a non-paper node (author, institution, topic), most cited first. */
export async function papersOf(corpus: Corpus, n: GNode, limit = 12): Promise<number[]> {
  if (n.kind === "paper" || !n.ref) return [];
  const prefix = n.kind === "author" ? "author" : n.kind === "institution" ? "inst" : "topic";
  const t = await corpus.json<Record<string, unknown>>(`/data/graph/${prefix}-${fnv1a(n.ref) % 32}.json`);
  const v = t[n.ref]; if (!v) return [];
  const ids: number[] = Array.isArray(v) ? (v as number[]) : [...((v as { d: number[] }).d)];
  const uniq = [...new Set(ids)];
  const a = corpus.attrs; return uniq.sort((x, y) => (a.cites[y] ?? 0) - (a.cites[x] ?? 0)).slice(0, limit);
}

/** Starting sets for the page. */
export async function seedInfluential(corpus: Corpus, k: number, disc?: number): Promise<number[]> {
  const pr = await new Graph(corpus).pagerank();
  const idx = pr.map((v, i) => [v, i] as const).filter(([, i]) => disc === undefined || corpus.attrs.disc[i] === disc);
  return idx.sort((a, b) => b[0] - a[0]).slice(0, k).map(x => x[1]);
}

export function toCsv(m: Model): { nodes: string; edges: string } {
  const q = (s: string) => `"${String(s).replace(/"/g, '""')}"`;
  return {
    nodes: ["id,kind,label,paper_index_id,year,citations", ...[...m.nodes.values()].map(n => [n.id, n.kind, q(n.label), n.doc ?? "", n.year ?? "", n.cites ?? ""].join(","))].join("\n"),
    edges: ["source,target,kind,weight", ...[...m.edges.values()].map(e => [e.source, e.target, e.kind, e.weight ?? ""].join(","))].join("\n"),
  };
}
/** Plain-language description of what each relation means. Used in the legend and in exports. */
export const EDGE_MEANING: Record<EdgeKind, string> = {
  cites: "Citation: the source paper lists the target paper in its references (direction citing → cited).",
  similar: "Semantic similarity: the two papers use similar vocabulary (LSA cosine ≥ 0.55). This is NOT a citation.",
  authored: "Authorship: the author is listed on the paper.", affiliated: "Affiliation: an author of the paper lists this institution.", topic: "Topic label assigned to the paper by the data provider.",
};
