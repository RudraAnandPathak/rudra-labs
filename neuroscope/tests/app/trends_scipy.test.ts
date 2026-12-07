import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { mannKendall, theilSen } from "../../src/lib/shared/trends";

const cases = JSON.parse(readFileSync("tests/fixtures/scipy_trends.json", "utf8")) as { ys: number[]; tau: number; slope: number; intercept: number }[];
describe("trend statistics agree with SciPy (kendalltau, theilslopes)", () => {
  it.each(cases.map((c, i) => [i, c] as const))("series %i", (_i, c) => {
    const xs = c.ys.map((_, i) => i);
    expect(mannKendall(c.ys).tau).toBeCloseTo(c.tau, 9);
    const ts = theilSen(xs, c.ys); expect(ts.slope).toBeCloseTo(c.slope, 9); expect(ts.intercept).toBeCloseTo(c.intercept, 8);
  });
});
