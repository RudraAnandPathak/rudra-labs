import { beforeAll, describe, expect, it } from "vitest";
import { corpus as load } from "./helpers";
import type { Corpus } from "../../src/lib/shared/search";
import { normalizeDoi } from "../../src/lib/shared/search";

let c: Corpus;
beforeAll(async () => { c = await load(); await c.loadLsa(); }, 60000);

describe("released index", () => {
  it("manifest counts agree with the data", () => { expect(c.n).toBe(c.manifest.counts.works); expect(c.dl.length).toBe(c.n); expect(Object.values(c.manifest.counts.bySource).reduce((a, b) => a + b, 0)).toBe(c.n); });
});

describe("keyword search (BM25)", () => {
  it("finds on-topic papers and explains why", async () => {
    const r = await c.search({ q: "gravitational waves", mode: "keyword" });
    expect(r.total).toBeGreaterThan(5); expect(r.hits[0].why.terms.length).toBeGreaterThan(0);
    const top = r.hits.slice(0, 10).map(h => (h.card.t + " ").toLowerCase());
    expect(top.filter(t => t.includes("gravitational")).length).toBeGreaterThanOrEqual(6);
  });
  it("scores are non-increasing for relevance sort", async () => { const r = await c.search({ q: "protein structure prediction", mode: "keyword", pageSize: 30 }); for (let i = 1; i < r.hits.length; i++) expect(r.hits[i].score).toBeLessThanOrEqual(r.hits[i - 1].score + 1e-9); });
  it("AND is stricter than OR", async () => { const a = await c.search({ q: "graphene thermal", operator: "and", mode: "keyword" }), o = await c.search({ q: "graphene thermal", operator: "or", mode: "keyword" }); expect(a.total).toBeLessThanOrEqual(o.total); });
  it("reports unknown terms rather than silently ignoring them", async () => { const r = await c.search({ q: "zxqvwk gravitational", mode: "keyword", operator: "or" }); expect(r.unknownTerms).toContain("zxqvwk"); });
  it("returns nothing, not errors, for gibberish and empty input", async () => { expect((await c.search({ q: "zxqvwk qjxzv", mode: "keyword" })).total).toBe(0); const browse = await c.search({ q: "   ", mode: "keyword", filters: { yearFrom: 2024, yearTo: 2024 } }); expect(browse.queryTerms).toEqual([]); for (const h of browse.hits) expect(h.card.y).toBe(2024); });
  it("handles hostile input as plain text", async () => { const r = await c.search({ q: "<script>alert(1)</script> ' OR 1=1 --", mode: "keyword" }); expect(Array.isArray(r.hits)).toBe(true); });
});

describe("filters, sorting and pagination", () => {
  it("year and citation filters are respected", async () => { const r = await c.search({ q: "neural network", mode: "keyword", filters: { yearFrom: 2018, yearTo: 2020, minCitations: 50 }, pageSize: 50 }); expect(r.hits.length).toBeGreaterThan(0); for (const h of r.hits) { expect(h.card.y).toBeGreaterThanOrEqual(2018); expect(h.card.y).toBeLessThanOrEqual(2020); expect(h.card.c ?? 0).toBeGreaterThanOrEqual(50); } });
  it("sorts by citations", async () => { const r = await c.search({ q: "deep learning", mode: "keyword", sort: "citations", pageSize: 20 }); for (let i = 1; i < r.hits.length; i++) expect(r.hits[i].card.c ?? 0).toBeLessThanOrEqual(r.hits[i - 1].card.c ?? 0); });
  it("pages do not overlap", async () => { const p1 = await c.search({ q: "climate", mode: "keyword", page: 1, pageSize: 10 }), p2 = await c.search({ q: "climate", mode: "keyword", page: 2, pageSize: 10 }); const a = new Set(p1.hits.map(h => h.id)); expect(p2.hits.some(h => a.has(h.id))).toBe(false); expect(p1.total).toBe(p2.total); });
});

describe("semantic and hybrid", () => {
  it("semantic search is labelled and returns related vocabulary", async () => { const r = await c.search({ q: "CRISPR gene editing off-target", mode: "semantic" }); expect(r.effectiveMode).toBe("semantic"); expect(r.hits.length).toBeGreaterThan(0); expect(r.hits[0].why.semantic).not.toBeNull(); });
  it("hybrid carries both ranks in its explanation", async () => { const r = await c.search({ q: "black hole mergers", mode: "hybrid" }); const h = r.hits[0]; expect(h.why.fused).not.toBeNull(); expect(h.why.keywordRank !== null || h.why.semanticRank !== null).toBe(true); });
});

describe("DOI lookup", () => {
  it("normalises DOIs", () => { expect(normalizeDoi("https://doi.org/10.1038/NATURE14539")).toBe("10.1038/nature14539"); expect(normalizeDoi("graphene")).toBeNull(); });
  it("an indexed paper is found by its own DOI and an absent DOI returns nothing", async () => {
    const doi = (await c.card(500))!.doi;
    expect(doi).toBeTruthy(); if (doi) { const r = await c.search({ q: doi, field: "doi" }); expect(r.hits[0]?.id).toBe(500); }
    const miss = await c.search({ q: "10.0000/definitely-not-real", field: "doi" }); expect(miss.total).toBe(0); expect(miss.notice).toMatch(/No indexed record/);
  });
});
