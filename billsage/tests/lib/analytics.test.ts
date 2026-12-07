import { describe, expect, it } from "vitest";
import { analyze, billToPoint, calendarMonths, composition, filterPoints, toPoints } from "../../lib/analytics";
import { consistentBill } from "./helpers";
import { monthly } from "./series";

describe("analyze", () => {
  it("handles a single bill without inventing history", () => {
    const a = analyze(monthly("2025-03", [120], { rate: 6 }));
    expect(a.count).toBe(1);
    expect(a.mom).toHaveLength(0);
    expect(a.yoy).toHaveLength(0);
    expect(a.trend).toBe("insufficient_data");
    expect(a.avgUnitsPerBill).toBe(120);
  });
  it("computes averages, highest, lowest and month-on-month change over many bills", () => {
    const a = analyze(monthly("2025-01", [100, 150, 200, 120], { rate: 5 }));
    expect(a.avgUnitsPerBill).toBe(142.5);
    expect(a.highest?.units).toBe(200);
    expect(a.lowest?.units).toBe(100);
    expect(a.mom).toHaveLength(3);
    expect(a.mom[0].unitsPct).toBeCloseTo(50, 5);
    expect(a.totalAmount).toBeCloseTo(2850, 2);
  });
  it("detects missing months", () => {
    const a = analyze(monthly("2025-01", [100, 110, null, null, 130]));
    expect(a.gaps).toEqual([expect.objectContaining({ missingMonths: 2 })]);
  });
  it("computes year-on-year only when the same month exists a year earlier", () => {
    const a = analyze(monthly("2024-01", [100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 120, 130]));
    expect(a.yoy).toHaveLength(2);
    expect(a.yoy[0].unitsPct).toBeCloseTo(20, 5);
  });
  it("labels rising and stable trends", () => {
    expect(analyze(monthly("2025-01", [100, 110, 125, 140, 160, 180])).trend).toBe("rising");
    expect(analyze(monthly("2025-01", [150, 151, 149, 150, 152, 150])).trend).toBe("stable");
  });
  it("flags different billing period lengths", () => {
    const pts = toPoints([
      { id: "a", utility: "electricity", periodStart: "2025-01-01", periodEnd: "2025-01-31", units: 100, source: "csv" },
      { id: "b", utility: "electricity", periodStart: "2025-02-01", periodEnd: "2025-03-31", units: 200, source: "csv" },
    ]);
    expect(analyze(pts).mixedPeriodLengths).toBe(true);
  });
});

describe("toPoints and filters", () => {
  it("drops duplicate periods and prefers bills over CSV rows", () => {
    const base = { utility: "electricity" as const, periodStart: "2025-01-01", periodEnd: "2025-01-31", units: 100 };
    const pts = toPoints([{ id: "x", ...base, source: "csv" }, { id: "y", ...base, units: 101, source: "bill" }]);
    expect(pts).toHaveLength(1);
    expect(pts[0].source).toBe("bill");
  });
  it("filters by utility and date range", () => {
    const pts = [...monthly("2025-01", [1, 2, 3, 4]), ...monthly("2025-01", [9, 9], { utility: "water" })];
    expect(filterPoints(pts, { utility: "electricity", from: "2025-02", to: "2025-03" })).toHaveLength(2);
    expect(filterPoints(pts, { utility: "water" })).toHaveLength(2);
  });
  it("turns a bill into a point only when it has units and a period end", () => {
    expect(billToPoint(consistentBill())?.units).toBe(120);
    expect(billToPoint(consistentBill({ unitsConsumed: null, previousReading: null }))).toBeNull();
  });
});

describe("calendarMonths and composition", () => {
  it("splits a bill that spans two months pro rata by day", () => {
    const pts = toPoints([{ id: "a", utility: "electricity", periodStart: "2025-01-16", periodEnd: "2025-02-14", units: 300, source: "csv" }]);
    const b = calendarMonths(pts);
    expect(b.map((x) => x.key)).toEqual(["2025-01", "2025-02"]);
    expect(b[0].units + b[1].units).toBeCloseTo(300, 5);
    expect(b[0].units).toBeCloseTo(160, 5); // 16 of 30 days
  });
  it("groups charges by category and keeps the total", () => {
    const slices = composition([consistentBill()]);
    expect(slices.reduce((s, x) => s + x.amount, 0)).toBeCloseTo(657.2, 2); // current charges only; arrears are not a charge for this period
    expect(slices.find((s) => s.category === "energy")?.amount).toBe(520);
  });
});
