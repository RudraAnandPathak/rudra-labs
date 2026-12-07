import { describe, expect, it } from "vitest";
import { costPlanCsv, planCosts, planScenarios, type CostFunding, type CostItem } from "../../src/lib/costs";

const it_ = (o: Partial<CostItem>): CostItem => ({ id: Math.random().toString(), category: "tuition", label: "x", amount: 0, currency: "EUR", period: "per_year", source: "user_entered", ...o });
describe("cost plan", () => {
  it("annualises monthly costs, counts one-time costs once and multiplies yearly costs", () => {
    const p = planCosts([it_({ amount: 10000 }), it_({ category: "food", amount: 300, period: "per_month" }), it_({ category: "visa", amount: 500, period: "one_time" })], [], { years: 2, monthsPerYear: 10 });
    const c = p.currencies[0];
    expect(c.perYear.tuition).toBe(10000); expect(c.perYear.food).toBe(3000); expect(c.oneTime.visa).toBe(500);
    expect(c.totalGross).toBe((10000 + 3000) * 2 + 500);
  });
  it("totals each currency separately and never adds them", () => {
    const p = planCosts([it_({ amount: 10000, currency: "EUR" }), it_({ category: "food", amount: 2000, currency: "USD" })], [], { years: 1, monthsPerYear: 12 });
    expect(p.currencies.map((c) => [c.currency, c.totalGross]).sort()).toEqual([["EUR", 10000], ["USD", 2000]]);
    expect(p.warnings.join(" ")).toMatch(/never added together/);
  });
  it("does not apply funding in a currency with no costs, and says so", () => {
    const f: CostFunding[] = [{ id: "f", label: "Award", amount: 5000, currency: "GBP", period: "per_year" }];
    const p = planCosts([it_({ amount: 10000 })], f, { years: 2, monthsPerYear: 12 });
    expect(p.currencies[0].fundingTotal).toBe(0); expect(p.currencies[0].netTotal).toBe(20000);
    expect(p.ignored[0]).toMatch(/does not convert/);
  });
  it("caps funding at the cost and reports funded and unfunded totals", () => {
    const p = planCosts([it_({ amount: 10000 })], [{ id: "f", label: "Award", amount: 15000, currency: "EUR", period: "per_year" }], { years: 2, monthsPerYear: 12 });
    expect(p.currencies[0].totalGross).toBe(20000); expect(p.currencies[0].netTotal).toBe(0);
  });
  it("leaves blank rows out and rejects invalid currency codes without guessing", () => {
    const p = planCosts([it_({ amount: 0 }), it_({ amount: 100, currency: "EU" })], [], { years: 1, monthsPerYear: 12 });
    expect(p.currencies).toHaveLength(0); expect(p.ignored).toHaveLength(1);
  });
  it("records how much of an estimate comes from each source", () => {
    const p = planCosts([it_({ amount: 1000, source: "official" }), it_({ category: "other", amount: 500, source: "user_entered" })], [], { years: 2, monthsPerYear: 12 });
    expect(p.currencies[0].bySource.official).toBe(2000); expect(p.currencies[0].bySource.user_entered).toBe(1000);
  });
  it("builds annual, full-degree and multi-year scenarios", () => {
    const s = planScenarios([it_({ amount: 1000 })], [], 12, [1, 4, 4, 2]);
    expect(s.map((x) => x.years)).toEqual([1, 2, 4]); expect(s[2].plan.currencies[0].totalGross).toBe(4000);
  });
  it("exports CSV that neutralises spreadsheet formulas", () => {
    const items = [it_({ amount: 100, label: "=HYPERLINK(\"x\")" })];
    const csv = costPlanCsv(planCosts(items, [], { years: 1, monthsPerYear: 12 }), items, []);
    expect(csv).not.toMatch(/^Cost,=/m); expect(csv).toContain("\"'=HYPERLINK");
  });
});
