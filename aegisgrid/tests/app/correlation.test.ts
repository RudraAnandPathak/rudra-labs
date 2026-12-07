import { describe, expect, it } from "vitest";
import { analyse, buildPairs } from "../../src/lib/correlation";
import type { Indicator } from "../../src/lib/shared/types";

const ind = (data: Record<string, [number, number][]>) => ({ data, groups: {} }) as unknown as Indicator;

describe("Correlation Lab pairing and analysis", () => {
  const X = ind({ A: [[2020, 10]], B: [[2021, 100]], C: [[2015, 5]], D: [[2022, 0]], E: [[2022, 1000]], F: [[2022, 20]], G: [[2022, 30]], H: [[2022, 40]] });
  const Y = ind({ A: [[2021, 1]], B: [[2021, 2]], C: [[2022, 3]], D: [[2022, 4]], F: [[2022, 2.2]], G: [[2022, 2.4]], H: [[2022, 2.9]] });

  it("drops and counts missing, stale-gap and non-positive (log) pairs", () => {
    const { pairs, dropped } = buildPairs(X, Y, ["A", "B", "C", "D", "E", "F", "G", "H"], { year: 2023, maxAge: 10, tx: "log10", ty: "linear", maxGap: 3 });
    expect(dropped.missing).toBe(1);   // E has no Y
    expect(dropped.yearGap).toBe(1);   // C: 2015 vs 2022
    expect(dropped.nonPositive).toBe(1); // D: log10(0)
    expect(pairs.map(p => p.iso)).toEqual(["A", "B", "F", "G", "H"]);
    expect(pairs[1]).toMatchObject({ x: 2, rawX: 100, yearX: 2021 });
  });

  it("respects the reference year and maximum age", () => {
    const { pairs } = buildPairs(X, Y, ["A", "B"], { year: 2020, maxAge: 0, tx: "linear", ty: "linear" });
    expect(pairs.length).toBe(0);
  });

  it("needs at least five pairs", () => {
    expect(() => analyse([{ iso: "A", x: 1, y: 1, rawX: 1, rawY: 1, yearX: 1, yearY: 1 }])).toThrow(/at least 5/);
  });

  it("flags an influential outlier", () => {
    const pts = Array.from({ length: 20 }, (_, i) => ({ iso: `C${i}`, x: i, y: 2 * i + (i % 3) * 0.3, rawX: i, rawY: 2 * i, yearX: 2020, yearY: 2020 }));
    pts.push({ iso: "OUT", x: 10, y: 80, rawX: 10, rawY: 80, yearX: 2020, yearY: 2020 });
    const a = analyse(pts);
    expect(a.outliers[0].iso).toBe("OUT");
    expect(a.outliers[0].reason).toContain("large residual");
    expect(a.n).toBe(21);
  });
});
