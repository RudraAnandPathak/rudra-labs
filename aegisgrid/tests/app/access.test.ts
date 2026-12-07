import { describe, expect, it } from "vitest";
import { ACCESS_INDICATORS, computeAccess, latestWithin, normalise } from "../../src/lib/shared/access";
import type { Indicator } from "../../src/lib/shared/types";

const ind = (id: string, data: Record<string, [number, number][]>) => ({ id, data, groups: {} }) as unknown as Indicator;

describe("Accessibility index", () => {
  const inds: Record<string, Indicator> = {
    elec_access: ind("elec_access", { AAA: [[2022, 100]], BBB: [[2023, 50]], CCC: [[2023, 80]] }),
    internet_users: ind("internet_users", { AAA: [[2022, 80]], BBB: [[2023, 30]], CCC: [[2010, 99]] }),
    water_basic: ind("water_basic", { AAA: [[2022, 90]], BBB: [[2023, 60]], CCC: [[2023, 70]] }),
    sanitation_basic: ind("sanitation_basic", { AAA: [[2022, 70]], BBB: [[2023, 20]] }),
    clean_cooking: ind("clean_cooking", { AAA: [[2022, 100]], BBB: [[2023, 10]], CCC: [[2023, 60]] }),
    lpi: ind("lpi", { AAA: [[2022, 4]], BBB: [[2018, 2]] }),
  };

  it("normalises LPI 1–5 to 0–100 and clamps", () => {
    expect(normalise(1, "lpi")).toBe(0);
    expect(normalise(5, "lpi")).toBe(100);
    expect(normalise(3, "lpi")).toBe(50);
    expect(normalise(104, "percent")).toBe(100);
  });

  it("uses the latest value within the age window only", () => {
    expect(latestWithin([[2010, 1], [2020, 2]], 2024, 6)).toEqual([2020, 2]);
    expect(latestWithin([[2010, 1]], 2024, 6)).toBeNull();
    expect(latestWithin([[2025, 1], [2019, 2]].sort((a, b) => a[0] - b[0]) as [number, number][], 2024, 6)).toEqual([2019, 2]);
  });

  it("weighted mean over available indicators with contributions summing to the score", () => {
    const [a] = computeAccess(["AAA"], inds, { refYear: 2024 });
    // (100 + 80 + 90 + 70 + 0.5*100 + 0.5*75) / 5
    expect(a.score).toBeCloseTo((100 + 80 + 90 + 70 + 50 + 37.5) / 5, 10);
    expect(a.components.reduce((s, c) => s + c.contribution, 0)).toBeCloseTo(a.score!, 10);
    expect(a.coverage).toBe(1);
    expect(a.available).toBe(6);
  });

  it("excludes missing indicators instead of counting them as zero", () => {
    const res = computeAccess(["CCC"], inds, { refYear: 2024 });
    const c = res[0];
    // internet 2010 is too old; sanitation and LPI missing → elec 80, water 70, cooking 60 (w .5)
    expect(c.available).toBe(3);
    expect(c.score).toBeNull(); // fewer than 4 indicators
    expect(c.confidence).toBe("insufficient");
    const relaxed = computeAccess(["CCC"], inds, { refYear: 2024, minIndicators: 3 })[0];
    expect(relaxed.score).toBeCloseTo((80 + 70 + 0.5 * 60) / 2.5, 10);
    expect(relaxed.coverage).toBeCloseTo(2.5 / 5, 10);
    expect(relaxed.confidence).toBe("low");
  });

  it("weights change the score and ranks; zero weight drops an indicator", () => {
    const base = computeAccess(["AAA", "BBB"], inds, { refYear: 2024 });
    expect(base.find(r => r.iso3 === "AAA")!.rank).toBe(1);
    const w = Object.fromEntries(ACCESS_INDICATORS.map(d => [d.id, 0]));
    w.elec_access = 1; w.water_basic = 1;
    const only = computeAccess(["BBB"], inds, { refYear: 2024, weights: w, minIndicators: 2 })[0];
    expect(only.score).toBeCloseTo(55, 10);
    expect(only.available).toBe(2);
  });

  it("confidence reflects data age", () => {
    const b = computeAccess(["BBB"], inds, { refYear: 2024 })[0];
    expect(b.oldestYear).toBe(2018);
    expect(b.confidence).toBe("medium"); // full coverage but LPI from 2018 (> 3 years old)
  });
});
