import { assessUniversity, groupChecks, type CheckStatus, type Profile } from "./analyzer";
import type { DataIndex } from "./dataset";
import { checkEligibility } from "./eligibility";
import { countryName } from "./countries";
import { pickLowestAnnual, relevantTuition } from "./tuition";
import { money } from "./format";
import { LEVEL_LABEL, type Level, type Scholarship, type University } from "./types";

/** met / not_met / unknown. Never a probability, never a safety/reach label. */
export type Outcome = "met" | "not_met" | "unknown";
export interface Evaluated { label: string; outcome: Outcome; detail: string; sourceId: string | null }
export interface MatchItem {
  kind: "university" | "scholarship"; id: string; name: string; subtitle: string;
  why: string[]; evaluated: Evaluated[];
  met: Evaluated[]; notMet: Evaluated[]; unknown: Evaluated[];
  /** One word summary of the evaluated requirements only. */
  summary: "all_checked_met" | "some_not_met" | "needs_information";
}
export interface MissingItem { category: "information" | "qualification" | "document"; label: string; why: string; affects: string[] }
export interface MatchResult {
  universities: MatchItem[]; scholarships: MatchItem[]; missing: MissingItem[];
  notComparable: { universities: number; scholarships: number };
  excluded: { id: string; name: string; reason: string }[];
  profileGaps: string[];
}
export const SUMMARY_LABEL: Record<MatchItem["summary"], string> = {
  all_checked_met: "Every requirement EduRoute could check is met",
  some_not_met: "At least one checked requirement is not met",
  needs_information: "Some requirements could not be checked yet",
};
export const MATCH_CAUTION = "These results compare your entries with published requirements that EduRoute holds. They are not admission or funding predictions: they do not show how competitive you are, and a university is never labelled safe or reach.";
const OC: Record<CheckStatus, Outcome> = { meets: "met", does_not_meet: "not_met", insufficient: "unknown" };

function finish(m: Omit<MatchItem, "met" | "notMet" | "unknown" | "summary">): MatchItem {
  const met = m.evaluated.filter((e) => e.outcome === "met"), notMet = m.evaluated.filter((e) => e.outcome === "not_met"), unknown = m.evaluated.filter((e) => e.outcome === "unknown");
  return { ...m, met, notMet, unknown, summary: notMet.length ? "some_not_met" : unknown.length ? "needs_information" : "all_checked_met" };
}
const subjectKey = (p: Profile) => (p.intendedSubject || "").trim();

export function matchUniversity(ix: DataIndex, p: Profile, u: University): MatchItem | null {
  const evaluated: Evaluated[] = []; const why: string[] = [];
  if (p.preferredCountries.length) {
    if (p.preferredCountries.includes(u.countryCode)) { why.push(`It is in ${u.country}, one of your preferred countries.`); evaluated.push({ label: "Preferred country", outcome: "met", detail: `${u.country} is on your list.`, sourceId: u.baseSourceId }); }
    else return null;
  }
  const level = p.targetLevel;
  const progs = ix.programsByUni.get(u.id) ?? [];
  if (level) {
    const at = progs.filter((x) => x.level === level);
    if (!progs.length) evaluated.push({ label: `${LEVEL_LABEL[level]} programmes`, outcome: "unknown", detail: "EduRoute has no programme records for this university.", sourceId: null });
    else if (at.length) { evaluated.push({ label: `${LEVEL_LABEL[level]} programmes`, outcome: "met", detail: `${at.length} ${LEVEL_LABEL[level]} programme${at.length > 1 ? "s" : ""} on record. The record may be a partial list.`, sourceId: at[0].sourceId }); why.push(`It has ${LEVEL_LABEL[level]} programme records.`); }
    else evaluated.push({ label: `${LEVEL_LABEL[level]} programmes`, outcome: "unknown", detail: `Programme records exist for other levels only; the list may be incomplete, so this is not treated as a mismatch.`, sourceId: progs[0].sourceId });
  }
  const subj = subjectKey(p);
  if (subj) {
    const hits = progs.filter((x) => x.subjectArea === subj && (!level || x.level === level));
    if (hits.length) { evaluated.push({ label: `Subject: ${subj}`, outcome: "met", detail: `Recorded programme${hits.length > 1 ? "s" : ""}: ${hits.slice(0, 3).map((h) => h.name).join("; ")}${hits.length > 3 ? "…" : ""}. Subject areas are assigned by EduRoute from programme names.`, sourceId: hits[0].sourceId }); why.push(`It has recorded ${subj} programmes.`); }
    else evaluated.push({ label: `Subject: ${subj}`, outcome: "unknown", detail: progs.length ? "No recorded programme in this subject. The programme list may be incomplete." : "No programme records for this university.", sourceId: progs[0]?.sourceId ?? null });
  }
  if (p.budgetAmount !== null && p.budgetAmount > 0) {
    const pick = pickLowestAnnual(relevantTuition(ix.tuitionByUni.get(u.id) ?? [], level), p.budgetCurrency);
    if (!pick.chosen) evaluated.push({ label: "Tuition within budget", outcome: "unknown", detail: pick.note, sourceId: null });
    else if (pick.chosen.currency !== p.budgetCurrency) evaluated.push({ label: "Tuition within budget", outcome: "unknown", detail: `Tuition is recorded in ${pick.chosen.currency}, your budget is in ${p.budgetCurrency}. EduRoute does not convert currencies.`, sourceId: pick.chosen.record.sourceId });
    else {
      const t = pick.chosen.min; const ok = t <= p.budgetAmount;
      evaluated.push({ label: "Tuition within budget", outcome: ok ? "met" : "not_met", detail: `Lowest recorded annual tuition ${money(t, p.budgetCurrency)} ${ok ? "is within" : "is above"} your budget of ${money(p.budgetAmount, p.budgetCurrency)}. Tuition only: living costs are not included.`, sourceId: pick.chosen.record.sourceId });
    }
  }
  const a = assessUniversity(ix, p, u);
  const reqs = (ix.requirementsByUni.get(u.id) ?? []);
  for (const g of a.groups) {
    const first = g.checks[0];
    evaluated.push({ label: g.label, outcome: OC[g.status], detail: g.alternatives ? `Any one accepted test is enough. ${g.checks.map((c) => `${c.label}: ${c.status === "meets" ? "met" : c.status === "does_not_meet" ? "not met" : "not entered"}`).join(" · ")}` : first.explanation, sourceId: first.sourceId });
  }
  if (a.groups.length) why.push("Published admission requirements are recorded, so they could be compared with your entries.");
  // A university appears only when at least one thing could actually be compared.
  if (!evaluated.some((e) => e.outcome !== "unknown") && !a.groups.length) return null;
  if (reqs.length === 0) evaluated.push({ label: "Published admission requirements", outcome: "unknown", detail: "EduRoute has no admission requirements recorded for this university.", sourceId: null });
  return finish({ kind: "university", id: u.id, name: u.name, subtitle: `${u.city ? u.city + ", " : ""}${u.country}`, why, evaluated });
}

