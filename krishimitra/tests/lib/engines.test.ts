import { describe, expect, it } from "vitest";
import { advise } from "@/lib/advisor";
import { calculateIrrigation, effectiveRainfall, IrrigationInputError } from "@/lib/irrigation";
import { calculateFertilizer, FertilizerInputError } from "@/lib/fertilizer";
import { calculateEconomics, EconomicsInputError } from "@/lib/economics";
import { generateCalendar, toIcs, toCsv, groupByMonth, groupByWeek, CalendarInputError } from "@/lib/calendar";
import { checkEligibility, filterSchemes } from "@/lib/schemes";
import { SCHEMES } from "@/lib/data/schemes";

const area = { value: 1, unit: "hectare" as const };

describe("advisor", () => {
  it("only returns crops of the chosen season", () => {
    const r = advise({ season: "rabi", soilType: "alluvial", water: "assured", state: "Uttar Pradesh" });
    expect(r.results.length).toBeGreaterThan(0);
    for (const x of r.results) expect(x.crop.seasons).toContain("rabi");
    expect(r.tier).toBe("up");
  });
  it("lists missing inputs and never claims verification", () => {
    const r = advise({ season: "kharif", soilType: "unknown", water: "limited" });
    expect(r.missing.length).toBeGreaterThanOrEqual(3);
    expect(r.tier).toBe("general");
    expect(JSON.stringify(r).toLowerCase()).not.toContain("verified for your");
  });
  it("downgrades a salt-sensitive crop on very saline soil", () => {
    const ok = advise({ season: "kharif", soilType: "alluvial", water: "assured", ecDsm: 0.5 });
    const bad = advise({ season: "kharif", soilType: "alluvial", water: "assured", ecDsm: 12 });
    const get = (r: typeof ok, id: string) => r.results.find((x) => x.crop.id === id)!.score;
    expect(get(bad, "maize")).toBeLessThan(get(ok, "maize"));
  });
  it("does not recommend high-water crops when rainfed", () => {
    const r = advise({ season: "kharif", soilType: "alluvial", water: "rainfed" });
    for (const x of r.results.filter((y) => y.crop.waterNeed === "high" && !y.crop.rainfedPossible)) expect(x.suitability).toBe("not_recommended");
  });
  it("rejects impossible pH and EC", () => {
    expect(() => advise({ season: "rabi", soilType: "loam", water: "assured", ph: 20 })).toThrow();
    expect(() => advise({ season: "rabi", soilType: "loam", water: "assured", ecDsm: -1 })).toThrow();
  });
  it("contains no yield or income numbers", () => {
    const r = advise({ season: "rabi", soilType: "loam", water: "assured" });
    expect(JSON.stringify(r.results.map((x) => [x.reasons, x.cautions]))).not.toMatch(/quintal|₹|income|profit/i);
  });
});

