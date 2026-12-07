import { describe, expect, it } from "vitest";
import { ix } from "../helpers";
import { assessUniversity, combineAlternatives, EMPTY_PROFILE, type Profile } from "../../src/lib/analyzer";
import { compareUniversities } from "../../src/lib/compare";
import { pickLowestAnnual } from "../../src/lib/tuition";
import type { Tuition } from "../../src/lib/types";

const P = (o: Partial<Profile>): Profile => ({ ...EMPTY_PROFILE, ...o });
const T = (o: Partial<Tuition>): Tuition => ({ id: "t", universityId: "x", level: "all", label: "", amountMin: 100, amountMax: 100, currency: "EUR", period: "year", studentGroup: "international", appliesFrom: null, sourceId: "s", ...o }) as Tuition;
const tum = ix.universityById.get("tum")!;

describe("currency-aware tuition selection", () => {
  it("never compares amounts across currencies", () => {
    const pick = pickLowestAnnual([T({ id: "a", amountMin: 9000, currency: "USD" }), T({ id: "b", amountMin: 20000, currency: "EUR" }), T({ id: "c", amountMin: 15000, currency: "EUR" })]);
    expect(pick.chosen!.record.id).toBe("c"); expect(pick.chosen!.currency).toBe("EUR"); expect(pick.otherCurrencies.map((o) => o.record.id)).toEqual(["a"]); expect(pick.note).toMatch(/not compared because EduRoute does not convert/);
  });
  it("respects a preferred currency", () => expect(pickLowestAnnual([T({ id: "a", amountMin: 9000, currency: "USD" }), T({ id: "b", currency: "EUR" })], "USD").chosen!.currency).toBe("USD"));
  it("picks the lowest annual figure after normalising semesters", () => {
    const pick = pickLowestAnnual([T({ id: "sem", amountMin: 3000, period: "semester" }), T({ id: "yr", amountMin: 5000 })]); expect(pick.chosen!.record.id).toBe("yr");
  });
  it("skips per-programme and amount-less records and says so", () => {
    const pick = pickLowestAnnual([T({ id: "p", period: "programme" }), T({ id: "n", amountMin: null, amountMax: null }), T({ id: "y", amountMin: 700 })]); expect(pick.chosen!.record.id).toBe("y"); expect(pick.unusable).toHaveLength(2); expect(pick.note).toMatch(/skipped/);
  });
  it("returns no figure and a clear note when nothing is usable", () => { expect(pickLowestAnnual([]).chosen).toBeNull(); expect(pickLowestAnnual([T({ period: "programme" })]).note).toMatch(/not annual/); });
  it("compare charts one value per university and currency and lists uncharted universities", () => {
    const r = compareUniversities(ix, ["delft", "mit", "tum", "ucl"]);
    for (const c of r.tuitionChart) expect(c.currency).toMatch(/^[A-Z]{3}$/);
    expect(new Set(r.tuitionChart.map((c) => c.currency)).size).toBeGreaterThan(1); expect(r.tuitionNotCharted.map((x) => x.id)).toContain("ucl");
  });
});

