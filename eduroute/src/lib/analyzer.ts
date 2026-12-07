import type { DataIndex } from "./dataset";
import type { Level, Requirement, University } from "./types";
import { LEVEL_LABEL } from "./types";

export interface Profile {
  educationCountry: string; educationLevel: "secondary" | "bachelors" | "masters" | "";
  resultsType: "gpa" | "percentage" | "";
  gpa: number | null; gpaScale: number | null; percentage: number | null;
  targetLevel: "" | Level; intendedSubject: string; intendedSubjectFree: string;
  sat: number | null; act: number | null; apCount: number | null; apNotes: string;
  ieltsOverall: number | null; ieltsLowest: number | null;
  toefl120: number | null; toefl6: number | null; pte: number | null; duolingo: number | null;
  extracurriculars: string; awards: string; research: string;
  nationality: string; familyIncomeUsd: number | null;
  /** Opportunity Match inputs. Budget is annual tuition the student can pay, in one currency. */
  budgetAmount: number | null; budgetCurrency: string; preferredCountries: string[];
}
export const EMPTY_PROFILE: Profile = {
  educationCountry: "", educationLevel: "", resultsType: "", gpa: null, gpaScale: null, percentage: null,
  targetLevel: "", intendedSubject: "", intendedSubjectFree: "", sat: null, act: null, apCount: null, apNotes: "",
  ieltsOverall: null, ieltsLowest: null, toefl120: null, toefl6: null, pte: null, duolingo: null,
  extracurriculars: "", awards: "", research: "", nationality: "", familyIncomeUsd: null, budgetAmount: null, budgetCurrency: "EUR", preferredCountries: [],
};

export type CheckStatus = "meets" | "does_not_meet" | "insufficient";
export interface Check { requirementId: string; label: string; status: CheckStatus; explanation: string; sourceId: string; }
export type Verdict = "meets_published" | "does_not_meet" | "insufficient_information";
export interface UniversityAssessment {
  universityId: string; verdict: Verdict; verdictLabel: string; scope: string; checks: Check[]; groups: RequirementGroup[]; notRecorded: string[];
}
export const VERDICT_LABEL: Record<Verdict, string> = {
  meets_published: "Meets published requirements",
  does_not_meet: "Does not meet published requirements",
  insufficient_information: "Insufficient information",
};
export const NO_GUARANTEE = "Meeting published minimums does not guarantee admission. Universities weigh many factors that EduRoute does not hold, and EduRoute has no admitted-student statistics to compare you against.";

/** Which profile field answers which recorded English test. */
function scoreFor(p: Profile, test: string | null): { value: number | null; lowest: number | null; name: string } | null {
  switch (test) {
    case "IELTS Academic": return { value: p.ieltsOverall, lowest: p.ieltsLowest, name: "IELTS Academic" };
    case "TOEFL iBT": return { value: p.toefl120, lowest: null, name: "TOEFL iBT (0–120)" };
    case "TOEFL iBT (1–6 scale)": return { value: p.toefl6, lowest: null, name: "TOEFL iBT (1–6 scale)" };
    case "PTE Academic": return { value: p.pte, lowest: null, name: "PTE Academic" };
    case "Duolingo English Test": return { value: p.duolingo, lowest: null, name: "Duolingo English Test" };
    default: return null; // e.g. ELDA/COPE: not collected
  }
}
function levelApplies(r: Requirement, level: "" | Level) { return r.level === "all" || !level || r.level === level; }

export function checkRequirement(p: Profile, r: Requirement): Check {
  const base = { requirementId: r.id, sourceId: r.sourceId };
  if (r.kind === "other" && r.requiredTests?.length) {
    const have = [p.sat !== null && "SAT", p.act !== null && "ACT"].filter(Boolean) as string[];
    const need = r.requiredTests;
    const ok = have.some((h) => need.includes(h));
    return { ...base, label: `Required admission test: ${need.join(" or ")}`, status: ok ? "meets" : "insufficient",
      explanation: ok ? `You entered a ${have.filter((h) => need.includes(h)).join(" and ")} score, so the test requirement is addressed. The university sets no cutoff that EduRoute holds.` : `This university requires ${need.join(" or ")}. Enter a score to confirm you have one. EduRoute holds no minimum score.` };
  }
  if (r.kind !== "english_test") return { ...base, label: "Other published requirement", status: "insufficient", explanation: "This requirement is described in words and cannot be checked automatically. Read the source." };
  const s = scoreFor(p, r.test);
  const label = `${r.test}: minimum ${r.minOverall ?? "—"}${r.minSection !== null ? ` overall, ${r.minSection} per section` : ""}`;
  if (!s) return { ...base, label, status: "insufficient", explanation: `EduRoute does not collect ${r.test} scores in the analyzer. Compare your result with the source.` };
  if (s.value === null) return { ...base, label, status: "insufficient", explanation: `You have not entered a ${s.name} score. Other accepted tests count if you have them.` };
  if (r.minOverall !== null && s.value < r.minOverall) return { ...base, label, status: "does_not_meet", explanation: `Your ${s.name} score of ${s.value} is below the published overall minimum of ${r.minOverall}.` };
  if (r.minSection !== null) {
    if (s.lowest === null) return { ...base, label, status: "insufficient", explanation: `Your overall ${s.value} meets the overall minimum of ${r.minOverall}, but this test also needs at least ${r.minSection} in each section. Enter your lowest section score to finish the check.` };
    if (s.lowest < r.minSection) return { ...base, label, status: "does_not_meet", explanation: `Your lowest section score of ${s.lowest} is below the published section minimum of ${r.minSection}.` };
  }
  return { ...base, label, status: "meets", explanation: `Your ${s.name} score of ${s.value} meets the published minimum${r.minSection !== null ? ` and your lowest section ${s.lowest} meets the section minimum` : ""}. Read the source for single-sitting and test-date rules.` };
}

