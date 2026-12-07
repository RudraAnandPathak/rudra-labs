import { describe, expect, it } from "vitest";
import { cagr, classifyTrend, mannKendall, normCdf, theilSen } from "../../src/lib/shared/trends";

const years = Array.from({ length: 16 }, (_, i) => 2010 + i);
const flat = years.map(() => 100000);

describe("statistics", () => {
  it("Theil–Sen recovers an exact line and resists an outlier", () => {
    const xs = [1, 2, 3, 4, 5, 6, 7, 8], ys = xs.map(x => 2 * x + 1);
    expect(theilSen(xs, ys).slope).toBeCloseTo(2, 10);
    const dirty = [...ys]; dirty[7] = 500;
    expect(theilSen(xs, dirty).slope).toBeCloseTo(2, 5);
  });
  it("Mann–Kendall matches known values (reference computed with SciPy kendalltau / hand calculation)", () => {
    const up = mannKendall([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(up.s).toBe(45); expect(up.tau).toBeCloseTo(1, 10); expect(up.p).toBeLessThan(0.001);
    const flatish = mannKendall([3, 1, 4, 1, 5, 9, 2, 6, 5, 3]);
    expect(flatish.p).toBeGreaterThan(0.05);
  });
  it("normal CDF is accurate", () => { expect(normCdf(0)).toBeCloseTo(0.5, 6); expect(normCdf(1.96)).toBeCloseTo(0.975, 3); expect(normCdf(-1.96)).toBeCloseTo(0.025, 3); });
  it("CAGR", () => { expect(cagr(100, 200, 1)).toBeCloseTo(1, 10); expect(cagr(0, 10, 3)).toBeNull(); });
});

describe("classifyTrend", () => {
  it("a topic whose share rises steadily is rapid growth", () => {
    const counts = years.map((_, i) => 500 + i * 300);
    const r = classifyTrend("t", "Rising", years, counts, flat);
    expect(r.label).toBe("rapid growth"); expect(r.shareRatio!).toBeGreaterThan(2);
  });
  it("growth that merely tracks the whole discipline is NOT growth (share removes publishing inflation)", () => {
    const totals = years.map((_, i) => 100000 * (1 + 0.1 * i)); const counts = totals.map(t => t * 0.01);
    expect(classifyTrend("t", "Tracking", years, counts, totals).label).toBe("stable");
  });
  it("a falling share is declining", () => {
    const counts = years.map((_, i) => 3000 - i * 150);
    expect(classifyTrend("t", "Falling", years, counts, flat).label).toBe("declining");
  });
  it("small topics are not classified even if the ratio is huge", () => {
    const counts = years.map((_, i) => (i < 8 ? 1 : 30 + i));
    const r = classifyTrend("t", "Tiny", years, counts, flat);
    expect(r.label).toBe("too small to classify");
  });
  it("short series are insufficient data", () => expect(classifyTrend("t", "Short", [2020, 2021, 2022], [5, 6, 7], [100, 100, 100]).label).toBe("insufficient data"));
  it("never produces NaN for zero totals", () => { const r = classifyTrend("t", "Zero", years, years.map(() => 0), years.map(() => 0)); expect(Number.isFinite(r.slopeSharePP)).toBe(true); });
});
