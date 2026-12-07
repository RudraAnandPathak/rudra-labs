import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { annualMeans, anomalies, comparePeriods, filterRange, movingAverage, olsTrend, pettitt, tCdf, toDecimal, tPpf975, yearOverYear, type Point } from "../../src/lib/shared/timeseries";

describe("time-series engine", () => {
  it("matches the Python pipeline implementation on World Bank world electricity access", () => {
    const pts = (JSON.parse(readFileSync("public/data/indicators/elec_access.json", "utf8")).groups.WLD as Point[]);
    const t = olsTrend(pts.map(p => +p[0]), pts.map(p => p[1]));
    // Reference values from pipeline/aegis_pipeline/timeseries.py (itself tested against scipy.stats.linregress)
    expect(pts.length).toBe(27);
    expect(t.slope).toBeCloseTo(0.6659407814407815, 10);
    expect(t.se).toBeCloseTo(0.03496649365203306, 8);
    expect(t.r2).toBeCloseTo(0.9764781012962567, 10);
    expect(t.lag1).toBeCloseTo(0.4309452295216972, 10);
    expect(t.nEff).toBeCloseTo(10.7, 1);
  });

  it("t distribution helpers agree with SciPy", () => {
    expect(tCdf(2.1, 7)).toBeCloseTo(0.9630644018935387, 7);
    expect(tPpf975(12)).toBeCloseTo(2.1788128296672284, 6);
  });

  it("Welch period comparison agrees with scipy.stats.ttest_ind(equal_var=False)", () => {
    const pts: Point[] = [1, 2, 4, 3, 5, 6, 5, 7, 6, 9, 8].map((v, i) => [2000 + i, v]);
    const c = comparePeriods(pts, [2000, 2005], [2006, 2010]);
    expect(c.welchT).toBeCloseTo(3.36269122990683, 8);
    expect(c.pValue).toBeCloseTo(0.00836738015279211, 5);
    expect(() => comparePeriods(pts, [1900, 1901], [2006, 2010])).toThrow(/two observations/);
  });

  it("rejects degenerate trend input", () => {
    expect(() => olsTrend([1, 2], [1, 2])).toThrow();
    expect(() => olsTrend([1, 1, 1], [1, 2, 3])).toThrow(/constant/);
  });

  it("computes centred moving averages with null edges and gaps", () => {
    expect(movingAverage([1, 2, 3, 4, 5], 3)).toEqual([null, 2, 3, 4, null]);
    expect(movingAverage([1, null, 3, 4, 5], 3)).toEqual([null, null, null, 4, null]);
    expect(() => movingAverage([1], 0)).toThrow();
  });

  it("re-baselines anomalies and fails clearly for an empty baseline", () => {
    const pts: Point[] = [[2000, 1], [2001, 3], [2002, 5]];
    expect(anomalies(pts, 2000, 2001)).toEqual([[2000, -1], [2001, 1], [2002, 3]]);
    expect(() => anomalies(pts, 1950, 1960)).toThrow(/baseline/);
  });

  it("annual means, year-over-year and range filtering", () => {
    const monthly: Point[] = [["2020-01", 1], ["2020-02", 3], ["2021-01", 5]];
    expect(annualMeans(monthly)).toEqual([[2020, 2], [2021, 5]]);
    expect(annualMeans(monthly, 2)).toEqual([[2020, 2]]);
    expect(yearOverYear([[2000, 1], [2001, 4], [2003, 5]])).toEqual([[2001, 3]]);
    expect(filterRange([[1999, 1], [2000, 2], [2001, 3]], 2000, 2000)).toEqual([[2000, 2]]);
  });

  it("decimal-time conversion handles all snapshot formats", () => {
    expect(toDecimal(1990)).toBe(1990);
    expect(toDecimal("1990-01")).toBeCloseTo(1990 + 0.5 / 12);
    expect(toDecimal("1990-Q3")).toBeCloseTo(1990.625);
    expect(toDecimal("1990-07-02")).toBeGreaterThan(1990.49);
  });

  it("Pettitt test locates a step change and ignores noise-free constants", () => {
    const step: Point[] = Array.from({ length: 40 }, (_, i) => [1980 + i, (i < 20 ? 0 : 1) + Math.sin(i) * 0.05]);
    const cp = pettitt(step)!;
    expect(cp.time).toBe(1999);
    expect(cp.pValue).toBeLessThan(0.01);
    expect(pettitt(step.slice(0, 5))).toBeNull();
  });
});