/** Combine alternatives: any route that is met satisfies the group. Only when every route fails is the group failed. Otherwise it is undecided. */
export function combineAlternatives(statuses: CheckStatus[]): CheckStatus {
  if (statuses.some((s) => s === "meets")) return "meets";
  if (statuses.length && statuses.every((s) => s === "does_not_meet")) return "does_not_meet";
  return "insufficient";
}
export interface RequirementGroup { key: string; label: string; alternatives: boolean; status: CheckStatus; checks: Check[] }
/** English tests at the same level are alternatives (an applicant submits one). Every other requirement stands alone. */
export function groupChecks(reqs: Requirement[], checks: Check[]): RequirementGroup[] {
  const byId = new Map(reqs.map((r) => [r.id, r]));
  const groups = new Map<string, RequirementGroup>();
  for (const c of checks) {
    const r = byId.get(c.requirementId)!;
    const alt = r.kind === "english_test";
    const key = alt ? `english:${r.level}` : `single:${r.id}`;
    const g = groups.get(key) ?? { key, label: alt ? `English-language test (any one accepted${r.level === "all" ? "" : `, ${LEVEL_LABEL[r.level]}`})` : c.label, alternatives: alt, status: "insufficient" as CheckStatus, checks: [] };
    g.checks.push(c); groups.set(key, g);
  }
  for (const g of groups.values()) g.status = g.alternatives ? combineAlternatives(g.checks.map((c) => c.status)) : g.checks[0].status;
  return [...groups.values()];
}

export function assessUniversity(ix: DataIndex, p: Profile, u: University): UniversityAssessment {
  const reqs = (ix.requirementsByUni.get(u.id) ?? []).filter((r) => levelApplies(r, p.targetLevel));
  const checks = reqs.map((r) => checkRequirement(p, r));
  const groups = groupChecks(reqs, checks);
  const notRecorded = ["Academic and grade requirements", "Subject prerequisites", "Required documents", "Programme-specific rules"];
  let verdict: Verdict; let scope: string;
  if (!groups.length) { verdict = "insufficient_information"; scope = "EduRoute has no published admission requirements recorded for this university and level."; }
  else if (groups.some((g) => g.status === "does_not_meet")) { verdict = "does_not_meet"; scope = "Based on the requirements EduRoute has recorded: at least one requirement is not met by any accepted route."; }
  else if (groups.every((g) => g.status === "meets")) { verdict = "meets_published"; scope = "Applies only to the requirements EduRoute has recorded (listed below). Where several tests are accepted, one is enough. Academic requirements are not in EduRoute's records."; }
  else { verdict = "insufficient_information"; scope = "Some recorded requirements cannot be checked with the information entered, or an accepted alternative has not been entered yet."; }
  return { universityId: u.id, verdict, verdictLabel: VERDICT_LABEL[verdict], scope, checks, groups, notRecorded };
}

export interface ProfileStrength { area: string; filled: boolean; summary: string; }
/** Descriptive competitive-profile overview. No scoring against other applicants, no probabilities. */
export function profileOverview(p: Profile): { strengths: ProfileStrength[]; filled: number; total: number; note: string } {
  const lines = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);
  const s: ProfileStrength[] = [
    { area: "Academic results", filled: p.resultsType === "gpa" ? p.gpa !== null && p.gpaScale !== null : p.resultsType === "percentage" ? p.percentage !== null : false,
      summary: p.resultsType === "gpa" && p.gpa !== null ? `GPA ${p.gpa}${p.gpaScale ? ` on a ${p.gpaScale}-point scale` : ""}` : p.percentage !== null ? `${p.percentage}%` : "Not entered" },
    { area: "English test", filled: [p.ieltsOverall, p.toefl120, p.toefl6, p.pte, p.duolingo].some((v) => v !== null), summary: [p.ieltsOverall !== null && `IELTS ${p.ieltsOverall}`, p.toefl120 !== null && `TOEFL ${p.toefl120}`, p.toefl6 !== null && `TOEFL ${p.toefl6} (1–6)`, p.pte !== null && `PTE ${p.pte}`, p.duolingo !== null && `Duolingo ${p.duolingo}`].filter(Boolean).join(", ") || "Not entered" },
    { area: "Standardised tests", filled: p.sat !== null || p.act !== null || (p.apCount ?? 0) > 0, summary: [p.sat !== null && `SAT ${p.sat}`, p.act !== null && `ACT ${p.act}`, (p.apCount ?? 0) > 0 && `${p.apCount} AP exam${p.apCount === 1 ? "" : "s"}`].filter(Boolean).join(", ") || "Not entered" },
    { area: "Activities", filled: lines(p.extracurriculars).length > 0, summary: lines(p.extracurriculars).length ? `${lines(p.extracurriculars).length} listed` : "Not entered" },
    { area: "Awards", filled: lines(p.awards).length > 0, summary: lines(p.awards).length ? `${lines(p.awards).length} listed` : "Not entered" },
    { area: "Research", filled: lines(p.research).length > 0, summary: lines(p.research).length ? `${lines(p.research).length} listed` : "Not entered" },
  ];
  return { strengths: s, filled: s.filter((x) => x.filled).length, total: s.length,
    note: "This overview describes what you entered. EduRoute does not hold admitted-student statistics, so it does not rank you against other applicants and does not estimate your chances." };
}
export function profileIsEmpty(p: Profile) { return JSON.stringify(p) === JSON.stringify(EMPTY_PROFILE); }
