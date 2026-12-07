import { daysBetween, todayIso } from "./format";
import type { DataIndex } from "./dataset";
import type { Source } from "./types";

export interface QualityReport {
  generatedOn: string;
  totals: Record<"universities" | "countries" | "programs" | "tuition" | "requirements" | "deadlines" | "scholarships" | "sources", number>;
  verification: { verified: number; partial: number; awaiting: number; referenceOnly: number; officialSources: number; referenceSources: number };
  /** Universities with no record of a given kind. A missing record is a gap, never a zero. */
  missing: { tuition: string[]; requirements: string[]; programs: string[]; deadlines: string[]; officialFacts: string[]; coordinates: string[] };
  expired: { deadlines: { id: string; label: string; date: string; owner: string }[]; scholarships: { id: string; name: string; date: string }[] };
  links: { ok: number; redirected: number; blocked: number; broken: number; unchecked: number; broken_list: { id: string; title: string; url: string }[] };
  awaiting: { id: string; title: string; organization: string }[];
  freshness: { label: string; count: number }[]; oldest: string | null; newest: string | null;
  byCountry: { code: string; name: string; universities: number; withTuition: number; withRequirements: number; withPrograms: number }[];
}
const isVerified = (s: Source) => s.kind === "official" && (s.verificationStatus === "verified" || s.verificationStatus === "partially_verified");

export function buildQualityReport(ix: DataIndex, today = todayIso()): QualityReport {
  const d = ix.data; const names = (ids: string[]) => ids.map((id) => ix.universityById.get(id)?.name ?? id).sort();
  const uni = d.universities;
  const has = <T,>(m: Map<string, T[]>, id: string) => (m.get(id) ?? []).length > 0;
  const officialFact = (id: string) => [...(ix.tuitionByUni.get(id) ?? []), ...(ix.requirementsByUni.get(id) ?? []), ...(ix.deadlinesByUni.get(id) ?? []), ...(ix.programsByUni.get(id) ?? [])].some((r) => { const s = ix.sourceById.get(r.sourceId); return !!s && isVerified(s); });
  const age = (s: Source) => daysBetween(s.verifiedOn, today);
  const buckets: QualityReport["freshness"] = [{ label: "Checked in the last 30 days", count: 0 }, { label: "31 to 90 days ago", count: 0 }, { label: "91 to 180 days ago", count: 0 }, { label: "More than 180 days ago", count: 0 }];
  for (const s of d.sources) { const a = age(s); buckets[a <= 30 ? 0 : a <= 90 ? 1 : a <= 180 ? 2 : 3].count++; }
  const dates = d.sources.map((s) => s.verifiedOn).sort();
  const by = new Map<string, QualityReport["byCountry"][number]>();
  for (const u of uni) { const c = by.get(u.countryCode) ?? { code: u.countryCode, name: u.country, universities: 0, withTuition: 0, withRequirements: 0, withPrograms: 0 }; c.universities++; if (has(ix.tuitionByUni, u.id)) c.withTuition++; if (has(ix.requirementsByUni, u.id)) c.withRequirements++; if (has(ix.programsByUni, u.id)) c.withPrograms++; by.set(u.countryCode, c); }
  const link = (k: string) => d.sources.filter((s) => s.linkStatus === k).length;
  return {
    generatedOn: today,
    totals: { universities: uni.length, countries: new Set(uni.map((u) => u.countryCode)).size, programs: d.programs.length, tuition: d.tuition.length, requirements: d.requirements.length, deadlines: d.deadlines.length, scholarships: d.scholarships.length, sources: d.sources.length },
    verification: { verified: d.sources.filter((s) => s.verificationStatus === "verified").length, partial: d.sources.filter((s) => s.verificationStatus === "partially_verified").length, awaiting: d.sources.filter((s) => s.verificationStatus === "awaiting_verification").length, referenceOnly: d.sources.filter((s) => s.verificationStatus === "reference_only").length, officialSources: d.sources.filter((s) => s.kind === "official").length, referenceSources: d.sources.filter((s) => s.kind === "reference").length },
    missing: { tuition: names(uni.filter((u) => !has(ix.tuitionByUni, u.id)).map((u) => u.id)), requirements: names(uni.filter((u) => !has(ix.requirementsByUni, u.id)).map((u) => u.id)), programs: names(uni.filter((u) => !has(ix.programsByUni, u.id)).map((u) => u.id)), deadlines: names(uni.filter((u) => !has(ix.deadlinesByUni, u.id)).map((u) => u.id)), officialFacts: names(uni.filter((u) => !officialFact(u.id)).map((u) => u.id)), coordinates: names(uni.filter((u) => u.lat === null || u.lng === null).map((u) => u.id)) },
    expired: { deadlines: d.deadlines.filter((x) => x.dateIso && x.dateIso < today).map((x) => ({ id: x.id, label: x.label, date: x.dateIso!, owner: ix.universityById.get(x.universityId ?? "")?.name ?? ix.scholarshipById.get(x.scholarshipId ?? "")?.name ?? "" })), scholarships: d.scholarships.filter((s) => s.deadlineIso && s.deadlineIso < today).map((s) => ({ id: s.id, name: s.name, date: s.deadlineIso! })) },
    links: { ok: link("ok"), redirected: link("redirected"), blocked: link("blocked"), broken: link("broken"), unchecked: link("unchecked"), broken_list: d.sources.filter((s) => s.linkStatus === "broken").map((s) => ({ id: s.id, title: s.title, url: s.url })) },
    awaiting: d.sources.filter((s) => s.verificationStatus === "awaiting_verification").map((s) => ({ id: s.id, title: s.title, organization: s.organization })),
    freshness: buckets, oldest: dates[0] ?? null, newest: dates[dates.length - 1] ?? null,
    byCountry: [...by.values()].sort((a, b) => b.universities - a.universities || a.name.localeCompare(b.name)),
  };
}
