import { describe, expect, it } from "vitest";
import { checkEligibility, findConflicts, ProfileSchema } from "../../lib/engine/eligibility";
import { SERVICE_BY_ID } from "../../lib/data";

const kmy = SERVICE_BY_ID["in-pm-kmy"];
const kisan = SERVICE_BY_ID["in-pm-kisan-registration"];
const dl = SERVICE_BY_ID["up-driving-licence"];

describe("eligibility engine", () => {
  it("all stated rules pass but the dataset does not claim to list every criterion -> needs official verification", () => {
    const r = checkEligibility(kmy, { ageYears: 30, landHectares: 1, inLandRecords2019: true, coveredOtherSocialSecurity: false });
    expect(kmy.rulesComplete).toBe(false);
    expect(r.checks.every((c) => c.result === "pass")).toBe(true);
    expect(r.status).toBe("needs_official_verification");
    expect(r.statedCriteria.length).toBeGreaterThan(0);
  });
  it("potentially eligible is reachable only when the rule set is complete", () => {
    const complete = { ...kmy, rulesComplete: true };
    expect(checkEligibility(complete, { ageYears: 30, landHectares: 1, inLandRecords2019: true, coveredOtherSocialSecurity: false }).status).toBe("potentially_eligible");
  });
  it("clear failure on a rule without exceptions -> ineligible", () => {
    expect(checkEligibility(kmy, { ageYears: 55, landHectares: 1, inLandRecords2019: true, coveredOtherSocialSecurity: false }).status).toBe("ineligible");
  });
  it("missing information -> more info needed, and says what is missing", () => {
    const r = checkEligibility(kmy, {});
    expect(r.status).toBe("more_info_needed");
    expect(r.missing.length).toBeGreaterThan(0);
  });
  it("fail on a rule with stated exceptions -> needs official verification", () => {
    const r = checkEligibility(kisan, { constitutionalPostHolder: true });
    expect(r.status).toBe("needs_official_verification");
  });
  it("conflicting answers are surfaced", () => {
    const p = { landholdingFamily: false, landHectares: 2 };
    expect(findConflicts(p).length).toBeGreaterThan(0);
    expect(checkEligibility(kmy, p).status).toBe("more_info_needed");
  });
  it("driving licence: learner licence under 30 days fails, 45 passes", () => {
    expect(checkEligibility(dl, { learnerLicenceDays: 10 }).status).not.toBe("potentially_eligible");
    const ok = checkEligibility(dl, { learnerLicenceDays: 45 });
    expect(ok.checks[0].result).toBe("pass");
    expect(checkEligibility(dl, { learnerLicenceDays: 10 }).status).toBe("ineligible");
  });
  it("service with no stated rules never claims eligibility", () => {
    const r = checkEligibility(SERVICE_BY_ID["up-income-certificate"], { ageYears: 30 });
    expect(r.status).not.toBe("potentially_eligible");
    expect(r.status).not.toBe("ineligible");
  });
  it("profile schema is strict and bounded", () => {
    expect(ProfileSchema.safeParse({ ageYears: 200 }).success).toBe(false);
    expect(ProfileSchema.safeParse({ income: 5 }).success).toBe(false);
    expect(ProfileSchema.safeParse({ ageYears: 30 }).success).toBe(true);
  });
});

describe("hard exclusion without exceptions", () => {
  it("institutional landholder is a plain ineligible", () => {
    expect(checkEligibility(kisan, { institutionalLandholder: true }).status).toBe("ineligible");
  });
});