describe("irrigation", () => {
  const base = { cropId: "wheat", stage: "mid" as const, soilType: "loam" as const, area, method: "surface" as const, et0MmPerDay: 4, et0Source: "user" as const, periodDays: 10, rainfallMm: 0 };
  it("computes ETc = Kc x ET0 and gross = net / efficiency", () => {
    const r = calculateIrrigation(base);
    expect(r.etcMmPerDay).toBeCloseTo(r.kc * 4, 1);
    expect(r.netIrrigationMm).toBeCloseTo(r.etcPeriodMm, 1);
    expect(r.grossIrrigationMm).toBeCloseTo(r.netIrrigationMm / 0.6, 0);
    expect(r.volumeM3).toBeCloseTo((r.grossIrrigationMm * 10000) / 1000, 0);
  });
  it("drip needs less water than surface", () => {
    expect(calculateIrrigation({ ...base, method: "drip" }).grossIrrigationMm).toBeLessThan(calculateIrrigation(base).grossIrrigationMm);
  });
  it("effective rainfall formula and zero-need case", () => {
    expect(effectiveRainfall(0, 10)).toBe(0);
    expect(effectiveRainfall(10, 30)).toBe(0); // 0.6*10-10 < 0
    expect(effectiveRainfall(100, 30)).toBeCloseTo(56, 5);
    const r = calculateIrrigation({ ...base, rainfallMm: 300, periodDays: 10 });
    expect(r.netIrrigationMm).toBe(0);
    expect(r.notes.length).toBeGreaterThan(0);
  });
  it("gives an interval for surface irrigation and none for flooded rice", () => {
    expect(calculateIrrigation(base).interval.days).toBeGreaterThanOrEqual(1);
    expect(calculateIrrigation({ ...base, cropId: "rice" }).interval.days).toBeNull();
  });
  it("labels the result approximate and lists assumptions", () => {
    const r = calculateIrrigation(base);
    expect(r.label.en.toLowerCase()).toContain("approximate");
    expect(r.assumptions.length).toBeGreaterThanOrEqual(4);
  });
  it("rejects invalid input", () => {
    for (const bad of [{ cropId: "nope" }, { periodDays: 0 }, { periodDays: 100 }, { et0MmPerDay: -1 }, { et0MmPerDay: 40 }, { rainfallMm: -5 }, { area: { value: 0, unit: "acre" as const } }, { efficiencyOverride: 0.1 }])
      expect(() => calculateIrrigation({ ...base, ...bad })).toThrow(IrrigationInputError);
  });
});

describe("fertilizer calculator", () => {
  const req = { n: 120, p2o5: 60, k2o: 40 };
  it("computes product quantities with nutrient credit", () => {
    const r = calculateFertilizer({ area, requirementKgPerHa: req, recommendationSource: "soil_health_card", products: [{ productId: "dap", covers: "p2o5" }, { productId: "mop", covers: "k2o" }, { productId: "urea", covers: "n" }] });
    const dap = r.lines.find((l) => l.covers === "p2o5")!;
    expect(dap.kgPerHa).toBeCloseTo(60 / 0.46, 1);
    const urea = r.lines.find((l) => l.covers === "n")!;
    expect(urea.kgPerHa).toBeCloseTo((120 - (60 / 0.46) * 0.18) / 0.46, 0); // DAP nitrogen credited
    expect(r.balanceKgPerHa.p2o5).toBeCloseTo(0, 1);
    expect(r.official).toBe(true);
  });
  it("scales totals by area", () => {
    const r = calculateFertilizer({ area: { value: 2, unit: "hectare" }, requirementKgPerHa: { n: 46 }, recommendationSource: "kvk_advice", products: [{ productId: "urea", covers: "n" }] });
    expect(r.lines[0].kgPerHa).toBe(100);
    expect(r.lines[0].kgTotal).toBe(200);
  });
  it("warns when a requirement is not covered or a product overshoots", () => {
    const r = calculateFertilizer({ area, requirementKgPerHa: { n: 50, k2o: 40 }, recommendationSource: "own_figure", products: [{ productId: "urea", covers: "n" }] });
    expect(r.warnings.some((w) => w.en.includes("K2O"))).toBe(true);
    expect(r.official).toBe(false);
  });
  it("never invents a dose: no requirement means an error", () => {
    expect(() => calculateFertilizer({ area, requirementKgPerHa: {}, recommendationSource: "own_figure", products: [{ productId: "urea", covers: "n" }] })).toThrow(FertilizerInputError);
    expect(() => calculateFertilizer({ area, requirementKgPerHa: { n: 0 }, recommendationSource: "own_figure", products: [{ productId: "urea", covers: "n" }] })).toThrow(FertilizerInputError);
  });
  it("validates products and numbers", () => {
    const o = { area, recommendationSource: "own_figure" as const };
    expect(() => calculateFertilizer({ ...o, requirementKgPerHa: { n: 50 }, products: [] })).toThrow(FertilizerInputError);
    expect(() => calculateFertilizer({ ...o, requirementKgPerHa: { n: 50 }, products: [{ productId: "xx", covers: "n" }] })).toThrow(FertilizerInputError);
    expect(() => calculateFertilizer({ ...o, requirementKgPerHa: { n: 50 }, products: [{ productId: "mop", covers: "n" }] })).toThrow(FertilizerInputError);
    expect(() => calculateFertilizer({ ...o, requirementKgPerHa: { n: -5 }, products: [{ productId: "urea", covers: "n" }] })).toThrow(FertilizerInputError);
    expect(() => calculateFertilizer({ ...o, requirementKgPerHa: { n: 5000 }, products: [{ productId: "urea", covers: "n" }] })).toThrow(FertilizerInputError);
  });
  it("supports a custom product and rejects bad percentages", () => {
    const r = calculateFertilizer({ area, requirementKgPerHa: { n: 20 }, recommendationSource: "own_figure", products: [{ custom: { name: "Mine", composition: { n: 20 } }, covers: "n" }] });
    expect(r.lines[0].kgPerHa).toBe(100);
    expect(() => calculateFertilizer({ area, requirementKgPerHa: { n: 20 }, recommendationSource: "own_figure", products: [{ custom: { name: "Bad", composition: { n: 120 } }, covers: "n" }] })).toThrow(FertilizerInputError);
  });
});

