import { describe, expect, it } from "vitest";
import { band, computeRisk, explainRisk, percentileRanks, RISK_INDICATORS, type RiskInputs } from "../../src/lib/shared/risk";
import type { Indicator } from "../../src/lib/shared/types";

function ind(id: string, data: Record<string, [number, number][]>): Indicator {
  return { id, source: id, title: id, unit: "", kind: "observed", baseline: null, coverage: "", years: [1990, 2024], countries: Object.keys(data).length,
    aggregation: "mean", world: [], regions_year: null, regions_latest: {}, data };
}
const years = (from: number, to: number, f: (y: number) => number) => Array.from({ length: to - from + 1 }, (_, i) => [from + i, f(from + i)] as [number, number]);

function inputs(): RiskInputs {
  // Three synthetic countries: HHH = high pressure everywhere, LLL = low, MMM = middle but missing several indicators
  return {
    temperature_anomaly: ind("t", { HHH: years(2015, 2024, () => 1.5), LLL: years(2015, 2024, () => 0.2), MMM: years(2015, 2024, () => 0.8) }),
    precipitation: ind("p", { HHH: years(1991, 2024, y => (y > 2019 ? 500 : 1000)), LLL: years(1991, 2024, y => (y > 2019 ? 1100 : 1000)) }),
    forest_share: ind("f", { HHH: [[2012, 50], [2022, 40]], LLL: [[2012, 30], [2022, 31]], MMM: [[2012, 20], [2022, 19]] }),
    tree_cover_loss: ind("l", { HHH: years(2019, 2024, () => 1e6), LLL: years(2019, 2024, () => 1e3) }),
    burnt_area: ind("b", { HHH: years(2019, 2024, () => 2e6), LLL: years(2019, 2024, () => 10) }),
    water_stress: ind("w", { HHH: [[2022, 300]], LLL: [[2022, 2]] }),
    pm25: ind("a", { HHH: [[2023, 80]], LLL: [[2023, 5]], MMM: [[2023, 30]] }),
    land_area: ind("land", { HHH: [[2023, 100000]], LLL: [[2023, 100000]], MMM: [[2023, 100000]] }),
    projections: { source: "", unit: "", baseline: "", periods: [], scenarios: {}, statistic: "", ipcc_global: {} as never,
      data: { HHH: { ssp245: { "2040-2059": 2.0 } }, LLL: { ssp245: { "2040-2059": 0.9 } } } },
  };
}

describe("environmental pressure index", () => {
  it("percentile ranks handle ties and single values", () => {
    const r = percentileRanks(new Map([["a", 1], ["b", 2], ["c", 2], ["d", 3]]));
    expect(r.get("a")).toBe(0); expect(r.get("b")).toBe(50); expect(r.get("c")).toBe(50); expect(r.get("d")).toBe(100);
    expect(percentileRanks(new Map([["x", 5]])).get("x")).toBe(50);
  });

  it("ranks the high-pressure country above the low one and orients 'lower is worse' indicators", () => {
    const res = computeRisk(["HHH", "LLL", "MMM"], inputs(), {}, 5);
    const h = res.find(r => r.iso3 === "HHH")!, l = res.find(r => r.iso3 === "LLL")!;
    expect(h.score).toBe(100); expect(l.score).toBe(0);
    expect(h.components.find(c => c.id === "drying")!.score).toBe(100);       // −50 % precipitation = highest pressure
    expect(h.components.find(c => c.id === "forest_change")!.score).toBe(100); // −10 pp forest = highest pressure
    expect(h.rank).toBe(1);
  });

  it("withholds a score when too few indicators are available and reports coverage", () => {
    const m = computeRisk(["HHH", "LLL", "MMM"], inputs(), {}, 5).find(r => r.iso3 === "MMM")!;
    expect(m.available).toBe(3);
    expect(m.score).toBeNull();
    expect(m.band).toBe("Insufficient data");
    expect(explainRisk(m, "Middle")).toMatch(/only 3 of 8/);
    const m3 = computeRisk(["HHH", "LLL", "MMM"], inputs(), {}, 3).find(r => r.iso3 === "MMM")!;
    expect(m3.score).not.toBeNull();
  });

  it("contributions sum to the score and zero weights exclude an indicator", () => {
    const w = Object.fromEntries(RISK_INDICATORS.map(d => [d.id, 1]));
    w.air = 0;
    for (const r of computeRisk(["HHH", "LLL", "MMM"], inputs(), w, 3)) {
      if (r.score === null) continue;
      const sum = r.components.reduce((s, c) => s + c.contribution, 0);
      expect(sum).toBeCloseTo(r.score, 9);
      expect(r.components.find(c => c.id === "air")!.contribution).toBe(0);
    }
  });

  it("normalises hectare totals by land area", () => {
    const r = computeRisk(["HHH"], inputs(), {}, 1)[0];
    expect(r.components.find(c => c.id === "tree_loss")!.raw).toBeCloseTo((1e6 / (100000 * 100)) * 100, 9); // 10 % of land per year
  });

  it("explanations state that scores are relative", () => {
    const h = computeRisk(["HHH", "LLL", "MMM"], inputs(), {}, 5).find(r => r.iso3 === "HHH")!;
    expect(explainRisk(h, "High")).toMatch(/do not measure absolute danger/);
    expect(band(85)).toMatch(/Very high/); expect(band(10)).toMatch(/Very low/);
  });
});
