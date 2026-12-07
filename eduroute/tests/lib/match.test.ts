import { describe, expect, it } from "vitest";
import { ix } from "../helpers";
import { EMPTY_PROFILE, type Profile } from "../../src/lib/analyzer";
import { matchScholarship, matchUniversity, opportunityMatch, profileGaps, MATCH_CAUTION } from "../../src/lib/match";
import type { Scholarship } from "../../src/lib/types";

const P = (o: Partial<Profile>): Profile => ({ ...EMPTY_PROFILE, ...o });
const uni = (id: string) => ix.universityById.get(id)!;
const S = (o: Partial<Scholarship>): Scholarship => ({ ...ix.data.scholarships[0], id: "x", name: "X", levels: ["masters"], nationalityRule: "any_except", excludedNationalityCodes: [], eligibleNationalityCodes: null, subjects: null, needBased: false, documents: null, minAcademic: null, hostCountryCode: "DE", ...o });

describe("university matching", () => {
  it("reports met, not met and unknown separately, with a source for each requirement", () => {
    const m = matchUniversity(ix, P({ targetLevel: "masters", ieltsOverall: 8, ieltsLowest: 7.5, budgetAmount: 1000, budgetCurrency: "EUR" }), uni("delft"))!;
    expect(m.met.length).toBeGreaterThan(0); expect(m.notMet.map((e) => e.label)).toContain("Tuition within budget"); expect(m.summary).toBe("some_not_met");
    for (const e of [...m.met, ...m.notMet]) expect(e.sourceId, e.label).toBeTruthy();
  });
  it("never compares a budget in one currency with tuition in another", () => {
    const m = matchUniversity(ix, P({ targetLevel: "bachelors", budgetAmount: 100, budgetCurrency: "JPY", ieltsOverall: 7 }), uni("tum"))!;
    expect(m.unknown.find((e) => e.label === "Tuition within budget")!.detail).toMatch(/does not convert/); expect(m.notMet.map((e) => e.label)).not.toContain("Tuition within budget");
  });
  it("treats alternative English tests as alternatives", () => {
    const m = matchUniversity(ix, P({ ieltsOverall: 5, toefl120: 105 }), uni("tum"))!; const eng = [...m.met, ...m.unknown, ...m.notMet].find((e) => /English-language test/.test(e.label))!; expect(eng.outcome).toBe("met");
  });
  it("filters by preferred country and excludes others", () => {
    expect(matchUniversity(ix, P({ preferredCountries: ["NL"], ieltsOverall: 7 }), uni("tum"))).toBeNull(); expect(matchUniversity(ix, P({ preferredCountries: ["DE"], ieltsOverall: 7 }), uni("tum"))).not.toBeNull();
  });
  it("matches a subject only from recorded programmes and otherwise says unknown", () => {
    const withProg = ix.data.programs[0]; const m = matchUniversity(ix, P({ targetLevel: withProg.level, intendedSubject: withProg.subjectArea ?? "", ieltsOverall: 7 }), uni(withProg.universityId))!;
    expect(m.evaluated.find((e) => e.label.startsWith("Subject"))!.outcome).toBe("met");
    const noProg = matchUniversity(ix, P({ intendedSubject: "Law", ieltsOverall: 7 }), uni("tum"))!; expect(noProg.evaluated.find((e) => e.label.startsWith("Subject"))!.outcome).toBe("unknown");
  });
  it("returns nothing for a university where nothing can be compared", () => { expect(matchUniversity(ix, P({}), uni("kaist"))).toBeNull(); });
});

describe("scholarship matching", () => {
  it("excludes a scholarship whose stated rule rules the student out and says why", () => {
    const r = matchScholarship(ix, P({ nationality: "GB", targetLevel: "masters" }), S({ excludedNationalityCodes: ["GB"] })); expect(r.item).toBeNull(); expect(r.excluded).toMatch(/excluded/i);
  });
  it("uses an eligible-country list when recorded", () => {
    expect(matchScholarship(ix, P({ nationality: "IN", targetLevel: "masters" }), S({ nationalityRule: "list", eligibleNationalityCodes: ["IN", "KE"] })).item!.met.map((e) => e.label)).toContain("Nationality");
    expect(matchScholarship(ix, P({ nationality: "FR", targetLevel: "masters" }), S({ nationalityRule: "list", eligibleNationalityCodes: ["IN", "KE"] })).item).toBeNull();
  });
  it("applies recorded subject restrictions", () => {
    expect(matchScholarship(ix, P({ nationality: "IN", targetLevel: "masters", intendedSubject: "Law" }), S({ subjects: ["Engineering"] })).item).toBeNull();
    expect(matchScholarship(ix, P({ nationality: "IN", targetLevel: "masters", intendedSubject: "Engineering" }), S({ subjects: ["Engineering"] })).item!.met.map((e) => e.label)).toContain("Subject: Engineering");
  });
  it("never claims eligibility: unknown criteria stay unknown and grades are not compared", () => {
    const m = matchScholarship(ix, P({ nationality: "IN", targetLevel: "masters", resultsType: "gpa", gpa: 4, gpaScale: 4 }), S({ minAcademic: "First-class honours" })).item!;
    expect(m.unknown.find((e) => e.label === "Academic requirement")!.detail).toMatch(/cannot compare grades/); expect(m.summary).not.toBe("all_checked_met");
  });
});

describe("opportunity match result", () => {
  const r = opportunityMatch(ix, P({ nationality: "IN", targetLevel: "masters", ieltsOverall: 7, ieltsLowest: 6.5, intendedSubject: "Engineering" }));
  it("returns the three categories", () => { expect(r.universities.length).toBeGreaterThan(0); expect(r.scholarships.length).toBeGreaterThan(0); expect(r.missing.length).toBeGreaterThan(0); });
  it("every item explains why it appeared and which requirements were evaluated", () => { for (const m of [...r.universities, ...r.scholarships]) { expect(m.why.length, m.name).toBeGreaterThan(0); expect(m.evaluated.length, m.name).toBeGreaterThan(0); expect(m.met.length + m.notMet.length + m.unknown.length).toBe(m.evaluated.length); } });
  it("lists empty-profile gaps as missing information", () => { const e = opportunityMatch(ix, P({})); expect(e.missing.some((x) => x.category === "information" && /English/.test(x.label))).toBe(true); expect(profileGaps(P({})).length).toBeGreaterThan(5); });
  it("never emits probabilities or safety labels", () => {
    const text = JSON.stringify(r) + MATCH_CAUTION; expect(text).not.toMatch(/\d+\s?%\s*(chance|probab)/i);
    expect(JSON.stringify(r)).not.toMatch(/safety school|target school|reach school|likely to be admitted/i); expect(MATCH_CAUTION).toMatch(/never labelled safe or reach/);
  });
  it("sorts items with fewer unmet requirements first, without scoring", () => { const n = r.universities.map((m) => m.notMet.length); expect(n).toEqual([...n].sort((a, b) => a - b)); });
  it("surfaces failed requirements as qualification gaps", () => { const f = opportunityMatch(ix, P({ targetLevel: "masters", ieltsOverall: 4, ieltsLowest: 4 })); expect(f.missing.some((x) => x.category === "qualification")).toBe(true); });
});
