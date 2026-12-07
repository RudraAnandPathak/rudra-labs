import { describe, expect, it } from "vitest";
import { forecastNext } from "../../lib/forecast";
import { monthly } from "./series";
import { toPoints } from "../../lib/analytics";
import { tariffFixture } from "./helpers";

describe("forecastNext: target period", () => {
  it("targets the next calendar month with its own length for month-end billing", () => {
    const f = forecastNext(monthly("2025-01", [100, 100, 100]));
    expect(f.targetPeriod).toEqual({ start: "2025-04-01", end: "2025-04-30", monthKey: "2025-04" });
    expect(f.periodDays).toBe(30);
  });
  it("keeps a mid-month billing cycle", () => {
    const pts = toPoints([["2025-01-15", "2025-02-14"], ["2025-02-15", "2025-03-14"], ["2025-03-15", "2025-04-14"]].map(([s, e], i) => ({ id: `c${i}`, utility: "electricity" as const, periodStart: s, periodEnd: e, units: 100, source: "csv" as const })));
    const f = forecastNext(pts);
    expect(f.targetPeriod).toMatchObject({ start: "2025-04-15", end: "2025-05-14" });
  });
  it("handles bi-monthly billing", () => {
    const pts = toPoints([["2025-01-01", "2025-02-28"], ["2025-03-01", "2025-04-30"], ["2025-05-01", "2025-06-30"]].map(([s, e], i) => ({ id: `b${i}`, utility: "electricity" as const, periodStart: s, periodEnd: e, units: 200, source: "csv" as const })));
    expect(forecastNext(pts).targetPeriod).toMatchObject({ start: "2025-07-01", end: "2025-08-31" });
  });
});

describe("forecastNext", () => {
  it("refuses to forecast without enough history", () => {
    expect(forecastNext(monthly("2025-01", [100, 110])).status).toBe("insufficient_data");
    expect(forecastNext([]).status).toBe("insufficient_data");
  });
  it("gives a tight range around stable consumption", () => {
    const f = forecastNext(monthly("2025-01", [5, 5, 5, 5, 5, 5], { rate: 6, perDay: true }));
    expect(f.status).toBe("ok");
    expect(f.units!.mid).toBeCloseTo(155, 0); // 5 units a day × 31 days in July
    expect(f.units!.high - f.units!.low).toBeLessThan(20);
    expect(f.targetPeriod?.monthKey).toBe("2025-07");
  });
  it("projects upward for steadily increasing consumption", () => {
    const f = forecastNext(monthly("2025-01", [100, 110, 120, 130, 140, 150, 160, 170]));
    expect(f.units!.mid).toBeGreaterThan(165);
  });
  it("keeps low <= mid <= high and never forecasts negative units", () => {
    const f = forecastNext(monthly("2025-01", [300, 200, 100, 40, 10, 5]));
    expect(f.units!.low).toBeGreaterThanOrEqual(0);
    expect(f.units!.low).toBeLessThanOrEqual(f.units!.mid);
    expect(f.units!.mid).toBeLessThanOrEqual(f.units!.high);
  });
  it("lists assumptions and a confidence level", () => {
    const f = forecastNext(monthly("2025-01", [120, 130, 125, 128]));
    expect(f.assumptions.length).toBeGreaterThan(0);
    expect(["low", "medium", "high"]).toContain(f.confidence);
  });
  it("uses the seasonal method when a full year of history shows a pattern", () => {
    const year = [100, 100, 110, 150, 220, 260, 250, 240, 180, 120, 100, 100];
    const f = forecastNext(monthly("2024-01", [...year, ...year]));
    expect(f.status).toBe("ok");
    expect(f.backtest?.some((b) => b.method === "seasonal")).toBe(true);
    expect(f.units!.mid).toBeGreaterThan(90);
    expect(f.units!.mid).toBeLessThan(115); // next month is January
  });
  it("costs the forecast with a tariff when one is supplied, otherwise from the user's own bills", () => {
    const pts = monthly("2025-01", [4, 4, 4, 4], { rate: 6, perDay: true });
    const withTariff = forecastNext(pts, { tariff: tariffFixture({ surcharges: [] }) });
    expect(withTariff.cost?.basis).toBe("tariff");
    const units = withTariff.units!.mid;
    expect(withTariff.cost!.mid).toBeCloseTo(100 + 400 + (units - 100) * 6, 0);
    const derived = forecastNext(pts);
    expect(derived.cost?.basis).toBe("derived_from_bills");
    expect(derived.cost!.mid).toBeCloseTo(derived.units!.mid * 6, 0);
  });
  it("gives no cost when there is neither a tariff nor billed amounts", () => {
    const f = forecastNext(monthly("2025-01", [120, 120, 120, 120]));
    expect(f.status).toBe("ok");
    expect(f.cost ?? null).toBeNull();
  });
});
