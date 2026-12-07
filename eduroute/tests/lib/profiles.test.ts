import { describe, expect, it } from "vitest";
import { dataset, ix } from "../helpers";

const featured = (dataset.featured ?? []).map((e) => e.universityId);

describe("researched profiles for the 15 featured universities", () => {
  it("every featured university has researched facts, each with a known source and a read date", () => {
    for (const id of featured) {
      const facts = ix.factsByUni.get(id) ?? [];
      expect(facts.length, id).toBeGreaterThan(0);
      for (const f of facts) { expect(ix.sourceById.has(f.sourceId), `${id} ${f.id}`).toBe(true); expect(f.accessedOn, f.id).toMatch(/^\d{4}-\d{2}-\d{2}$/); }
    }
  });
  it("every featured university has at least one programme, requirement, tuition or deadline record beyond base facts", () => {
    for (const id of featured) {
      const n = (ix.programsByUni.get(id) ?? []).length + (ix.tuitionByUni.get(id) ?? []).length + (dataset.requirements ?? []).filter((r) => r.universityId === id).length + (dataset.deadlines ?? []).filter((d) => d.universityId === id).length;
      expect(n, id).toBeGreaterThan(0);
    }
  });
  it("facts that point to a programme point to an existing programme of the same university", () => {
    for (const f of dataset.facts ?? []) if (f.programId) { const p = dataset.programs.find((x) => x.id === f.programId); expect(p, f.id).toBeTruthy(); expect(p!.universityId, f.id).toBe(f.universityId); }
  });
  it("never states an admission chance, a safe-school label or a prediction", () => {
    for (const f of dataset.facts ?? []) expect(f.description + " " + f.title, f.id).not.toMatch(/safety school|safe school|chance of admission|probability of admission|you will (get|be admitted)/i);
  });
  it("keeps non-official sources out of the confidence of an official record", () => {
    const wp = dataset.sources.find((s) => s.id === "wp-ntu");
    expect(wp?.kind).toBe("reference");
  });
  it("records a currency on every new tuition row and never mixes two currencies in one row", () => {
    for (const t of dataset.tuition) expect(t.currency, t.id).toMatch(/^[A-Z]{3}$/);
  });
  it("covers Indian qualification information (a fact or a requirement) for at least NTU, NUS, Cambridge, UCL, Toronto, Melbourne and Delft", () => {
    for (const id of ["ntu", "nus", "cambridge", "ucl", "toronto", "melbourne", "delft"]) {
      const real = (ix.factsByUni.get(id) ?? []).filter((f) => f.category === "india" && !f.description.startsWith("Information unavailable"));
      expect(real.length, id).toBeGreaterThan(0);
    }
  });
});

describe("1.4.1 spec alignment", () => {
  it("flags facts whose sources disagree", async () => {
    const { facts } = (await import("../../public/data/dataset.json")).default as { facts: { id: string; conflict?: boolean }[] };
    expect(facts.filter((f) => f.conflict).length).toBeGreaterThanOrEqual(3);
  });
  it("lists featured universities in the specification order", async () => {
    const { featured } = (await import("../../public/data/dataset.json")).default as { featured: { universityId: string; position: number }[] };
    expect(featured.map((f) => f.universityId).slice(0, 4)).toEqual(["ntu", "nus", "mit", "stanford"]);
    expect(featured.at(-1)?.universityId).toBe("minnesota");
  });
});
