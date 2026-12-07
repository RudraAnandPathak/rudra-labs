import { buildIndex, type DataIndex } from "../../../src/lib/dataset";
import type { CampusPlace, Dataset, Deadline, Fact, FeaturedEntry, Program, ProgramDetail, ReferenceRate, Requirement, Scholarship, Source, Tuition, University } from "../../../src/lib/types";

type Row = Record<string, any>;
const all = async (db: D1Database, sql: string): Promise<Row[]> => (await db.prepare(sql).all<Row>()).results ?? [];
const bool = (v: unknown) => v === 1 || v === true;

/** Reads the normalised D1 tables and rebuilds the same Dataset shape the browser uses. Static SQL only; no user input reaches these queries. */
export async function loadDatasetFromD1(db: D1Database): Promise<Dataset> {
  const [sources, unis, programs, tuition, reqs, deadlines, schol, cats, lvls, elig, excl, feat, facts, pdet, places, rates] = await Promise.all([
    all(db, "SELECT * FROM sources ORDER BY id"), all(db, "SELECT * FROM universities ORDER BY id"), all(db, "SELECT * FROM programs ORDER BY id"),
    all(db, "SELECT * FROM tuition_information ORDER BY id"), all(db, "SELECT * FROM admission_requirements ORDER BY id"),
    all(db, "SELECT * FROM application_deadlines ORDER BY id"), all(db, "SELECT * FROM scholarships ORDER BY id"),
    all(db, "SELECT * FROM scholarship_categories"), all(db, "SELECT * FROM scholarship_levels"),
    all(db, "SELECT * FROM scholarship_eligibility ORDER BY scholarship_id, position"), all(db, "SELECT * FROM scholarship_excluded_nationalities"),
    all(db, "SELECT * FROM featured_universities ORDER BY position"), all(db, "SELECT * FROM profile_facts ORDER BY id"), all(db, "SELECT * FROM program_details ORDER BY program_id"), all(db, "SELECT * FROM campus_places ORDER BY id"), all(db, "SELECT * FROM reference_rates ORDER BY id"),
  ]);
  const by = <T>(rows: Row[], f: (r: Row) => T) => { const m = new Map<string, T[]>(); for (const r of rows) (m.get(r.scholarship_id) ?? m.set(r.scholarship_id, []).get(r.scholarship_id)!).push(f(r)); return m; };
  const c = by(cats, (r) => r.category), l = by(lvls, (r) => r.level), e = by(elig, (r) => r.statement), x = by(excl, (r) => r.country_code);
  const dates = sources.map((s) => s.verified_on as string).sort();
  return {
    meta: { version: "1.1.0", dataVerifiedOn: dates.at(-1) ?? "", oldestVerification: dates[0] ?? "", subjectAreas: [], counts: {} },
    sources: sources.map((r): Source => ({ id: r.id, organization: r.organization, title: r.title, url: r.url, kind: r.kind, verifiedOn: r.verified_on, confidence: r.confidence, note: r.note, academicYear: r.academic_year, verificationStatus: r.verification_status, linkStatus: r.link_status, linkCheckedOn: r.link_checked_on })),
    universities: unis.map((r): University => ({ id: r.id, name: r.name, countryCode: r.country_code, country: r.country, city: r.city, website: r.website, established: r.established, type: r.type, lat: r.lat, lng: r.lng, wikidataId: r.wikidata_id, baseSourceId: r.base_source_id, campus: r.campus_info })),
    programs: programs.map((r): Program => ({ id: r.id, universityId: r.university_id, name: r.name, level: r.level, degree: r.degree, subjectArea: r.subject_area, subjectDerived: bool(r.subject_derived), sourceId: r.source_id })),
    tuition: tuition.map((r): Tuition => ({ id: r.id, universityId: r.university_id, level: r.level, studentGroup: r.student_group, label: r.label, amountMin: r.amount_min, amountMax: r.amount_max, currency: r.currency, period: r.period, appliesFrom: r.applies_from, note: r.note, sourceId: r.source_id })),
    requirements: reqs.map((r): Requirement => ({ id: r.id, universityId: r.university_id, level: r.level, kind: r.kind, test: r.test, minOverall: r.min_overall, minSection: r.min_section, requiredTests: r.required_tests ? JSON.parse(r.required_tests) : null, detail: r.detail, sourceId: r.source_id })),
    deadlines: deadlines.map((r): Deadline => ({ id: r.id, universityId: r.university_id, scholarshipId: r.scholarship_id, level: r.level, intake: r.intake, label: r.label, dateIso: r.date_iso, recurringMd: r.recurring_md, dateText: r.date_text, kind: r.kind, note: r.note, sourceId: r.source_id })),
    scholarships: schol.map((r): Scholarship => ({ id: r.id, name: r.name, provider: r.provider, providerType: r.provider_type, universityId: r.university_id, hostCountryCode: r.host_country_code, categories: c.get(r.id) ?? [], levels: l.get(r.id) ?? [], fundingType: r.funding_type, fundingPercent: r.funding_percent, tuitionCoverage: r.tuition_coverage, livingAllowance: r.living_allowance, otherBenefits: r.other_benefits, eligibility: e.get(r.id) ?? [], nationalityRule: r.nationality_rule, eligibleNationalities: r.eligible_nationalities, excludedNationalityCodes: x.get(r.id) ?? [], needBased: bool(r.need_based), meritBased: bool(r.merit_based), documents: r.documents ? JSON.parse(r.documents) : null, deadlineText: r.deadline_text, deadlineIso: r.deadline_iso, link: r.link, sourceId: r.source_id, note: r.note, subjects: r.subjects_json ? JSON.parse(r.subjects_json) : null, eligibleNationalityCodes: r.eligible_codes_json ? JSON.parse(r.eligible_codes_json) : null, academicYear: r.academic_year, applicationUrl: r.application_url, minAcademic: r.min_academic })),
    featured: feat.map((r): FeaturedEntry => ({ universityId: r.university_id, region: r.region, position: r.position, level: r.level, note: r.note, summary: r.summary })),
    facts: facts.map((r): Fact => ({ id: r.id, universityId: r.university_id, programId: r.program_id, category: r.category, title: r.title, description: r.description, academicYear: r.academic_year, sourceId: r.source_id, accessedOn: r.accessed_on, ...(r.conflict ? { conflict: true } : {}) })),
    programDetails: pdet.map((r): ProgramDetail => ({ programId: r.program_id, duration: r.duration, school: r.school, overview: r.overview, entrySummary: r.entry_summary, careers: r.careers_json ? JSON.parse(r.careers_json) : null, curriculum: r.curriculum_json ? JSON.parse(r.curriculum_json) : null, academicYear: r.academic_year, sourceId: r.source_id, accessedOn: r.accessed_on })),
    campusPlaces: places.map((r): CampusPlace => ({ id: r.id, universityId: r.university_id, name: r.name, category: r.category, lat: r.lat, lng: r.lng, description: r.description, sourceId: r.source_id })),
    rates: rates.map((r): ReferenceRate => ({ id: r.id, base: r.base, quote: r.quote, rate: r.rate, asOf: r.as_of, method: r.method, sourceId: r.source_id })),
  };
}
let cache: { at: number; ix: DataIndex } | null = null;
export async function getIndex(db: D1Database, ttlMs = 60_000, now = Date.now()): Promise<DataIndex> {
  if (cache && now - cache.at < ttlMs) return cache.ix;
  const ix = buildIndex(await loadDatasetFromD1(db));
  cache = { at: now, ix };
  return ix;
}
export function resetStoreCache() { cache = null; }
