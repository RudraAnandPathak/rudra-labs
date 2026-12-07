import { describe, expect, it } from "vitest";
import { cagr, latestAtOrBefore, pctChange, pearson, ranks, regress, spearman, strength, toCsv, transform } from "../../src/lib/shared/stats";

// Reference values from scipy.stats.pearsonr / spearmanr / linregress and a NumPy hat-matrix calculation (SciPy 1.x).
const X = [1.2, 2.3, 2.9, 4.1, 5.5, 6.0, 7.4, 8.8, 9.1, 10.5, 3.3, 4.4];
const Y = [2.0, 2.9, 3.1, 5.2, 5.0, 7.7, 7.1, 9.9, 8.4, 12.1, 15.0, 4.0];

describe("correlation statistics agree with SciPy", () => {
  it("Pearson r and two-sided p", () => {
    const r = pearson(X, Y);
    expect(r.r).toBeCloseTo(0.5687419097769851, 12);
    expect(r.p).toBeCloseTo(0.05364283441791044, 7);
    expect(r.n).toBe(12);
  });
  it("Spearman rho and p", () => {
    const r = spearman(X, Y);
    expect(r.r).toBeCloseTo(0.7132867132867133, 12);
    expect(r.p).toBeCloseTo(0.009201779777634764, 7);
  });
  it("OLS slope, intercept, R², SE and p", () => {
    const g = regress(X, Y);
    expect(g.slope).toBeCloseTo(0.7647777383107937, 12);
    expect(g.intercept).toBeCloseTo(2.6922548450535855, 12);
    expect(g.r2).toBeCloseTo(0.3234673599367723, 12);
    expect(g.seSlope).toBeCloseTo(0.34975536336903834, 12);
    expect(g.pSlope).toBeCloseTo(0.05364283441791036, 7);
  });
  it("influence diagnostics (studentised residual, leverage, Cook's D)", () => {
    const g = regress(X, Y);
    expect(g.standardized[10]).toBeCloseTo(3.0610390449442573, 10);
    expect(g.leverage[10]).toBeCloseTo(0.1317629324161591, 12);
    expect(g.cooks[10]).toBeCloseTo(0.7109886555675898, 10);
    expect(Math.max(...g.cooks)).toBeCloseTo(0.7109886555675898, 10);
  });
  it("average ranks for ties", () => { expect(ranks([10, 20, 20, 5])).toEqual([2, 3.5, 3.5, 1]); });
  it("refuses degenerate input", () => {
    expect(() => pearson([1, 2], [3, 4])).toThrow(/3 paired/);
    expect(() => pearson([1, 1, 1], [1, 2, 3])).toThrow(/constant/);
    expect(() => regress([1, 2, 3], [1, 2, 3])).toThrow(/4 observations/);
  });
  it("strength wording", () => {
    expect(strength(0.05)).toBe("negligible");
    expect(strength(-0.45)).toBe("moderate negative");
    expect(strength(0.8)).toBe("very strong positive");
  });
});

describe("helpers", () => {
  it("log transform rejects non-positive values", () => {
    expect(transform(100, "log10")).toBe(2);
    expect(transform(0, "log10")).toBeNull();
    expect(transform(-3, "linear")).toBe(-3);
  });
  it("percentage change and CAGR", () => {
    expect(pctChange(50, 75)).toBe(50);
    expect(pctChange(0, 5)).toBeNull();
    expect(cagr(100, 121, 2)).toBeCloseTo(10, 10);
    expect(cagr(0, 5, 2)).toBeNull();
  });
  it("latest value at or before a year within a maximum age", () => {
    const s: [number, number][] = [[2010, 1], [2015, 2], [2018, 3]];
    expect(latestAtOrBefore(s, 2020)).toEqual([2018, 3]);
    expect(latestAtOrBefore(s, 2016)).toEqual([2015, 2]);
    expect(latestAtOrBefore(s, 2024, 5)).toBeNull();
    expect(latestAtOrBefore(s, 2009)).toBeNull();
    expect(latestAtOrBefore(undefined, 2020)).toBeNull();
  });
  it("CSV keeps negative numbers numeric (as numbers or pre-formatted strings) but still neutralises formulas", () => {
    const csv = toCsv([[-5, "-52.52680", "-1.2e-5", "-.5", "-1+2", "-cmd|x", "=1+1", "@SUM(A1)", "- 3"]]);
    expect(csv).toBe("-5,-52.52680,-1.2e-5,-.5,'-1+2,'-cmd|x,'=1+1,'@SUM(A1),'- 3\r\n");
  });
  it("CSV escaping and formula-injection guard", () => {
    const csv = toCsv([["a", "b,c", 'q"x', null], ["=HYPERLINK(1)", -5, "+1", "line\nbreak"]]);
    expect(csv).toBe('a,"b,c","q""x",\r\n\'=HYPERLINK(1),-5,\'+1,"line\nbreak"\r\n');
  });
});