/** Evaluates every checkable criterion without filtering anything out, so a page can show met, not met and unknown side by side. */
export function evaluateScholarship(p: Profile, s: Scholarship): { evaluated: Evaluated[]; why: string[] } {
  const evaluated: Evaluated[] = []; const why: string[] = [];
  const e = checkEligibility(s, { nationality: p.nationality, level: p.targetLevel, familyIncomeUsd: p.familyIncomeUsd }, countryName);
  for (const c of e.criteria) evaluated.push({ label: c.criterion, outcome: c.status === "meets_stated" ? "met" : c.status === "does_not_meet" ? "not_met" : "unknown", detail: c.detail, sourceId: s.sourceId });
  if (s.eligibleNationalityCodes && p.nationality) {
    const ok = s.eligibleNationalityCodes.includes(p.nationality);
    const i = evaluated.findIndex((x) => x.label === "Nationality"); const row: Evaluated = { label: "Nationality", outcome: ok ? "met" : "not_met", detail: ok ? `${countryName(p.nationality)} is on the provider's list of eligible countries.` : `${countryName(p.nationality)} is not on the provider's list of eligible countries.`, sourceId: s.sourceId };
    if (i >= 0) evaluated[i] = row; else evaluated.push(row);
  }
  const subj = subjectKey(p);
  if (subj && s.subjects?.length) evaluated.push({ label: `Subject: ${subj}`, outcome: s.subjects.includes(subj) ? "met" : "not_met", detail: s.subjects.includes(subj) ? "The scholarship covers this subject area." : `The scholarship is restricted to: ${s.subjects.join(", ")}.`, sourceId: s.sourceId });
  else if (subj) evaluated.push({ label: `Subject: ${subj}`, outcome: "unknown", detail: "No subject restriction is recorded. Check the provider's page.", sourceId: s.sourceId });
  if (p.preferredCountries.length && s.hostCountryCode) {
    const ok = p.preferredCountries.includes(s.hostCountryCode);
    evaluated.push({ label: "Study destination", outcome: ok ? "met" : "not_met", detail: ok ? `Tenable in ${countryName(s.hostCountryCode)}, a preferred country.` : `Tenable in ${countryName(s.hostCountryCode)}, which is not on your list.`, sourceId: s.sourceId });
    if (ok) why.push(`It can be used in ${countryName(s.hostCountryCode)}, one of your preferred countries.`);
  }
  if (s.minAcademic) evaluated.push({ label: "Academic requirement", outcome: "unknown", detail: `Published: ${s.minAcademic}. EduRoute cannot compare grades across systems.`, sourceId: s.sourceId });
  else evaluated.push({ label: "Academic requirement", outcome: "unknown", detail: "No academic requirement is recorded. Check the provider's page.", sourceId: s.sourceId });
  const lv = evaluated.find((x) => x.label === "Study level"); if (lv?.outcome === "met") why.push("It funds your study level.");
  const nat = evaluated.find((x) => x.label === "Nationality"); if (nat?.outcome === "met") why.push("Your nationality is not excluded by its stated rule.");
  if (s.fundingType === "full") why.push("It is recorded as fully funded (see coverage on the scholarship page).");
  return { evaluated, why };
}
export function matchScholarship(ix: DataIndex, p: Profile, s: Scholarship): { item: MatchItem | null; excluded?: string } {
  const { evaluated, why } = evaluateScholarship(p, s);
  const bad = evaluated.filter((x) => x.outcome === "not_met");
  if (bad.length) return { item: null, excluded: bad.map((b) => b.detail).join(" ") };
  if (!why.length) why.push("Nothing in its recorded criteria rules you out, but most criteria could not be checked.");
  return { item: finish({ kind: "scholarship", id: s.id, name: s.name, subtitle: s.provider, why, evaluated }) };
}

