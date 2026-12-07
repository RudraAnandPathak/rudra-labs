import { describe, expect, it } from "vitest";
import { computeTariff } from "../../lib/tariff";
import { TariffSchema } from "../../lib/schema";
import { tariffFixture } from "./helpers";

describe("computeTariff", () => {
  it("applies telescopic slabs", () => {
    const r = computeTariff(tariffFixture({ fixedCharge: null, surcharges: [] }), { units: 150 });
    expect(r.energy).toBe(400 + 300); // 100 × 4 + 50 × 6
    expect(r.lines.map((l) => l.quantity)).toEqual([100, 50]);
  });
  it("uses a single slab rate for the whole consumption when configured", () => {
    const r = computeTariff(tariffFixture({ slabMode: "whole_consumption", fixedCharge: null, surcharges: [] }), { units: 150 });
    expect(r.energy).toBe(900);
    expect(computeTariff(tariffFixture({ slabMode: "whole_consumption", fixedCharge: null, surcharges: [] }), { units: 80 }).energy).toBe(320);
  });
  it("adds fixed, percentage duty and a per-unit adjustment in order", () => {
    const t = tariffFixture({ surcharges: [{ id: "a", name: "Fuel adjustment", basis: "per_unit", value: 0.5, category: "other" }, { id: "b", name: "Duty", basis: "percent_of_subtotal", value: 10, category: "duty" }] });
    const r = computeTariff(t, { units: 120 });
    // energy 520, fixed 100, fuel 60, duty 10% of 680 = 68
    expect(r.total).toBeCloseTo(748, 2);
    expect(r.lines.at(-1)?.formula).toContain("10%");
  });
  it("multiplies a per-kW fixed charge by sanctioned load and warns if load is missing", () => {
    const t = tariffFixture({ fixedCharge: { basis: "per_kw", amount: 50 }, surcharges: [] });
    expect(computeTariff(t, { units: 100, sanctionedLoadKw: 3 }).fixed).toBe(150);
    const noLoad = computeTariff(t, { units: 100 });
    expect(noLoad.fixed).toBe(0);
    expect(noLoad.warnings[0]).toMatch(/sanctioned load/);
  });
  it("applies negative subsidies", () => {
    const t = tariffFixture({ fixedCharge: null, surcharges: [{ id: "s", name: "Subsidy", basis: "flat", value: -50, category: "subsidy" }] });
    expect(computeTariff(t, { units: 100 }).total).toBe(350);
  });
  it("tops up to a minimum charge", () => {
    const t = tariffFixture({ fixedCharge: null, surcharges: [], minimumCharge: 200 });
    expect(computeTariff(t, { units: 10 }).total).toBe(200);
  });
  it("handles zero units", () => {
    expect(computeTariff(tariffFixture({ fixedCharge: null, surcharges: [] }), { units: 0 }).total).toBe(0);
  });
});

describe("TariffSchema", () => {
  it("rejects slabs with a gap", () => {
    const bad = tariffFixture({ slabs: [{ fromUnit: 0, toUnit: 100, rate: 4 }, { fromUnit: 120, toUnit: null, rate: 6 }] });
    expect(TariffSchema.safeParse(bad).success).toBe(false);
  });
  it("rejects a last slab with an upper limit and a first slab that does not start at zero", () => {
    expect(TariffSchema.safeParse(tariffFixture({ slabs: [{ fromUnit: 0, toUnit: 100, rate: 4 }] })).success).toBe(false);
    expect(TariffSchema.safeParse(tariffFixture({ slabs: [{ fromUnit: 10, toUnit: null, rate: 4 }] })).success).toBe(false);
  });
  it("accepts a valid tariff", () => {
    expect(TariffSchema.safeParse(tariffFixture()).success).toBe(true);
  });
});
