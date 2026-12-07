import { describe, expect, it } from "vitest";
import { dataset, ix } from "../helpers";

const EXCLUDED = ["epfl", "sydney", "kings-college-london", "edinburgh"];
const names = (id: string) => (ix.universityById.get(id)?.name ?? "").toLowerCase();

describe("featured collection and university profiles", () => {
  it("features only existing universities, with unique positions", () => {
    const f = dataset.featured ?? [];
    expect(f.length).toBeGreaterThan(0);
    expect(new Set(f.map((e) => e.position)).size).toBe(f.length);
    for (const e of f) expect(ix.universityById.has(e.universityId), e.universityId).toBe(true);
  });
  it("never features EPFL, Sydney, King's College London or Edinburgh", () => {
    for (const e of dataset.featured ?? []) {
      expect(EXCLUDED).not.toContain(e.universityId);
      expect(names(e.universityId)).not.toMatch(/polytechnique f.d.rale de lausanne|university of sydney|king's college london|university of edinburgh/);
    }
  });
  it("resolves every profile fact, programme detail, campus place and rate to a source", () => {
    for (const f of dataset.facts ?? []) { expect(ix.sourceById.has(f.sourceId), f.id).toBe(true); expect(ix.universityById.has(f.universityId), f.id).toBe(true); }
    for (const d of dataset.programDetails ?? []) { expect(ix.sourceById.has(d.sourceId), d.programId).toBe(true); expect(dataset.programs.some((p) => p.id === d.programId), d.programId).toBe(true); }
    for (const p of dataset.campusPlaces ?? []) expect(ix.sourceById.has(p.sourceId), p.id).toBe(true);
    for (const r of dataset.rates ?? []) { expect(ix.sourceById.has(r.sourceId), r.id).toBe(true); expect(r.rate).toBeGreaterThan(0); expect(r.asOf).toMatch(/^\d{4}-\d{2}-\d{2}$/); }
  });
  it("keeps one fact per university, programme, category, title and academic year, and history across years", () => {
    const keys = (dataset.facts ?? []).map((f) => [f.universityId, f.programId ?? "", f.category, f.title, f.academicYear ?? ""].join("|"));
    expect(new Set(keys).size).toBe(keys.length);
    const rates = (dataset.facts ?? []).filter((f) => f.category === "accommodation" && /Hall monthly rates/.test(f.title));
    expect(new Set(rates.map((f) => f.academicYear)).size).toBeGreaterThan(1);
  });
  it("lists DSAI courses only as printed by NTU: every course has a code, a cohort year and a source", () => {
    const d = (dataset.programDetails ?? []).find((x) => x.programId === "pg-ntu-dsai");
    expect(d?.curriculum?.length).toBeGreaterThan(0);
    expect(d?.academicYear).toBeTruthy();
    for (const b of d!.curriculum!) for (const m of b.modules) { expect(m.code, b.label).toMatch(/^[A-Z]{2}\d{4}$/); expect(typeof m.au).toBe("number"); }
    expect(ix.sourceById.get("ntu-dsai-curr-ay2025")?.academicYear).toBe("AY2025-26");
  });
  it("does not invent curricula for NTU programmes NTU has not been read for", () => {
    for (const id of ["pg-ntu-cs", "pg-ntu-ai-society"]) expect((dataset.programDetails ?? []).find((x) => x.programId === id)?.curriculum).toBeNull();
  });
  it("derives the SGD to INR rate from the two ECB rates it cites", () => {
    const r = Object.fromEntries((dataset.rates ?? []).map((x) => [x.id, x]));
    expect(r["fx-sgd-inr"].rate).toBeCloseTo(r["fx-eur-inr"].rate / r["fx-eur-sgd"].rate, 3);
    expect(r["fx-sgd-inr"].asOf).toBe(r["fx-eur-inr"].asOf);
  });
  it("marks partially read pages as partially verified", () => {
    for (const id of ["ntu-adm-general", "ntu-fees", "ntu-dsai"]) expect(ix.sourceById.get(id)?.verificationStatus).toBe("partially_verified");
  });
});
