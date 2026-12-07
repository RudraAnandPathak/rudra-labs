import { describe, expect, it } from "vitest";
import { findInsights, simulateReduction } from "../../lib/savings";
import { monthly } from "./series";
import { tariffFixture, consistentBill } from "./helpers";

describe("findInsights", () => {
  it("flags a month far above the usual level", () => {
    const pts = monthly("2025-01", [100, 105, 98, 102, 300, 101]);
    const i = findInsights(pts);
    expect(i.some((x) => x.kind === "high_consumption" && x.pointIds.includes("p-2025-05"))).toBe(true);
  });
  it("flags a sharp increase", () => {
    expect(findInsights(monthly("2025-01", [100, 100, 100, 160])).some((x) => x.pointIds.includes("p-2025-04"))).toBe(true);
    expect(findInsights(monthly("2025-01", [100, 120, 140, 175])).some((x) => x.kind === "sharp_increase")).toBe(true);
  });
  it("says nothing for flat consumption and for tiny histories", () => {
    expect(findInsights(monthly("2025-01", [100, 101, 100, 99, 100, 101]))).toHaveLength(0);
    expect(findInsights(monthly("2025-01", [100]))).toHaveLength(0);
  });
});

describe("simulateReduction", () => {
  it("uses the tariff when one is given", () => {
    const s = simulateReduction({ units: 200, reductionPct: 10, tariff: tariffFixture({ fixedCharge: null, surcharges: [] }) });
    // 200 units: 400 + 600 = 1000; 180 units: 400 + 480 = 880
    expect(s.method).toBe("tariff");
    expect(s.costBefore).toBe(1000);
    expect(s.costAfter).toBe(880);
    expect(s.saving).toBe(120);
    expect(s.newUnits).toBe(180);
  });
  it("falls back to the average rate from a bill, and says it is an estimate", () => {
    const s = simulateReduction({ units: 120, reductionPct: 25, bill: consistentBill(), amount: 600 });
    expect(s.method).toBe("average_rate");
    expect(s.saving).toBeCloseTo(125, 0); // (600 − 100 fixed) ÷ 120 units × 30 units saved
    expect(s.notes.join(" ")).toMatch(/estimate/i);
  });
  it("reports unavailable cost without a tariff or an amount", () => {
    const s = simulateReduction({ units: 100, reductionPct: 10 });
    expect(s.method).toBe("unavailable");
    expect(s.saving).toBeNull();
    expect(s.newUnits).toBe(90);
  });
  it("clamps nonsense reductions", () => {
    expect(simulateReduction({ units: 100, reductionPct: 150 }).newUnits).toBe(0);
    expect(simulateReduction({ units: 100, reductionPct: -20 }).newUnits).toBe(100);
  });
});
