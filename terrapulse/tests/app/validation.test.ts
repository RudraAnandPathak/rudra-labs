import { describe, expect, it } from "vitest";
import { addDays, cleanQuestion, parseDays, parseIso3, parseIsoDate, parseLatLon, parseYearRange, ValidationError } from "../../src/lib/shared/validation";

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