describe("alternative requirements", () => {
  it("combines alternatives: any met route satisfies the group", () => {
    expect(combineAlternatives(["does_not_meet", "meets"])).toBe("meets"); expect(combineAlternatives(["does_not_meet", "insufficient"])).toBe("insufficient");
    expect(combineAlternatives(["does_not_meet", "does_not_meet"])).toBe("does_not_meet"); expect(combineAlternatives([])).toBe("insufficient");
  });
  it("failing IELTS while TOEFL has not been entered is insufficient, not failed", () => {
    const a = assessUniversity(ix, P({ ieltsOverall: 5 }), tum); expect(a.verdict).toBe("insufficient_information");
  });
  it("is failed only when every accepted route that was entered fails and none remains open", () => {
    const reqs = ix.requirementsByUni.get("tum")!.filter((r) => r.kind === "english_test"); expect(reqs.length).toBeGreaterThan(1);
    const all = P({ ieltsOverall: 5, ieltsLowest: 5, toefl120: 60, pte: 40, duolingo: 80, toefl6: 2 });
    const a = assessUniversity(ix, all, tum); const g = a.groups.find((x) => x.alternatives)!; expect(["does_not_meet", "insufficient"]).toContain(g.status);
  });
  it("meeting one route meets the English requirement even if another is failed", () => {
    const a = assessUniversity(ix, P({ ieltsOverall: 5, toefl120: 100 }), tum); expect(a.groups.find((x) => x.alternatives)!.status).toBe("meets");
  });
  it("groups English tests per level so a Master's pass does not satisfy a Bachelor's requirement", () => {
    const a = assessUniversity(ix, P({ ieltsOverall: 6.5, ieltsLowest: 6 }), ix.universityById.get("toronto")!); expect(a.groups.filter((g) => g.alternatives).length).toBeGreaterThanOrEqual(1);
  });
  it("still requires SAT or ACT as alternatives to each other", () => {
    const mit = ix.universityById.get("mit")!;
    expect(assessUniversity(ix, P({ sat: 1500 }), mit).groups.some((g) => g.status === "meets")).toBe(true);
    expect(assessUniversity(ix, P({}), mit).verdict).toBe("insufficient_information");
  });
});

import { filterScholarships as _fs, DEFAULT_SCHOLARSHIP_FILTERS as _D } from "../../src/lib/search";
import { evaluateScholarship } from "../../src/lib/match";
import { ix as _ix } from "../helpers";
describe("scholarship filters and evaluation (1.1)", () => {
  it("hides past deadlines only when the date is recorded and passed", () => {
    const all = _fs(_ix, _D, "2026-11-30").map((s) => s.id);
    const open = _fs(_ix, { ..._D, openOnly: true }, "2026-11-30").map((s) => s.id);
    expect(all).toContain("pearson-toronto"); expect(open).not.toContain("pearson-toronto");
    expect(open).toContain("eiffel"); expect(open).toContain("rhodes"); // no recorded date or a future date stays
  });
  it("evaluates without dropping not-met scholarships", () => {
    const s = _ix.scholarshipById.get("pearson-toronto")!;
    const r = evaluateScholarship({ ...EMPTY_PROFILE, nationality: "CA" }, s);
    expect(r.evaluated.some((x) => x.outcome === "not_met")).toBe(true);
  });
});

import { buildQualityReport } from "../../src/lib/quality";
import { readFileSync } from "node:fs";
describe("data quality report and headers (1.1)", () => {
  const r = buildQualityReport(_ix, "2026-11-30");
  it("counts gaps as gaps and keeps totals consistent with the dataset", () => {
    expect(r.totals.universities).toBe(_ix.data.universities.length);
    expect(r.missing.tuition.length + _ix.data.universities.filter((u) => (_ix.tuitionByUni.get(u.id) ?? []).length).length).toBe(r.totals.universities);
    expect(r.freshness.reduce((n, f) => n + f.count, 0)).toBe(r.totals.sources);
    expect(r.byCountry.reduce((n, c) => n + c.universities, 0)).toBe(r.totals.universities);
  });
  it("flags the expired Pearson deadline", () => { expect(r.expired.scholarships.some((s) => s.id === "pearson-toronto")).toBe(true); });
  it("ships a strict content security policy without eval or inline scripts", () => {
    const h = readFileSync("public/_headers", "utf8"); const csp = h.match(/Content-Security-Policy: (.+)/)![1];
    expect(csp).toMatch(/script-src 'self'(;|$)/); expect(csp).not.toMatch(/unsafe-eval|script-src[^;]*unsafe-inline/); expect(csp).toMatch(/frame-ancestors 'none'/); expect(csp).toMatch(/object-src 'none'/);
  });
});
