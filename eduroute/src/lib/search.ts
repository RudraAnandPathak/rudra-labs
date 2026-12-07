import type { DataIndex } from "./dataset";
import { UNIVERSITY_ALIASES } from "./aliases";
import { annualAmounts, normalize } from "./format";
import type { Level, Scholarship, ScholarshipCategory, University } from "./types";

export type HitKind = "university" | "program" | "scholarship";
export interface SearchHit { kind: HitKind; id: string; title: string; subtitle: string; score: number; universityId?: string; }

function tokenScore(haystack: string, tokens: string[]): number {
  if (!tokens.length) return 0;
  let total = 0;
  for (const t of tokens) {
    if (haystack === t) total += 12;
    else if (haystack.startsWith(t)) total += 8;
    else if (new RegExp(`(^|\\s)${t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(haystack)) total += 6;
    else if (t.length >= 4 && haystack.includes(t)) total += 3;
    else return 0; // every token must match somewhere
  }
  return total;
}
/** Global search across universities, programmes and scholarships. */
export function globalSearch(ix: DataIndex, query: string, limit = 24): SearchHit[] {
  const q = normalize(query);
  if (!q) return [];
  const tokens = q.split(" ");
  const hits: SearchHit[] = [];
  for (const u of ix.data.universities) {
    const name = normalize(`${u.name} ${(UNIVERSITY_ALIASES[u.id] ?? []).join(" ")}`), place = normalize(`${u.city ?? ""} ${u.country}`);
    const s = tokenScore(name, tokens) * 2 || tokenScore(`${name} ${place}`, tokens);
    if (s) hits.push({ kind: "university", id: u.id, title: u.name, subtitle: [u.city, u.country].filter(Boolean).join(", "), score: s + 20 });
  }
  for (const p of ix.data.programs) {
    const u = ix.universityById.get(p.universityId)!;
    const s = tokenScore(normalize(p.name), tokens) || tokenScore(normalize(`${p.name} ${u.name} ${p.subjectArea ?? ""}`), tokens) / 2;
    if (s) hits.push({ kind: "program", id: p.id, title: p.name, subtitle: `${p.degree ?? ""} ${p.degree ? "· " : ""}${u.name}`.trim(), score: s + 10, universityId: u.id });
  }
  for (const s of ix.data.scholarships) {
    const sc = tokenScore(normalize(`${s.name} ${s.provider}`), tokens);
    if (sc) hits.push({ kind: "scholarship", id: s.id, title: s.name, subtitle: s.provider, score: sc + 15 });
  }
  return hits.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title)).slice(0, limit);
}
export function autocomplete(ix: DataIndex, query: string, limit = 7): SearchHit[] { return globalSearch(ix, query, limit); }

// ---------------------------------------------------------------- universities
export type UniSort = "name" | "country" | "established" | "tuition" | "completeness";
export interface UniFilters {
  q: string; countries: string[]; type: "" | "public" | "private"; level: "" | Level; subject: string;
  currency: string; maxTuition: number | null; scholarshipOnly: boolean; sort: UniSort; dir: "asc" | "desc";
}
export const DEFAULT_UNI_FILTERS: UniFilters = { q: "", countries: [], type: "", level: "", subject: "", currency: "EUR", maxTuition: null, scholarshipOnly: false, sort: "name", dir: "asc" };

export function universityLevels(ix: DataIndex, id: string): Set<Level> {
  const set = new Set<Level>();
  for (const p of ix.programsByUni.get(id) ?? []) set.add(p.level);
  for (const r of [...(ix.tuitionByUni.get(id) ?? []), ...(ix.requirementsByUni.get(id) ?? []), ...(ix.deadlinesByUni.get(id) ?? [])]) if (r.level !== "all") set.add(r.level);
  return set;
}
/** Lowest annual tuition (in `currency`) the dataset holds for a university, or null. */
export function minAnnualTuition(ix: DataIndex, id: string, currency: string, level: "" | Level = ""): number | null {
  let best: number | null = null;
  for (const t of ix.tuitionByUni.get(id) ?? []) {
    if (t.currency !== currency || (level && t.level !== "all" && t.level !== level)) continue;
    if (t.studentGroup.includes("statutory")) continue; // statutory (EU/EEA) rate is not an international rate
    const a = annualAmounts(t); if (a && (best === null || a[0] < best)) best = a[0];
  }
  return best;
}
export interface Completeness { score: number; max: number; present: string[]; missing: string[]; }
export function completeness(ix: DataIndex, u: University): Completeness {
  const checks: [string, boolean][] = [
    ["Programmes", (ix.programsByUni.get(u.id) ?? []).length > 0],
    ["Tuition", (ix.tuitionByUni.get(u.id) ?? []).length > 0],
    ["English requirements", (ix.requirementsByUni.get(u.id) ?? []).some((r) => r.kind === "english_test")],
    ["Deadlines", (ix.deadlinesByUni.get(u.id) ?? []).length > 0],
    ["Scholarships", (ix.scholarshipsByUni.get(u.id) ?? []).length > 0],
    ["Public/private status", u.type !== null],
  ];
  return { score: checks.filter((c) => c[1]).length, max: checks.length, present: checks.filter((c) => c[1]).map((c) => c[0]), missing: checks.filter((c) => !c[1]).map((c) => c[0]) };
}
export function filterUniversities(ix: DataIndex, f: UniFilters): University[] {
  const q = normalize(f.q), tokens = q ? q.split(" ") : [];
  let rows = ix.data.universities.filter((u) => {
    if (f.countries.length && !f.countries.includes(u.countryCode)) return false;
    if (f.type && u.type !== f.type) return false;
    if (f.level && !universityLevels(ix, u.id).has(f.level)) return false;
    if (f.subject && !(ix.programsByUni.get(u.id) ?? []).some((p) => p.subjectArea === f.subject && (!f.level || p.level === f.level))) return false;
    if (f.scholarshipOnly && !(ix.scholarshipsByUni.get(u.id) ?? []).length) return false;
    if (f.maxTuition !== null) { const m = minAnnualTuition(ix, u.id, f.currency, f.level); if (m === null || m > f.maxTuition) return false; }
    if (tokens.length) {
      const hay = " " + normalize(`${u.name} ${(UNIVERSITY_ALIASES[u.id] ?? []).join(" ")} ${u.city ?? ""} ${u.country} ${(ix.programsByUni.get(u.id) ?? []).map((p) => `${p.name} ${p.subjectArea ?? ""} ${p.degree ?? ""}`).join(" ")}`);
      if (!tokens.every((t) => (t.length >= 4 ? hay.includes(t) : hay.includes(" " + t)))) return false;
    }
    return true;
  });
  const dir = f.dir === "asc" ? 1 : -1;
  const nullsLast = (a: number | null, b: number | null) => (a === null ? (b === null ? 0 : 1) : b === null ? -1 : (a - b) * dir);
  rows = [...rows].sort((a, b) => {
    switch (f.sort) {
      case "country": return a.country.localeCompare(b.country) * dir || a.name.localeCompare(b.name);
      case "established": return nullsLast(a.established, b.established) || a.name.localeCompare(b.name);
      case "tuition": return nullsLast(minAnnualTuition(ix, a.id, f.currency, f.level), minAnnualTuition(ix, b.id, f.currency, f.level)) || a.name.localeCompare(b.name);
      case "completeness": return (completeness(ix, a).score - completeness(ix, b).score) * dir || a.name.localeCompare(b.name);
      default: return a.name.localeCompare(b.name) * dir;
    }
  });
  return rows;
}

// ---------------------------------------------------------------- scholarships
export interface ScholarshipFilters {
  q: string; categories: ScholarshipCategory[]; level: "" | Level; hostCountry: string; universityId: string;
  nationality: string; need: boolean; merit: boolean; subject: string; sort: "name" | "provider" | "deadline";
  /** Hide scholarships whose recorded deadline date has passed. Scholarships with no recorded date stay. */
  openOnly: boolean;
}
export const DEFAULT_SCHOLARSHIP_FILTERS: ScholarshipFilters = { q: "", categories: [], level: "", hostCountry: "", universityId: "", nationality: "", need: false, merit: false, subject: "", sort: "name", openOnly: false };
export function filterScholarships(ix: DataIndex, f: ScholarshipFilters, today: string = new Date().toISOString().slice(0, 10)): Scholarship[] {
  const tokens = normalize(f.q).split(" ").filter(Boolean);
  const rows = ix.data.scholarships.filter((s) => {
    if (f.categories.length && !f.categories.every((c) => s.categories.includes(c))) return false;
    if (f.level && !s.levels.includes(f.level)) return false;
    if (f.hostCountry && s.hostCountryCode !== f.hostCountry) return false;
    if (f.universityId && s.universityId !== f.universityId) return false;
    // A subject filter only removes scholarships whose recorded subject list excludes it; unrecorded restrictions stay.
    if (f.subject && s.subjects?.length && !s.subjects.includes(f.subject)) return false;
    if (f.openOnly && s.deadlineIso && s.deadlineIso < today) return false;
    if (f.need && !s.needBased) return false;
    if (f.merit && !s.meritBased) return false;
    // A nationality filter only removes scholarships that explicitly exclude the nationality.
    if (f.nationality && s.excludedNationalityCodes.includes(f.nationality)) return false;
    if (tokens.length) {
      const hay = normalize(`${s.name} ${s.provider} ${s.eligibility.join(" ")} ${s.tuitionCoverage ?? ""} ${s.livingAllowance ?? ""} ${ix.universityById.get(s.universityId ?? "")?.name ?? ""}`);
      if (!tokens.every((t) => hay.includes(t))) return false;
    }
    return true;
  });
  return rows.sort((a, b) => f.sort === "provider" ? a.provider.localeCompare(b.provider) : f.sort === "deadline" ? (a.deadlineIso ?? "9999").localeCompare(b.deadlineIso ?? "9999") : a.name.localeCompare(b.name));
}
