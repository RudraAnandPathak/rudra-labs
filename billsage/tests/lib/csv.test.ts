import { describe, expect, it } from "vitest";
import { CSV_TEMPLATE, MAX_CSV_ROWS, historyToCsv, parseHistoryCsv } from "../../lib/csv";

describe("parseHistoryCsv", () => {
  it("parses a valid file", () => {
    const r = parseHistoryCsv("utility,period_start,period_end,units,amount\nelectricity,2025-01-01,2025-01-31,120,\"1,050.50\"\nelectricity,2025-02-01,2025-02-28,100,900");
    expect(r.errors).toEqual([]);
    expect(r.points).toHaveLength(2);
    expect(r.points[0]).toMatchObject({ units: 120, amount: 1050.5, source: "csv" });
  });
  it("accepts semicolons, DD/MM/YYYY dates and column aliases", () => {
    const r = parseHistoryCsv("type;from;to;kwh;cost\nelectricity;01/03/2025;31/03/2025;80;640");
    expect(r.errors).toEqual([]);
    expect(r.points[0]).toMatchObject({ periodStart: "2025-03-01", periodEnd: "2025-03-31", units: 80 });
  });
  it("reports bad rows by line number and keeps the good ones", () => {
    const r = parseHistoryCsv("utility,period_start,period_end,units,amount\nelectricity,2025-01-01,2025-01-31,abc,100\nelectricity,2025-02-01,2025-02-28,100,900\nelectricity,not-a-date,2025-03-31,50,10");
    expect(r.points).toHaveLength(1);
    expect(r.errors.map((e) => e.line)).toEqual([2, 4]);
  });
  it("rejects a file with no recognisable columns", () => {
    const r = parseHistoryCsv("foo,bar\n1,2");
    expect(r.points).toHaveLength(0);
    expect(r.errors[0].message).toMatch(/column/i);
  });
  it("rejects an empty file and a header-only template", () => {
    expect(parseHistoryCsv("").points).toHaveLength(0);
    expect(parseHistoryCsv("").errors.length).toBeGreaterThan(0);
    expect(parseHistoryCsv(CSV_TEMPLATE).points).toHaveLength(0);
  });
  it("rejects negative units and flags duplicate periods", () => {
    const r = parseHistoryCsv("utility,period_start,period_end,units,amount\nelectricity,2025-01-01,2025-01-31,-5,10\nelectricity,2025-02-01,2025-02-28,10,1\nelectricity,2025-02-01,2025-02-28,12,1");
    expect(r.points).toHaveLength(1);
    expect(r.errors).toHaveLength(2);
  });
  it("rejects too many rows", () => {
    const rows = Array.from({ length: MAX_CSV_ROWS + 5 }, () => "electricity,2025-01-01,2025-01-31,1,1");
    const r = parseHistoryCsv(["utility,period_start,period_end,units,amount", ...rows].join("\n"));
    expect(r.errors.some((e) => /rows/i.test(e.message))).toBe(true);
  });
  it("handles a UTF-8 byte order mark and Windows line endings", () => {
    const r = parseHistoryCsv("﻿utility,period_start,period_end,units,amount\r\nelectricity,2025-01-01,2025-01-31,10,50\r\n");
    expect(r.points).toHaveLength(1);
  });
});

describe("historyToCsv", () => {
  it("round-trips", () => {
    const r = parseHistoryCsv("utility,period_start,period_end,units,amount\nelectricity,2025-01-01,2025-01-31,120,1050.5");
    expect(parseHistoryCsv(historyToCsv(r.points)).points[0]).toMatchObject({ units: 120, amount: 1050.5 });
  });
  it("neutralises spreadsheet formulas", () => {
    const out = historyToCsv([{ id: "1", utility: "electricity", periodEnd: "2025-01-31", units: 1, source: "csv", billId: "=HYPERLINK(\"x\")" }]);
    expect(out).not.toMatch(/(^|,)=/);
  });
});