const PROFILE_GAPS: [keyof Profile | "english" | "tests", (p: Profile) => boolean, string, string][] = [
  ["targetLevel", (p) => !p.targetLevel, "Degree you want to apply for", "Requirements and scholarships differ by level."],
  ["nationality", (p) => !p.nationality, "Nationality", "Many scholarships depend on citizenship."],
  ["intendedSubject", (p) => !p.intendedSubject, "Intended subject", "Subject restrictions and programme matches need it."],
  ["english", (p) => [p.ieltsOverall, p.toefl120, p.toefl6, p.pte, p.duolingo].every((v) => v === null), "An English-test score", "Most universities publish English-test minimums."],
  ["tests", (p) => p.sat === null && p.act === null, "SAT or ACT score (undergraduate)", "Some universities require one of them."],
  ["budgetAmount", (p) => p.budgetAmount === null, "Annual tuition budget", "Needed to compare tuition. EduRoute does not convert currencies."],
  ["preferredCountries", (p) => p.preferredCountries.length === 0, "Preferred countries", "Without them every country is shown."],
  ["resultsType", (p) => !p.resultsType, "Academic results", "Scholarships often set academic criteria, but EduRoute cannot compare grades across systems."],
];
export function profileGaps(p: Profile): string[] { return PROFILE_GAPS.filter(([, test]) => test(p)).map(([, , label]) => label); }

export function opportunityMatch(ix: DataIndex, p: Profile, limit = 40): MatchResult {
  const unis: MatchItem[] = []; let notCompUnis = 0;
  for (const u of ix.data.universities) { const m = matchUniversity(ix, p, u); if (m) unis.push(m); else if (!p.preferredCountries.length || p.preferredCountries.includes(u.countryCode)) notCompUnis++; }
  const rank = (m: MatchItem) => [m.notMet.length, -m.met.length, m.unknown.length] as const;
  const order = (a: MatchItem, b: MatchItem) => { const x = rank(a), y = rank(b); return x[0] - y[0] || x[1] - y[1] || x[2] - y[2] || a.name.localeCompare(b.name); };
  unis.sort(order);
  const schol: MatchItem[] = []; const excluded: MatchResult["excluded"] = [];
  for (const s of ix.data.scholarships) { const r = matchScholarship(ix, p, s); if (r.item) schol.push(r.item); else excluded.push({ id: s.id, name: s.name, reason: r.excluded ?? "" }); }
  schol.sort(order);
  // Missing requirements: gaps in the profile, failed requirements, and documents the matched items ask for.
  const missing: MissingItem[] = [];
  for (const [, test, label, why] of PROFILE_GAPS) if (test(p)) missing.push({ category: "information", label, why, affects: [] });
  const failed = new Map<string, string[]>(); const unk = new Map<string, string[]>();
  for (const m of [...unis, ...schol]) {
    for (const e of m.notMet) if (e.label !== "Preferred country") (failed.get(e.label + "|" + e.detail) ?? failed.set(e.label + "|" + e.detail, []).get(e.label + "|" + e.detail)!).push(m.name);
    for (const e of m.unknown) if (/not entered|have not entered|Choose your/i.test(e.detail)) (unk.get(e.label) ?? unk.set(e.label, []).get(e.label)!).push(m.name);
  }
  for (const [k, names] of failed) { const [label, detail] = k.split("|"); missing.push({ category: "qualification", label: `Not met: ${label}`, why: detail, affects: names.slice(0, 8) }); }
  for (const [label, names] of unk) if (!missing.some((x) => x.category === "information" && label.toLowerCase().includes(x.label.toLowerCase().split(" ")[0]))) missing.push({ category: "information", label: `Needed to finish checking: ${label}`, why: "Entering it lets EduRoute check the requirement.", affects: names.slice(0, 8) });
  const docs = new Map<string, string[]>();
  for (const m of schol.slice(0, limit)) for (const d of ix.scholarshipById.get(m.id)?.documents ?? []) (docs.get(d) ?? docs.set(d, []).get(d)!).push(m.name);
  for (const [d, names] of docs) missing.push({ category: "document", label: d, why: "Listed by the provider. Confirm on the official page.", affects: names });
  return { universities: unis.slice(0, limit), scholarships: schol.slice(0, limit), missing, notComparable: { universities: notCompUnis, scholarships: 0 }, excluded, profileGaps: profileGaps(p) };
}
export type { Level };
