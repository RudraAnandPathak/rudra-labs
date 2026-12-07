import { describe, expect, it } from "vitest";
import { buildReport, reportDigest, reportRows } from "../../src/lib/report";
import type { Indicator } from "../../src/lib/shared/types";

const ind = { id: "elec_access", title: "Access to electricity", unit: "% of population", category: "energy", provider: "World Bank", origin_url: "https://data.worldbank.org/indicator/EG.ELC.ACCS.ZS",
  collected_at: "2026-11-26", higher_is: "better", limitations: ["Access is not reliability."],
  data: { AAA: [[2008, 40], [2012, 50], [2020, 70]], BBB: [[2015, 90], [2022, 95]], CCC: [[1995, 10]] }, groups: { WLD: [[2010, 80], [2020, 90]] } } as unknown as Indicator;
const names: Record<string, string> = { AAA: "Alpha", BBB: "Beta", CCC: "Gamma", WLD: "World" };
const name = (i: string) => names[i] ?? i;

describe("Report Studio model", () => {
  const r = buildReport({ countries: ["AAA", "BBB", "CCC"], indicators: ["elec_access"], start: 2010, end: 2024 }, { elec_access: ind }, name, new Date("2026-11-26T00:00:00Z"));

  it("uses first and last observations inside the period only", () => {
    const i = r.indicators[0];
    expect(i.cells.AAA).toEqual({ start: [2012, 50], end: [2020, 70], change: 20 });
    expect(i.cells.BBB).toEqual({ start: [2015, 90], end: [2022, 95], change: 5 });
    expect(i.cells.CCC).toEqual({ start: null, end: null, change: null });
    expect(i.missing).toEqual(["CCC"]);
  });

  it("writes factual observations including missing data and differing years", () => {
    const o = r.indicators[0].observations.join(" ");
    expect(o).toContain("Highest latest value: Beta, 95.0 % of population (2022)");
    expect(o).toContain("Largest change in the period: Alpha, +20.0");
    expect(o).toContain("No data in 2010–2024 for Gamma");
    expect(o).toContain("Latest years differ");
  });

  it("includes summary, sources with dates, methodology and limitations", () => {
    expect(r.summary[1]).toContain("2 of 3");
    expect(r.sources).toEqual([{ provider: "World Bank", title: "Access to electricity", url: ind.origin_url, collected: "2026-11-26" }]);
    expect(r.methodology.length).toBeGreaterThan(1);
    expect(r.limitations.length).toBeGreaterThan(1);
    expect(r.generated).toBe("2026-11-26T00:00:00.000Z");
  });

  it("supports published aggregates such as WLD", () => {
    const w = buildReport({ countries: ["WLD"], indicators: ["elec_access"], start: 2000, end: 2025 }, { elec_access: ind }, name);
    expect(w.indicators[0].cells.WLD.change).toBe(10);
  });

  it("validates the selection", () => {
    expect(() => buildReport({ countries: [], indicators: ["x"], start: 2000, end: 2010 }, {}, name)).toThrow(/country/);
    expect(() => buildReport({ countries: ["AAA"], indicators: [], start: 2000, end: 2010 }, {}, name)).toThrow(/indicator/);
    expect(() => buildReport({ countries: ["AAA"], indicators: ["elec_access"], start: 2020, end: 2010 }, { elec_access: ind }, name)).toThrow(/start year/);
  });

  it("CSV rows and assistant digest", () => {
    const rows = reportRows(r, name);
    expect(rows[0][0]).toBe("indicator");
    expect(rows.length).toBe(1 + 3);
    expect(rows[1]).toEqual(["Access to electricity", "% of population", "AAA", "Alpha", 2012, 50, 2020, 70, 20, "World Bank", ind.origin_url, "2026-11-26"]);
    expect(reportDigest(r, name)).toContain("Gamma no data");
  });
});

import { pdfSafe, reportPdf } from "../../src/lib/pdf";
describe("PDF export", () => {
  it("maps characters Helvetica cannot draw", () => {
    expect(pdfSafe("−19.2 ≥10 MW CO₂ – ok")).toBe("-19.2 >=10 MW CO2 – ok");
    expect(pdfSafe("日本")).toBe("??");
  });
  it("produces a multi-section PDF document", () => {
    const r = buildReport({ countries: ["AAA", "BBB"], indicators: ["elec_access"], start: 2010, end: 2024 }, { elec_access: ind }, name);
    const doc = reportPdf(r, name, { elec_access: null });
    const out = doc.output("arraybuffer");
    expect(new TextDecoder().decode(new Uint8Array(out).slice(0, 5))).toBe("%PDF-");
    expect(doc.getNumberOfPages()).toBeGreaterThanOrEqual(1);
  });
});
