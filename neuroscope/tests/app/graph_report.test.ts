import { beforeAll, describe, expect, it } from "vitest";
import { corpus as load } from "./helpers";
import type { Corpus } from "../../src/lib/shared/search";
import { Graph } from "../../src/lib/citations";
import { DEFAULT_LAYERS, addPapers, emptyModel, nodeSize, pid, seedInfluential, toCsv } from "../../src/lib/graphModel";
import { buildPaper, comparePair, cosine, type Paper } from "../../src/lib/compare";
import { auditReport, buildReport, reportMarkdown, type ReportOptions, type SectionId } from "../../src/lib/report";
import { pdfSafe } from "../../src/lib/reportExport";

let c: Corpus, g: Graph;
beforeAll(async () => { c = await load(); g = new Graph(c); }, 60000);

describe("citation graph", () => {
  it("citations are symmetric: if A cites B in the index, B lists A as cited-by", async () => {
    let checked = 0;
    for (let a = 0; a < 3000 && checked < 150; a += 7) { const refs = (await g.refs(a)).r; for (const b of refs.slice(0, 3)) { expect(await g.citedBy(b)).toContain(a); checked++; } }
    expect(checked).toBeGreaterThan(30);
  });
  it("edge totals match the manifest", async () => {
    let total = 0; const shard = c.manifest.shards.graph;
    for (let s = 0; s * shard < c.n; s++) { const t = await c.json<Record<string, { r: number[] }>>(`/data/graph/refs-${s}.json`); for (const v of Object.values(t)) total += v.r.length; }
    expect(total).toBe(c.manifest.counts.internalEdges);
  });
  it("expand never exceeds its cap and reports real edges", async () => {
    const seeds = await seedInfluential(c, 5); const r = await g.expand(seeds[0], 2, "both", 40);
    expect(r.nodes.size).toBeLessThanOrEqual(40); for (const [a, b] of r.edges) { expect(r.nodes.has(a)).toBe(true); expect(r.nodes.has(b)).toBe(true); }
  });
  it("PageRank is stored scaled by N (mean 1) and non-negative", async () => { const pr = await g.pagerank(); expect(pr.length).toBe(c.n); expect(pr.every(x => x >= 0 && Number.isFinite(x))).toBe(true); expect(pr.reduce((a, b) => a + b, 0) / c.n).toBeCloseTo(1, 2); });
});

describe("graph model", () => {
  it("respects the node cap and flags truncation", async () => { const m = await addPapers(c, emptyModel(), await seedInfluential(c, 60), DEFAULT_LAYERS, 25); expect([...m.nodes.values()].filter(n => n.kind === "paper").length).toBeLessThanOrEqual(25); expect(m.truncated).toBe(true); });
  it("every edge endpoint exists as a node, and only in-set citations appear", async () => {
    const m = await addPapers(c, emptyModel(), await seedInfluential(c, 80), { ...DEFAULT_LAYERS, similarity: true, authors: true, topics: true }, 400);
    for (const e of m.edges.values()) { expect(m.nodes.has(e.source)).toBe(true); expect(m.nodes.has(e.target)).toBe(true); }
    const cites = [...m.edges.values()].filter(e => e.kind === "cites"); for (const e of cites.slice(0, 40)) expect((await g.refs(Number(e.source.slice(1)))).r).toContain(Number(e.target.slice(1)));
  });
  it("attribute nodes are only created when shared by 2+ papers", async () => {
    const m = await addPapers(c, emptyModel(), await seedInfluential(c, 40), { ...DEFAULT_LAYERS, authors: true }, 400);
    const deg = new Map<string, number>(); for (const e of m.edges.values()) if (e.kind === "authored") deg.set(e.source, (deg.get(e.source) ?? 0) + 1);
    for (const n of m.nodes.values()) if (n.kind === "author") expect(deg.get(n.id) ?? [...m.edges.values()].filter(e => e.target === n.id).length).toBeGreaterThanOrEqual(2);
  });
  it("CSV export has a header and a row per node/edge, and node sizes are bounded", async () => {
    const m = await addPapers(c, emptyModel(), await seedInfluential(c, 10), DEFAULT_LAYERS, 100); const csv = toCsv(m);
    expect(csv.nodes.trim().split("\n").length).toBe(m.nodes.size + 1); expect(csv.edges.trim().split("\n").length).toBe(m.edges.size + 1);
    expect(nodeSize(null)).toBeGreaterThanOrEqual(8); expect(nodeSize(10 ** 9)).toBeLessThanOrEqual(38); expect(pid(5)).toBe("p5");
  });
});