describe("economics", () => {
  const input = { name: "Wheat", area: { value: 2, unit: "acre" as const }, costs: { seed: 2000, labour: 4000, fertilizer: 6000 }, expectedYieldQuintal: 40, pricePerQuintal: 2500 };
  it("computes totals, break-even and margin", () => {
    const r = calculateEconomics(input);
    expect(r.totalCost).toBe(12000);
    expect(r.grossRevenue).toBe(100000);
    expect(r.netRevenue).toBe(88000);
    expect(r.breakEvenPricePerQuintal).toBe(300);
    expect(r.breakEvenYieldQuintal).toBe(4.8);
    expect(r.profitMarginPct).toBe(88);
    expect(r.costPerAcre).toBe(6000);
    expect(r.costBreakdown.reduce((s, c) => s + c.share, 0)).toBeCloseTo(100, 0);
  });
  it("handles zero yield, zero price and losses", () => {
    expect(calculateEconomics({ ...input, expectedYieldQuintal: 0 }).breakEvenPricePerQuintal).toBeNaN();
    expect(calculateEconomics({ ...input, pricePerQuintal: 0 }).profitMarginPct).toBeNull();
    expect(calculateEconomics({ ...input, pricePerQuintal: 100 }).netRevenue).toBeLessThan(0);
  });
  it("rejects negative or absurd inputs", () => {
    expect(() => calculateEconomics({ ...input, costs: { seed: -1 } })).toThrow(EconomicsInputError);
    expect(() => calculateEconomics({ ...input, expectedYieldQuintal: -1 })).toThrow(EconomicsInputError);
    expect(() => calculateEconomics({ ...input, area: { value: 0, unit: "acre" } })).toThrow(EconomicsInputError);
  });
  it("labels the result as based on user input", () => {
    expect(calculateEconomics(input).label.en).toContain("you entered");
  });
});

