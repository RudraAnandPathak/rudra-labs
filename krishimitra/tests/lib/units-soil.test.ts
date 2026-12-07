import { describe, expect, it } from "vitest";
import { areaToM2, areaInAll, M2_PER_ACRE } from "@/lib/units";
import { analyzeSoil, classify, toCanonical, SoilInputError } from "@/lib/soil";
import { CROPS, cropById } from "@/lib/data/crops";

describe("area units", () => {
  it("converts acre and hectare exactly", () => {
    expect(areaToM2({ value: 1, unit: "acre" })).toBeCloseTo(M2_PER_ACRE, 6);
    expect(areaInAll({ value: 1, unit: "hectare" }).acre).toBeCloseTo(2.4711, 3);
  });
  it("requires a custom bigha value", () => {
    expect(() => areaToM2({ value: 2, unit: "bigha_custom" })).toThrow();
    expect(areaToM2({ value: 2, unit: "bigha_custom", customBighaM2: 1000 })).toBe(2000);
  });
  it("rejects zero, negative and NaN areas", () => {
    for (const v of [0, -1, NaN, Infinity]) expect(() => areaToM2({ value: v, unit: "acre" })).toThrow();
  });
  it("UP bigha preset is about 0.625 acre", () => {
    expect(areaInAll({ value: 1, unit: "bigha_up" }).acre).toBeCloseTo(0.625, 2);
  });
});

describe("soil classification boundaries", () => {
  it("classifies pH and EC at the class limits inclusively", () => {
    expect(classify("ph", 6.5)).toBe("acidic");
    expect(classify("ph", 6.51)).toBe("neutral");
    expect(classify("ph", 7.5)).toBe("neutral");
    expect(classify("ec", 1)).toBe("normal");
    expect(classify("ec", 1.01)).toBe("salt_watch");
    expect(classify("ec", 4.01)).toBe("salt_injurious");
  });
  it("classifies nutrient limits as below-limit = low", () => {
    expect(classify("zn", 0.59)).toBe("deficient");
    expect(classify("zn", 0.6)).toBe("sufficient");
    expect(classify("oc", 0.49)).toBe("low");
    expect(classify("oc", 0.5)).toBe("medium");
    expect(classify("n", 279)).toBe("low");
    expect(classify("n", 600)).toBe("high");
  });
  it("converts units", () => {
    expect(toCanonical("ec", 2000, "µS/cm")).toBe(2);
    expect(toCanonical("oc", 5, "g/kg")).toBe(0.5);
    expect(toCanonical("n", 100, "mg/kg")).toBeCloseTo(224, 6);
    expect(toCanonical("zn", 0.8, "ppm")).toBe(0.8);
  });
  it("rejects wrong units and implausible values", () => {
    expect(() => toCanonical("ph", 7, "mg/kg")).toThrow(SoilInputError);
    expect(() => toCanonical("ec", 5, "kg/ha")).toThrow(SoilInputError);
    expect(() => toCanonical("ph", 25)).toThrow(SoilInputError);
    expect(() => toCanonical("ph", NaN)).toThrow(SoilInputError);
  });
});

describe("analyzeSoil", () => {
  it("never treats missing values as zero", () => {
    const r = analyzeSoil({ ph: { value: 7.2 } });
    expect(r.results).toHaveLength(1);
    expect(r.missing.length).toBeGreaterThan(5);
    expect(r.missing.find((m) => m.id === "n")).toBeTruthy();
    expect(r.complete).toBe(false);
  });
  it("treats null and empty as missing", () => {
    const r = analyzeSoil({ ph: { value: null }, ec: { value: "" as unknown as number } });
    expect(r.results).toHaveLength(0);
    expect(r.missing.map((m) => m.id)).toContain("ph");
  });
  it("collects errors without failing the rest", () => {
    const r = analyzeSoil({ ph: { value: 7 }, ec: { value: 3, unit: "kg/ha" } });
    expect(r.results.map((x) => x.id)).toEqual(["ph"]);
    expect(r.errors[0].id).toBe("ec");
  });
  it("flags crop notes for out-of-range pH and high EC", () => {
    const rice = [cropById("rice")!];
    const r = analyzeSoil({ ph: { value: 9.4 }, ec: { value: 9 } }, rice);
    expect(r.cropNotes.some((n) => n.tone !== "good")).toBe(true);
    expect(r.attention.length).toBeGreaterThan(0);
  });
  it("gives every range a source", () => {
    const r = analyzeSoil({ ph: { value: 7 }, oc: { value: 0.4 }, n: { value: 200 } });
    for (const x of r.results) expect(x.rangeSource.en.length).toBeGreaterThan(5);
  });
});

describe("crop data integrity", () => {
  it("has consistent stage shares and kc values", () => {
    for (const c of CROPS) {
      const s = c.stageShare.ini + c.stageShare.dev + c.stageShare.mid + c.stageShare.late;
      expect(s, c.id).toBeCloseTo(1, 2);
      expect(c.durationDays[0], c.id).toBeLessThanOrEqual(c.durationDays[1]);
      expect(c.ph[0], c.id).toBeLessThan(c.ph[1]);
      for (const l of c.resources) expect(l.url, c.id).toMatch(/^https:\/\//);
    }
  });
  it("has both languages for every crop name", () => {
    for (const c of CROPS) { expect(c.name.en).toBeTruthy(); expect(c.name.hi).toBeTruthy(); }
  });
});
