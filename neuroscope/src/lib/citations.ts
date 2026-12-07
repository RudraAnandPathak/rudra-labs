import type { Corpus } from "./shared/search";
import type { Card, ExternalWork, RefsEntry } from "./shared/types";

/** Access to the in-index citation graph. Direction is always citing -> cited. All data comes from sharded static JSON. */
export class Graph {
  constructor(private c: Corpus) {}
  private shard(id: number) { return Math.floor(id / this.c.manifest.shards.graph); }
  async refs(id: number): Promise<RefsEntry> {
    const t = await this.c.json<Record<string, RefsEntry>>(`/data/graph/refs-${this.shard(id)}.json`);
    return t[String(id)] ?? { r: [], x: 0, e: [] };
  }
  /** Works in the index that cite `id`. */
  async citedBy(id: number): Promise<number[]> {
    const t = await this.c.json<Record<string, number[]>>(`/data/graph/cites-${this.shard(id)}.json`);
    return t[String(id)] ?? [];
  }
  /** Semantic neighbours (LSA cosine, 0..1). Not citations. */
  async similar(id: number): Promise<{ id: number; score: number }[]> {
    const t = await this.c.json<Record<string, [number, number][]>>(`/data/graph/sim-${this.shard(id)}.json`);
    return (t[String(id)] ?? []).map(([i, s]) => ({ id: i, score: s / 1000 }));
  }
  external(): Promise<Record<string, [string, number | null, string | null, number | null]>> { return this.c.json(`/data/graph/external.json`); }
  async externalWork(oa: string): Promise<ExternalWork | null> {
    const e = (await this.external())[oa]; return e ? { t: e[0], y: e[1], d: e[2], c: e[3] } : null;
  }
  async pagerank(): Promise<number[]> { return (await this.c.json<{ pr: number[] }>(`/data/graph/influence.json`)).pr; }

  /** Breadth-first expansion over the in-index graph. `dir`: refs = papers it cites, cites = papers citing it. */
  async expand(root: number, depth: number, dir: "refs" | "cites" | "both", cap = 400): Promise<{ nodes: Map<number, number>; edges: [number, number][] }> {
    const nodes = new Map<number, number>([[root, 0]]); const edges: [number, number][] = []; const seen = new Set<string>();
    let frontier = [root];
    for (let d = 1; d <= depth && nodes.size < cap; d++) {
      const next: number[] = [];
      for (const n of frontier) {
        const out: number[] = dir !== "cites" ? (await this.refs(n)).r : [];
        const inn: number[] = dir !== "refs" ? await this.citedBy(n) : [];
        for (const m of out) { const k = `${n}>${m}`; if (!seen.has(k)) { seen.add(k); edges.push([n, m]); } if (!nodes.has(m) && nodes.size < cap) { nodes.set(m, d); next.push(m); } }
        for (const m of inn) { const k = `${m}>${n}`; if (!seen.has(k)) { seen.add(k); edges.push([m, n]); } if (!nodes.has(m) && nodes.size < cap) { nodes.set(m, d); next.push(m); } }
      }
      frontier = next;
    }
    const keep = edges.filter(([a, b]) => nodes.has(a) && nodes.has(b));
    return { nodes, edges: keep };
  }

  /** Longest citation chain (in generations) reachable from `root` following references, capped. A chain is a lineage, not a measure of importance. */
  async lineage(root: number, maxDepth = 6): Promise<number[][]> {
    const best: number[][] = [];
    const walk = async (path: number[]) => {
      if (path.length > maxDepth) return;
      const r = (await this.refs(path[path.length - 1])).r.filter(x => !path.includes(x));
      if (!r.length) { best.push(path); return; }
      const cards = await this.c.cards(r);
      const next = r.map(i => cards.get(i)!).filter(Boolean).sort((a, b) => (a.y - b.y) || ((b.c ?? 0) - (a.c ?? 0)))[0];
      if (!next) { best.push(path); return; }
      await walk([...path, next.i]);
    };
    await walk([root]); return best;
  }
}
export function cardsToCsv(cards: Card[]): string {
  const q = (s: string) => `"${String(s).replace(/"/g, '""')}"`;
  return ["id,title,year,venue,doi,citations", ...cards.map(c => [c.i, q(c.t), c.y, q(c.v), c.doi ?? "", c.c ?? ""].join(","))].join("\n");
}