async function paper(i: number): Promise<Paper> { const [card, detail, r, cb] = await Promise.all([c.card(i), c.detail(i), g.refs(i), g.citedBy(i)]); return buildPaper(card!, detail!, r.r, cb, c.manifest.types, c.manifest.sources); }
const opts = (over: Partial<ReportOptions> = {}): ReportOptions => ({ title: "T", author: "", note: "", sections: { scope: true, papers: true, reported: true, comparison: true, disagreements: true, caveats: true } as Record<SectionId, boolean>, indexBuilt: c.manifest.retrieved, indexWorks: c.n, types: c.manifest.types, sources: c.manifest.sources, ...over });

describe("compare and report", () => {
  it("cosine basics", () => { expect(cosine(new Float32Array([1, 0]), new Float32Array([1, 0]))).toBeCloseTo(1); expect(cosine(new Float32Array([1, 0]), new Float32Array([0, 1]))).toBeCloseTo(0); });
  it("never uses the word 'contradict' for a pair", async () => {
    const ps = await Promise.all([10, 500, 1200, 3000].map(paper)); const pairs = []; for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) pairs.push(comparePair(ps[i], ps[j], null));
    expect(JSON.stringify(pairs)).not.toMatch(/contradict/i);
  });
  it("a report built from real papers passes its own traceability audit", async () => {
    const ps = await Promise.all([10, 500, 1200, 3000, 7000].map(paper)); const pairs = []; for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) pairs.push(comparePair(ps[i], ps[j], null));
    const r = buildReport(ps, pairs, opts()); const a = auditReport(r, ps);
    expect(a.ok).toBe(true); expect(a.citations).toBeGreaterThan(10); expect(r.references).toHaveLength(5); expect(reportMarkdown(r)).toContain("References");
  });
  it("the audit catches a fabricated quote and a dangling citation", async () => {
    const ps = await Promise.all([10, 500].map(paper)); const r = buildReport(ps, [], opts());
    const bad = structuredClone(r); bad.sections[1].blocks.push({ t: "quote", cite: 1, label: "Finding", text: "This sentence does not appear in any abstract anywhere at all." }, { t: "p", inl: ["claim", { cite: 99 }] });
    const a = auditReport(bad, ps); expect(a.ok).toBe(false); expect(a.unresolved).toContain(99); expect(a.quotesNotVerbatim.length).toBeGreaterThan(0);
  });
  it("sections can be switched off", async () => { const ps = [await paper(10)]; const r = buildReport(ps, [], opts({ sections: { scope: true, papers: false, reported: false, comparison: false, disagreements: false, caveats: false } as Record<SectionId, boolean> })); expect(r.sections).toHaveLength(1); });
});

describe("pdfSafe", () => {
  it("transliterates symbols outside Latin-1 and keeps accents jsPDF can show", () => {
    expect(pdfSafe("α ≥ 0.05 – “quoted”")).not.toMatch(/[^\x00-\xff]/); expect(pdfSafe("Müller café")).toBe("Müller café"); expect(pdfSafe("a→b")).toBe("a->b");
  });
  it("never throws on odd input", () => { expect(() => pdfSafe("😀 中文 \u0000 é")).not.toThrow(); });
});
