import { describe, expect, it } from "vitest";
import { dataset, ix } from "../helpers";

describe("dataset integrity (sourcing rules)", () => {
  it("gives every source an https URL, a real verification date, a kind and a confidence", () => {
    for (const s of dataset.sources) { expect(s.url, s.id).toMatch(/^https:\/\//); expect(s.verifiedOn, s.id).toMatch(/^\d{4}-\d{2}-\d{2}$/); expect(["official", "reference"]).toContain(s.kind); expect(["high", "medium", "low"]).toContain(s.confidence); expect(new Date(s.verifiedOn).getTime()).toBeLessThanOrEqual(Date.now()); }
  });
  it("resolves every fact to a known source and university", () => {
    for (const [name, rows] of [["programs", dataset.programs], ["tuition", dataset.tuition], ["requirements", dataset.requirements], ["deadlines", dataset.deadlines]] as const)
      for (const r of rows as any[]) { expect(ix.sourceById.has(r.sourceId), `${name}:${r.id}`).toBe(true); if (r.universityId) expect(ix.universityById.has(r.universityId), `${name}:${r.id}`).toBe(true); }
    for (const s of dataset.scholarships) { expect(ix.sourceById.has(s.sourceId)).toBe(true); if (s.universityId) expect(ix.universityById.has(s.universityId)).toBe(true); }
    for (const u of dataset.universities) expect(ix.sourceById.has(u.baseSourceId)).toBe(true);
  });
  it("has unique ids everywhere", () => { for (const rows of [dataset.universities, dataset.programs, dataset.tuition, dataset.requirements, dataset.deadlines, dataset.scholarships, dataset.sources] as { id: string }[][]) expect(new Set(rows.map((r) => r.id)).size).toBe(rows.length); });
  it("only treats official pages as the source of tuition, requirements, deadlines and scholarship terms", () => {
    for (const r of [...dataset.tuition, ...dataset.requirements, ...dataset.deadlines, ...dataset.scholarships]) expect(ix.sourceById.get(r.sourceId)!.kind, r.id).toBe("official");
  });
  it("uses reference (Wikidata) sources only for base facts", () => { for (const u of dataset.universities) expect(ix.sourceById.get(u.baseSourceId)!.kind).toBe("reference"); });
  it("keeps tuition ranges ordered and in valid currencies", () => { for (const t of dataset.tuition) { expect(t.currency).toMatch(/^[A-Z]{3}$/); if (t.amountMin !== null && t.amountMax !== null) expect(t.amountMin).toBeLessThanOrEqual(t.amountMax); } });
  it("never records a fully funded scholarship without stating what it covers", () => { for (const s of dataset.scholarships.filter((x) => x.fundingType === "full")) { expect(s.tuitionCoverage, s.id).toBeTruthy(); expect(s.livingAllowance, s.id).toBeTruthy(); } });
  it("keeps unknown values as null rather than placeholder text", () => {
    for (const u of dataset.universities) { expect(u.campus).toBeNull(); if (u.type !== null) expect(["public", "private"]).toContain(u.type); }
    expect(JSON.stringify(dataset)).not.toMatch(/\bTBD\b|\blorem\b|\bN\/A\b|\bunknown\b/i);
  });
  it("contains no ranking or invented-statistic fields", () => { expect(JSON.stringify(dataset)).not.toMatch(/"(rank|acceptanceRate|acceptance_rate|admitRate)":/i); });
  it("marks recurring deadlines (no year) explicitly and dated ones with a valid ISO date", () => { for (const d of dataset.deadlines) { if (d.dateIso) expect(Number.isNaN(Date.parse(d.dateIso))).toBe(false); else expect(d.recurringMd, d.id).toMatch(/^\d{2}-\d{2}$/); } });
  it("flags subject areas as derived", () => { for (const p of dataset.programs) { expect(p.subjectDerived).toBe(true); if (p.subjectArea) expect(dataset.meta.subjectAreas).toContain(p.subjectArea); } });
  it("has plausible coordinates and founding years where present", () => { for (const u of dataset.universities) { if (u.lat !== null) { expect(Math.abs(u.lat!)).toBeLessThanOrEqual(90); expect(Math.abs(u.lng!)).toBeLessThanOrEqual(180); } if (u.established) expect(u.established).toBeGreaterThan(900); } });
  it("reports counts that match the arrays", () => { const c = dataset.meta.counts; expect(c.universities).toBe(dataset.universities.length); expect(c.programs).toBe(dataset.programs.length); expect(c.scholarships).toBe(dataset.scholarships.length); expect(c.sources).toBe(dataset.sources.length); });
});
