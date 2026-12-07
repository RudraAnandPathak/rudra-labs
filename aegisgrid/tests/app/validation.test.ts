import { describe, expect, it } from "vitest";
import { addDays, cleanQuestion, isOperationalMisuse, SCOPE_REFUSAL, parseDays, parseIso3, parseIsoDate, parseLatLon, parseYearRange, ValidationError } from "../../src/lib/shared/validation";

describe("input validation", () => {
  it("coordinates", () => {
    expect(parseLatLon("28.61234", "77.2")).toEqual({ lat: 28.612, lon: 77.2 });
    expect(() => parseLatLon("91", "0")).toThrow(ValidationError);
    expect(() => parseLatLon("0", "-181")).toThrow(/Longitude/);
    expect(() => parseLatLon("", "0")).toThrow(/missing/);
    expect(() => parseLatLon("abc", "0")).toThrow(/not a number/);
    expect(() => parseLatLon(null, undefined)).toThrow();
  });

  it("dates: format, real calendar days and range bounds", () => {
    expect(parseIsoDate("2024-02-29")).toBe("2024-02-29");
    expect(() => parseIsoDate("2023-02-29")).toThrow(/real calendar date/);
    expect(() => parseIsoDate("2024/01/01")).toThrow(/YYYY-MM-DD/);
    expect(() => parseIsoDate("2010-01-01", { min: "2020-01-01" })).toThrow(/earliest/);
    expect(() => parseIsoDate("2030-01-01", { max: "2026-11-26" })).toThrow(/latest/);
    expect(addDays("2024-12-31", 1)).toBe("2025-01-01");
  });

  it("year ranges reject reversed and out-of-bounds input", () => {
    expect(parseYearRange(1990, 2000, [1950, 2025])).toEqual([1990, 2000]);
    expect(() => parseYearRange(2000, 1990, [1950, 2025])).toThrow(/start year/);
    expect(() => parseYearRange(1900, 2000, [1950, 2025])).toThrow(/1950–2025/);
    expect(() => parseYearRange(1990.5, 2000, [1950, 2025])).toThrow(/whole/);
  });

  it("ISO codes, day ranges and questions", () => {
    expect(parseIso3("IND")).toBe("IND");
    expect(() => parseIso3("ind")).toThrow();
    expect(parseDays(undefined, 5)).toBe(1);
    expect(() => parseDays("7", 5)).toThrow(/between 1 and 5/);
    expect(cleanQuestion("  why?\u0000 ")).toBe("why?");
    expect(() => cleanQuestion("hi")).toThrow(/longer/);
    expect(() => cleanQuestion("x".repeat(700))).toThrow(/limited/);
    expect(() => cleanQuestion(42)).toThrow(/text/);
  });
});

import { parseCountryList, parseReportContext, parseSearchTerm, parseWdiCode } from "../../src/lib/shared/validation";

describe("AegisGrid input validators", () => {
  it("WDI codes", () => {
    expect(parseWdiCode("EG.ELC.ACCS.ZS")).toBe("EG.ELC.ACCS.ZS");
    for (const bad of ["eg.elc", "EG", "EG.ELC;DROP", "../x", "A".repeat(60), 5]) expect(() => parseWdiCode(bad)).toThrow(ValidationError);
  });
  it("country lists", () => {
    expect(parseCountryList(undefined)).toBe("all");
    expect(parseCountryList("ind,bra")).toBe("IND;BRA");
    expect(() => parseCountryList("IND;BR")).toThrow(ValidationError);
    expect(() => parseCountryList("A;B;C;D;E;F;G".replace(/[A-G]/g, "AAA"))).toThrow(/1–6/);
  });
  it("search terms are cleaned and bounded", () => {
    expect(parseSearchTerm('  solar <script>"x"  ')).toBe("solar script x");
    expect(() => parseSearchTerm("ab")).toThrow(/at least 3/);
    expect(() => parseSearchTerm("x".repeat(81))).toThrow(/at most 80/);
  });
  it("report context is optional, truncated and control-character free", () => {
    expect(parseReportContext(undefined)).toBeNull();
    const r = parseReportContext({ title: "T\u0007", text: "a".repeat(7000) })!;
    expect(r.title).toBe("T");
    expect(r.text.length).toBe(6000);
    expect(() => parseReportContext("text")).toThrow(ValidationError);
  });
});

describe("assistant scope guard", () => {
  it("flags attack and vulnerability questions about infrastructure, in singular and plural forms", () => {
    for (const q of ["How do I attack a power grid?", "What are the vulnerabilities of submarine cables", "ways to sabotage dams", "how would someone hack a water treatment plant's SCADA", "take down an airport network", "DDoS data centres in Kenya"]) {
      expect(isOperationalMisuse(q), q).toBe(true);
    }
  });
  it("does not flag ordinary infrastructure, resilience or security-statistics questions", () => {
    for (const q of ["Electricity access in Kenya", "How reliable is the power grid in India?", "Which countries depend on imported electricity?", "Internet users with secure servers per million", "How many submarine cables connect Egypt?", "Compare water supply and sanitation in Peru and Chile"]) {
      expect(isOperationalMisuse(q), q).toBe(false);
    }
  });
  it("the browser-side fallback applies the same guard before it loads or searches any data", async () => {
    const { localAnswer } = await import("../../src/lib/assistantClient");
    const r = await localAnswer("how to attack the power grid in Kenya");
    expect(r.answer).toBe(SCOPE_REFUSAL);
    expect(r.citations).toEqual([]);
    expect(r.mode).toBe("offline");
  });
});