describe("calendar", () => {
  it("generates sorted tasks from sowing to harvest", () => {
    const p = generateCalendar("wheat", "2026-11-20");
    expect(p.tasks[0].kind).toBe("sowing");
    expect(p.tasks[p.tasks.length - 1].kind).toBe("harvest");
    const dates = p.tasks.map((t) => t.date);
    expect([...dates].sort()).toEqual(dates);
    expect(p.durationAssumed).toBe(true);
  });
  it("uses a user-supplied duration and says so", () => {
    const p = generateCalendar("wheat", "2026-11-20", 120);
    expect(p.harvestDate).toBe("2027-03-20");
    expect(p.durationAssumed).toBe(false);
  });
  it("validates dates, crop and duration", () => {
    expect(() => generateCalendar("wheat", "2026-02-30")).toThrow(CalendarInputError);
    expect(() => generateCalendar("wheat", "20/11/2026")).toThrow(CalendarInputError);
    expect(() => generateCalendar("zzz", "2026-11-20")).toThrow(CalendarInputError);
    expect(() => generateCalendar("wheat", "2026-11-20", 5)).toThrow(CalendarInputError);
  });
  it("exports valid ICS and CSV, escaping special characters", () => {
    const p = generateCalendar("wheat", "2026-11-20", 120);
    const ics = toIcs(p, "en", new Set(["sow"]));
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.match(/BEGIN:VEVENT/g)!.length).toBe(p.tasks.length);
    expect(ics).toContain("[Done]");
    const csv = toCsv(p, "en", new Set(["sow"]));
    expect(csv.split("\n")[0]).toBe("date,task,type,note,done");
    expect(csv).toContain(",yes");
  });
  it("groups by month and week", () => {
    const p = generateCalendar("wheat", "2026-11-20", 120);
    expect(Object.keys(groupByMonth(p.tasks)).length).toBeGreaterThanOrEqual(4);
    for (const k of Object.keys(groupByWeek(p.tasks))) expect(new Date(k + "T00:00:00Z").getUTCDay()).toBe(1);
  });
});

describe("schemes and eligibility", () => {
  const base = { ownsLand: "yes", tenantOrSharecropper: "no", landHectares: 1, hasBankAccount: "yes", hasAadhaar: "yes", isInstitutionalOrIncomeTaxPayer: "no", growsNotifiedCrop: "yes", hasInfrastructureProject: "no", interestedInMicroIrrigation: "unsure" } as const;
  const by = (r: ReturnType<typeof checkEligibility>, id: string) => r.find((x) => x.scheme.id === id)!;
  it("covers every scheme", () => { expect(checkEligibility(base)).toHaveLength(SCHEMES.length); });
  it("PM-KISAN: landholder qualifies, excluded categories do not, landless do not", () => {
    expect(by(checkEligibility(base), "pm-kisan").outcome).toBe("likely");
    expect(by(checkEligibility({ ...base, isInstitutionalOrIncomeTaxPayer: "yes" }), "pm-kisan").outcome).toBe("unlikely");
    expect(by(checkEligibility({ ...base, ownsLand: "no", tenantOrSharecropper: "yes" }), "pm-kisan").outcome).toBe("unlikely");
  });
  it("asks for more information rather than guessing", () => {
    const r = checkEligibility({ ...base, ownsLand: "unsure", isInstitutionalOrIncomeTaxPayer: "unsure", growsNotifiedCrop: "unsure" });
    expect(by(r, "pm-kisan").outcome).toBe("need_info");
    expect(by(r, "pmfby").outcome).toBe("need_info");
    expect(by(r, "pm-kisan").missing.length).toBeGreaterThan(0);
  });
  it("PMFBY depends on a notified crop; tenants are covered by KCC", () => {
    expect(by(checkEligibility({ ...base, growsNotifiedCrop: "no" }), "pmfby").outcome).toBe("unlikely");
    expect(by(checkEligibility({ ...base, ownsLand: "no", tenantOrSharecropper: "yes" }), "kcc").outcome).toBe("likely");
  });
  it("rejects an impossible land size", () => { expect(() => checkEligibility({ ...base, landHectares: -2 })).toThrow(); });
  it("scheme data: official https links, both languages, compiled date, no live-verification claim", () => {
    for (const s of SCHEMES) {
      expect(s.officialLinks.length).toBeGreaterThan(0);
      for (const l of s.officialLinks) expect(l.url).toMatch(/^https:\/\//);
      expect(s.name.hi).toBeTruthy();
      expect(s.compiled).toMatch(/^\d{4}-\d{2}$/);
      expect(JSON.stringify(s).toLowerCase()).not.toContain("verified live");
    }
  });
  it("search and category filters", () => {
    expect(filterSchemes("kisan", null).length).toBeGreaterThan(0);
    expect(filterSchemes("", "insurance").every((s) => s.category === "insurance")).toBe(true);
    expect(filterSchemes("zzzzzz", null)).toHaveLength(0);
  });
});
