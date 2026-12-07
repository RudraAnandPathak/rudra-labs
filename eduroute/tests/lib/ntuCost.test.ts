import { describe, expect, it } from "vitest";
import { estimate, rateStaleness } from "../../src/lib/ntuCost";

const base = { tuitionPerYear: 21400, hallPerMonth: 494, hallMonths: 10, foodPerYear: 0, transportPerYear: 0, insurancePerYear: 0, otherPerYear: 0, studentPassOnce: 0, years: 4, includeHousing: true };
describe("NTU cost estimate", () => {
  it("adds food, transport, insurance, other costs and a one-off Student's Pass cost, all user-entered", () => {
    const r = estimate({ ...base, foodPerYear: 4000, transportPerYear: 500, insurancePerYear: 300, otherPerYear: 700, studentPassOnce: 100, years: 2 }, null);
    expect(r.grossAnnualSgd).toBe(21400 + 4940 + 4000 + 500 + 300 + 700); expect(r.totalSgd).toBe(r.annualSgd * 2 + 100);
  });
  it("applies a smaller scholarship scenario without going negative", () => {
    const r = estimate({ ...base, years: 1, scholarship: { tuitionCovered: false, allowancePerYear: 2000, oneOff: 500 } }, null);
    expect(r.annualSgd).toBe(26340 - 2000); expect(r.totalSgd).toBe(26340 - 2000 - 500);
  });
  it("applies a scholarship scenario: tuition covered plus allowance, never below zero, one-off allowance once", () => {
    const r = estimate({ ...base, years: 4, scholarship: { tuitionCovered: true, allowancePerYear: 6500, oneOff: 2000 } }, null);
    expect(r.scholarshipOffsetAnnual).toBe(26340); expect(r.annualSgd).toBe(0); expect(r.totalSgd).toBe(0);
  });
  it("adds tuition and hall rent per year and multiplies by years", () => {
    const r = estimate(base, null);
    expect(r.annualSgd).toBe(21400 + 4940); expect(r.totalSgd).toBe((21400 + 4940) * 4); expect(r.annualInr).toBeNull();
  });
  it("converts with the cited reference rate and omits housing when switched off", () => {
    const r = estimate({ ...base, includeHousing: false, years: 1 }, 72.1087);
    expect(r.annualSgd).toBe(21400); expect(r.annualInr).toBe(Math.round(21400 * 72.1087));
  });
  it("never goes negative and treats years below 1 as 1", () => {
    const r = estimate({ ...base, tuitionPerYear: -5, hallPerMonth: -1, years: 0 }, null);
    expect(r.annualSgd).toBe(0); expect(r.totalSgd).toBe(0);
  });
  it("flags a reference rate older than 14 days", () => {
    expect(rateStaleness({ asOf: "2026-11-27" }, "2026-11-30")).toEqual({ days: 3, stale: false });
    expect(rateStaleness({ asOf: "2026-11-01" }, "2026-11-30").stale).toBe(true);
  });
});
