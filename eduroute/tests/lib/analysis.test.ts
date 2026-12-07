import { describe, expect, it } from "vitest";
import { ix } from "../helpers";
import { assessUniversity, checkRequirement, EMPTY_PROFILE, NO_GUARANTEE, profileIsEmpty, profileOverview, type Profile } from "../../src/lib/analyzer";
import { checkEligibility } from "../../src/lib/eligibility";
import { compareUniversities } from "../../src/lib/compare";
import { estimateCost } from "../../src/lib/costs";

const P = (o: Partial<Profile>): Profile => ({ ...EMPTY_PROFILE, ...o });
const req = (id: string) => ix.data.requirements.find((r) => r.id === id)!;
const toronto = ix.universityById.get("toronto")!, tum = ix.universityById.get("tum")!, delft = ix.universityById.get("delft")!, mit = ix.universityById.get("mit")!, kaist = ix.universityById.get("kaist")!;

describe("profile analyzer: single requirement checks", () => {
  const ielts = ix.data.requirements.find((r) => r.universityId === "toronto" && r.test === "IELTS Academic")!;
  it("meets when overall and lowest band reach the minimums", () => expect(checkRequirement(P({ ieltsOverall: 7, ieltsLowest: 6.5 }), ielts).status).toBe("meets"));
  it("does not meet when overall is below the minimum", () => expect(checkRequirement(P({ ieltsOverall: 6 }), ielts)).toMatchObject({ status: "does_not_meet" }));
  it("does not meet when the lowest band is below the section minimum", () => expect(checkRequirement(P({ ieltsOverall: 7, ieltsLowest: 5.5 }), ielts).status).toBe("does_not_meet"));
  it("is insufficient when the lowest band is missing but a section minimum applies", () => { const c = checkRequirement(P({ ieltsOverall: 7 }), ielts); expect(c.status).toBe("insufficient"); expect(c.explanation).toMatch(/lowest section/); });
  it("is insufficient when no score was entered for that test", () => expect(checkRequirement(P({}), ielts).status).toBe("insufficient"));
  it("treats the two TOEFL scales as different tests", () => {
    const legacy = ix.data.requirements.find((r) => r.universityId === "toronto" && r.test === "TOEFL iBT")!, nu = ix.data.requirements.find((r) => r.universityId === "toronto" && r.test === "TOEFL iBT (1–6 scale)")!;
    expect(legacy.minOverall).toBe(89); expect(nu.minOverall).toBe(4.5);
    expect(checkRequirement(P({ toefl120: 95 }), legacy).status).toBe("meets"); expect(checkRequirement(P({ toefl120: 95 }), nu).status).toBe("insufficient");
    expect(checkRequirement(P({ toefl6: 5 }), nu).status).toBe("meets"); expect(checkRequirement(P({ toefl6: 4 }), nu).status).toBe("does_not_meet");
  });
  it("applies SAT/ACT as a required-test presence check, never a score cutoff", () => {
    const m = ix.data.requirements.find((r) => r.universityId === "mit" && r.requiredTests)!;
    expect(checkRequirement(P({ sat: 1200 }), m).status).toBe("meets"); expect(checkRequirement(P({ act: 20 }), m).status).toBe("meets"); expect(checkRequirement(P({}), m).status).toBe("insufficient");
    expect(checkRequirement(P({ sat: 1200 }), m).explanation).toMatch(/no cutoff/);
  });
});
describe("profile analyzer: university verdicts", () => {
  it("meets published requirements when one accepted English test is met", () => {
    const a = assessUniversity(ix, P({ ieltsOverall: 7, ieltsLowest: 6.5, targetLevel: "bachelors" }), toronto);
    expect(a.verdict).toBe("meets_published"); expect(a.scope).toMatch(/Academic requirements are not in EduRoute/);
    expect(a.notRecorded.join(" ")).toMatch(/Academic and grade requirements/);
  });
  it("English tests are alternatives: failing one but meeting another still meets", () => {
    const a = assessUniversity(ix, P({ ieltsOverall: 6, toefl120: 100 }), tum);
    expect(a.checks.map((c) => c.status).sort()).toEqual(["does_not_meet", "meets"]); expect(a.verdict).toBe("meets_published");
  });
  it("does not meet when every entered test fails", () => expect(assessUniversity(ix, P({ ieltsOverall: 5.5, toefl120: 70 }), tum).verdict).toBe("does_not_meet"));
  it("is insufficient with no scores entered", () => expect(assessUniversity(ix, P({}), tum).verdict).toBe("insufficient_information"));
  it("is insufficient when the university has no recorded requirements", () => { const a = assessUniversity(ix, P({ ieltsOverall: 9 }), kaist); expect(a.verdict).toBe("insufficient_information"); expect(a.checks).toEqual([]); });
  it("respects the target level (Delft records are master's only)", () => {
    expect(assessUniversity(ix, P({ ieltsOverall: 7.5, ieltsLowest: 7, targetLevel: "masters" }), delft).verdict).toBe("meets_published");
    expect(assessUniversity(ix, P({ ieltsOverall: 7.5, ieltsLowest: 7, targetLevel: "bachelors" }), delft).checks).toEqual([]);
  });
  it("Delft's strict minimum rejects 6.5", () => expect(assessUniversity(ix, P({ ieltsOverall: 6.5, ieltsLowest: 6.5, targetLevel: "masters" }), delft).verdict).toBe("does_not_meet"));
  it("MIT needs both SAT/ACT presence and nothing else recorded", () => {
    expect(assessUniversity(ix, P({ sat: 1500 }), mit).verdict).toBe("meets_published"); expect(assessUniversity(ix, P({}), mit).verdict).toBe("insufficient_information");
  });
  it("never claims admission odds", () => {
    const text = JSON.stringify(ix.data.universities.map((u) => assessUniversity(ix, P({ ieltsOverall: 8, ieltsLowest: 8, sat: 1600, toefl120: 120, targetLevel: "masters" }), u)));
    expect(text).not.toMatch(/probab|chance of|likely to be admitted|you will be admitted|you qualify|accepted!/i); expect(NO_GUARANTEE).toMatch(/does not guarantee admission/);
  });
});
describe("profile overview", () => {
  it("describes what was entered without ranking against others", () => {
    const o = profileOverview(P({ resultsType: "gpa", gpa: 3.8, gpaScale: 4, ieltsOverall: 7, extracurriculars: "Robotics club\nDebate", research: "Lab project" }));
    expect(o.filled).toBe(4); expect(o.strengths.find((s) => s.area === "Activities")!.summary).toBe("2 listed"); expect(o.note).toMatch(/does not estimate your chances/);
  });
  it("detects an empty profile", () => { expect(profileIsEmpty(EMPTY_PROFILE)).toBe(true); expect(profileIsEmpty(P({ sat: 1 }))).toBe(false); });
});
describe("scholarship eligibility checker", () => {
  const gates = ix.scholarshipById.get("gates-cambridge")!, csc = ix.scholarshipById.get("csc-commonwealth-masters")!, mitAid = ix.scholarshipById.get("mit-financial-aid")!;
  it("meets stated criteria only when every checkable criterion is met", () => expect(checkEligibility(gates, { nationality: "IN", level: "masters", familyIncomeUsd: null }).status).toBe("meets_stated"));
  it("does not meet when the nationality is excluded", () => { const r = checkEligibility(gates, { nationality: "GB", level: "masters", familyIncomeUsd: null }); expect(r.status).toBe("does_not_meet"); expect(r.criteria.find((c) => c.criterion === "Nationality")!.detail).toMatch(/excluded/); });
  it("does not meet when the level is not covered", () => expect(checkEligibility(gates, { nationality: "IN", level: "bachelors", familyIncomeUsd: null }).status).toBe("does_not_meet"));
  it("is insufficient without enough information", () => { expect(checkEligibility(gates, { nationality: "", level: "", familyIncomeUsd: null }).status).toBe("insufficient"); });
  it("never says a group-based scholarship is met", () => expect(checkEligibility(csc, { nationality: "KE", level: "masters", familyIncomeUsd: null }).status).toBe("insufficient"));
  it("treats need-based aid as insufficient even with an income entered", () => expect(checkEligibility(mitAid, { nationality: "IN", level: "bachelors", familyIncomeUsd: 50000 }).status).toBe("insufficient"));
  it("always carries the caution that it does not say you qualify", () => expect(checkEligibility(gates, { nationality: "IN", level: "masters", familyIncomeUsd: null }).caution).toMatch(/never says you qualify/));
});
describe("comparison", () => {
  it("builds aligned rows and flags missing data", () => {
    const r = compareUniversities(ix, ["tum", "delft", "kaist"], "masters");
    expect(r.rows.every((row) => row.cells.length === 3)).toBe(true);
    const type = r.rows.find((x) => x.key === "type")!; expect(type.cells[2]).toMatchObject({ text: "Information unavailable", missing: true });
    expect(r.rows.find((x) => x.key === "country")!.differs).toBe(true); expect(r.missingCount).toBeGreaterThan(5);
  });
  it("limits to four universities and ignores unknown ids", () => {
    expect(compareUniversities(ix, ["tum", "delft", "aalto", "lund", "mit"]).universityIds).toHaveLength(4);
    expect(compareUniversities(ix, ["nope", "tum"]).universityIds).toEqual(["tum"]);
  });
  it("charts international tuition per currency and skips statutory and future rates", () => {
    const r = compareUniversities(ix, ["tum", "delft", "mit"], "masters");
    expect(r.tuitionChart.find((c) => c.id === "delft")!.value).toBe(25633); expect(r.tuitionChart.find((c) => c.id === "tum")!.value).toBe(8000); expect(r.tuitionChart.find((c) => c.id === "mit")).toBeUndefined();
  });
});
describe("cost estimate", () => {
  const base = { currency: "EUR", tuitionPerYear: 10000, years: 2, livingPerMonth: 1000, monthsPerYear: 12, insurancePerYear: 500, travelPerYear: 800, otherPerYear: 200, scholarshipPerYear: 0 };
  it("adds costs per year and in total", () => { const r = estimateCost(base); expect(r.perYear.gross).toBe(23500); expect(r.total.net).toBe(47000); });
  it("subtracts a scholarship but never below zero", () => { expect(estimateCost({ ...base, scholarshipPerYear: 5000 }).total.net).toBe(37000); expect(estimateCost({ ...base, scholarshipPerYear: 999999 }).perYear.net).toBe(0); });
  it("ignores negative, non-finite and absurd inputs", () => { const r = estimateCost({ ...base, tuitionPerYear: -5, livingPerMonth: NaN, years: 99, monthsPerYear: 40 }); expect(r.perYear.tuition).toBe(0); expect(r.years).toBe(10); expect(r.perYear.living).toBe(0); });
});
