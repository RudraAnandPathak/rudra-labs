// Builds public/data/dataset.json (read by the browser) and db/seed.sql (loaded into D1)
// from the sourced seed files in data/seed. Run: npm run data
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { subjectArea, SUBJECT_AREAS } from "./subjects.mjs";

const read = (n) => JSON.parse(readFileSync(new URL(`../data/seed/${n}.json`, import.meta.url), "utf8"));
const urlReport = (() => { try { return JSON.parse(readFileSync(new URL("../data/url-report.json", import.meta.url), "utf8")); } catch { return { results: [] }; } })();
const linkByUrl = new Map(urlReport.results.map((r) => [r.url, r]));
const linkStatusOf = (url) => { const r = linkByUrl.get(url); if (!r) return ["unchecked", null]; const on = r.checkedOn ?? null; if (r.status === 404 || r.status === 410) return ["broken", on]; if (r.status === 0 || r.status >= 400) return ["blocked", on]; return [new URL(r.finalUrl).origin !== new URL(r.url).origin ? "redirected" : "ok", on]; };
const sources = read("sources").map((s) => { const [linkStatus, linkCheckedOn] = linkStatusOf(s.url); return { ...s, academicYear: s.academicYear ?? null, verificationStatus: s.verificationStatus ?? (s.kind === "reference" ? "reference_only" : "verified"), linkStatus, linkCheckedOn }; }), universities = read("universities"), tuition = read("tuition"),
  requirements = read("requirements"), deadlines = read("deadlines"),
  scholarshipsRaw = read("scholarships").map((s) => ({ ...s, subjects: s.subjects ?? null, eligibleNationalityCodes: s.eligibleNationalityCodes ?? null, academicYear: s.academicYear ?? null, applicationUrl: s.applicationUrl ?? null, minAcademic: s.minAcademic ?? null, documents: s.documents ?? null, categories: [...s.categories].sort(), levels: [...s.levels].sort() }));
const featured = read("featured"), facts = read("facts").sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)), programDetails = read("program_details").sort((a, b) => (a.programId < b.programId ? -1 : 1)), campusPlaces = read("campus_places").sort((a, b) => (a.id < b.id ? -1 : 1)), rates = read("rates");
const programs = read("programs").map((p) => ({ ...p, subjectArea: subjectArea(p.name), subjectDerived: true }));

// ---- validation: every fact must resolve to a source; no orphan references
const srcIds = new Set(sources.map((s) => s.id)), uniIds = new Set(universities.map((u) => u.id));
const fail = (m) => { console.error("DATA ERROR:", m); process.exit(1); };
for (const u of universities) if (!srcIds.has(u.baseSourceId)) fail(`university ${u.id} has unknown source`);
for (const [name, rows, key] of [["programs", programs, "universityId"], ["tuition", tuition, "universityId"], ["requirements", requirements, "universityId"], ["deadlines", deadlines, "universityId"]])
  for (const r of rows) {
    if (!srcIds.has(r.sourceId)) fail(`${name} ${r.id} has unknown source ${r.sourceId}`);
    if (r[key] && !uniIds.has(r[key])) fail(`${name} ${r.id} references unknown university ${r[key]}`);
  }
for (const s of scholarshipsRaw) {
  if (!srcIds.has(s.sourceId)) fail(`scholarship ${s.id} has unknown source`);
  if (s.universityId && !uniIds.has(s.universityId)) fail(`scholarship ${s.id} unknown university ${s.universityId}`);
}
{
  const progIds = new Set(programs.map((p) => p.id)); const ranks = new Set(); const seen = new Set();
  const CATS = new Set(JSON.parse(readFileSync(new URL("../scripts/fact-categories.json", import.meta.url), "utf8")));
  for (const f of featured) { if (!uniIds.has(f.universityId)) fail(`featured ${f.universityId} is not a university`); if (ranks.has(f.position)) fail(`duplicate featured position ${f.position}`); ranks.add(f.position); if (!["flagship", "featured"].includes(f.level)) fail(`featured ${f.universityId} bad level`); }
  for (const f of facts) {
    if (!uniIds.has(f.universityId)) fail(`fact ${f.id} unknown university`); if (!srcIds.has(f.sourceId)) fail(`fact ${f.id} unknown source ${f.sourceId}`);
    if (f.programId && !progIds.has(f.programId)) fail(`fact ${f.id} unknown programme ${f.programId}`); if (!CATS.has(f.category)) fail(`fact ${f.id} unknown category ${f.category}`);
    if (!f.title || !f.description || !f.accessedOn) fail(`fact ${f.id} is incomplete`);
    const k = [f.universityId, f.programId ?? "", f.category, f.title, f.academicYear ?? ""].join("|"); if (seen.has(k)) fail(`fact ${f.id} duplicates another record (same university, category, title and academic year)`); seen.add(k);
  }
  for (const d of programDetails) { if (!progIds.has(d.programId)) fail(`program detail ${d.programId} unknown programme`); if (!srcIds.has(d.sourceId)) fail(`program detail ${d.programId} unknown source`); }
  for (const c of campusPlaces) { if (!uniIds.has(c.universityId) || !srcIds.has(c.sourceId)) fail(`campus place ${c.id} has an unknown reference`); if (!(Math.abs(c.lat) <= 90 && Math.abs(c.lng) <= 180)) fail(`campus place ${c.id} has invalid coordinates`); }
  for (const r of rates) { if (!srcIds.has(r.sourceId) || !(r.rate > 0)) fail(`rate ${r.id} is invalid`); }
}
for (const s of sources) if (!/^https:\/\//.test(s.url)) fail(`source ${s.id} needs an https URL`);
const dup = (rows, n) => { const seen = new Set(); for (const r of rows) { if (seen.has(r.id)) fail(`duplicate ${n} id ${r.id}`); seen.add(r.id); } };
[["sources", sources], ["universities", universities], ["programs", programs], ["tuition", tuition], ["requirements", requirements], ["deadlines", deadlines], ["scholarships", scholarshipsRaw], ["facts", facts], ["campus_places", campusPlaces], ["rates", rates]].forEach(([n, r]) => dup(r, n));

// ---- dataset.json
const verifiedDates = sources.map((s) => s.verifiedOn).sort();
const dataset = {
  meta: {
    version: "1.5.0",
    dataVerifiedOn: verifiedDates[verifiedDates.length - 1],
    oldestVerification: verifiedDates[0],
    subjectAreas: SUBJECT_AREAS,
    counts: { universities: universities.length, programs: programs.length, scholarships: scholarshipsRaw.length, sources: sources.length, tuition: tuition.length, requirements: requirements.length, deadlines: deadlines.length, featured: featured.length, facts: facts.length, programDetails: programDetails.length, campusPlaces: campusPlaces.length },
  },
  sources, universities, programs, tuition, requirements, deadlines, scholarships: scholarshipsRaw,
  featured, facts, programDetails, campusPlaces, rates,
};
mkdirSync(new URL("../public/data/", import.meta.url), { recursive: true });
writeFileSync(new URL("../public/data/dataset.json", import.meta.url), JSON.stringify(dataset));

// ---- seed.sql
const q = (v) => v === null || v === undefined ? "NULL" : typeof v === "number" ? String(v) : typeof v === "boolean" ? (v ? "1" : "0") : `'${String(v).replace(/'/g, "''")}'`;
const ins = (table, cols, rows, map) => rows.map((r) => `INSERT INTO ${table} (${cols.join(",")}) VALUES (${map(r).map(q).join(",")});`);
const out = ["-- Generated by scripts/build-data.mjs from data/seed/*.json. Do not edit by hand."];
for (const t of ["reference_rates", "campus_places", "program_details", "profile_facts", "featured_universities", "scholarship_excluded_nationalities", "scholarship_eligibility", "scholarship_levels", "scholarship_categories", "application_deadlines", "admission_requirements", "tuition_information", "programs", "scholarships", "universities", "sources"]) out.push(`DELETE FROM ${t};`);
out.push(...ins("sources", ["id","organization","title","url","kind","verified_on","confidence","note","academic_year","verification_status","link_status","link_checked_on"], sources, (s) => [s.id,s.organization,s.title,s.url,s.kind,s.verifiedOn,s.confidence,s.note,s.academicYear,s.verificationStatus,s.linkStatus,s.linkCheckedOn]));
out.push(...ins("universities", ["id","name","country_code","country","city","website","established","type","lat","lng","wikidata_id","base_source_id","campus_info"], universities, (u) => [u.id,u.name,u.countryCode,u.country,u.city,u.website,u.established,u.type,u.lat,u.lng,u.wikidataId,u.baseSourceId,u.campus]));
out.push(...ins("programs", ["id","university_id","name","level","degree","subject_area","subject_derived","source_id"], programs, (p) => [p.id,p.universityId,p.name,p.level,p.degree,p.subjectArea,p.subjectDerived,p.sourceId]));
out.push(...ins("tuition_information", ["id","university_id","level","student_group","label","amount_min","amount_max","currency","period","applies_from","note","source_id"], tuition, (t) => [t.id,t.universityId,t.level,t.studentGroup,t.label,t.amountMin,t.amountMax,t.currency,t.period,t.appliesFrom,t.note,t.sourceId]));
out.push(...ins("admission_requirements", ["id","university_id","level","kind","test","min_overall","min_section","required_tests","detail","source_id"], requirements, (r) => [r.id,r.universityId,r.level,r.kind,r.test,r.minOverall,r.minSection,r.requiredTests ? JSON.stringify(r.requiredTests) : null,r.detail,r.sourceId]));
out.push(...ins("application_deadlines", ["id","university_id","scholarship_id","level","intake","label","date_iso","recurring_md","date_text","kind","note","source_id"], deadlines, (d) => [d.id,d.universityId,d.scholarshipId,d.level,d.intake,d.label,d.dateIso,d.recurringMd,d.dateText,d.kind,d.note,d.sourceId]));
out.push(...ins("scholarships", ["id","name","provider","provider_type","university_id","host_country_code","funding_type","funding_percent","tuition_coverage","living_allowance","other_benefits","nationality_rule","eligible_nationalities","need_based","merit_based","documents","deadline_text","deadline_iso","link","note","source_id","academic_year","application_url","subjects_json","eligible_codes_json","min_academic"], scholarshipsRaw, (s) => [s.id,s.name,s.provider,s.providerType,s.universityId,s.hostCountryCode,s.fundingType,s.fundingPercent,s.tuitionCoverage,s.livingAllowance,s.otherBenefits,s.nationalityRule,s.eligibleNationalities,s.needBased,s.meritBased,s.documents ? JSON.stringify(s.documents) : null,s.deadlineText,s.deadlineIso,s.link,s.note,s.sourceId,s.academicYear,s.applicationUrl,s.subjects ? JSON.stringify(s.subjects) : null,s.eligibleNationalityCodes ? JSON.stringify(s.eligibleNationalityCodes) : null,s.minAcademic]));
out.push(...ins("featured_universities", ["university_id","region","position","level","note","summary"], featured, (f) => [f.universityId,f.region,f.position,f.level,f.note,f.summary]));
out.push(...ins("profile_facts", ["id","university_id","program_id","category","title","description","academic_year","source_id","accessed_on","conflict"], facts, (f) => [f.id,f.universityId,f.programId ?? null,f.category,f.title,f.description,f.academicYear ?? null,f.sourceId,f.accessedOn,f.conflict ? 1 : 0]));
out.push(...ins("program_details", ["program_id","duration","school","overview","entry_summary","careers_json","curriculum_json","academic_year","source_id","accessed_on"], programDetails, (d) => [d.programId,d.duration ?? null,d.school ?? null,d.overview ?? null,d.entrySummary ?? null,d.careers ? JSON.stringify(d.careers) : null,d.curriculum ? JSON.stringify(d.curriculum) : null,d.academicYear ?? null,d.sourceId,d.accessedOn]));
out.push(...ins("campus_places", ["id","university_id","name","category","lat","lng","description","source_id"], campusPlaces, (c) => [c.id,c.universityId,c.name,c.category,c.lat,c.lng,c.description ?? null,c.sourceId]));
out.push(...ins("reference_rates", ["id","base","quote","rate","as_of","method","source_id"], rates, (r) => [r.id,r.base,r.quote,r.rate,r.asOf,r.method,r.sourceId]));
for (const s of scholarshipsRaw) {
  s.categories.forEach((c) => out.push(...ins("scholarship_categories", ["scholarship_id","category"], [c], (c) => [s.id, c])));
  s.levels.forEach((l) => out.push(...ins("scholarship_levels", ["scholarship_id","level"], [l], (l) => [s.id, l])));
  s.eligibility.forEach((e, i) => out.push(...ins("scholarship_eligibility", ["scholarship_id","position","statement"], [e], (e) => [s.id, i, e])));
  s.excludedNationalityCodes.forEach((c) => out.push(...ins("scholarship_excluded_nationalities", ["scholarship_id","country_code"], [c], (c) => [s.id, c])));
}
mkdirSync(new URL("../db/", import.meta.url), { recursive: true });
writeFileSync(new URL("../db/seed.sql", import.meta.url), out.join("\n") + "\n");
console.log("dataset:", JSON.stringify(dataset.meta.counts), "| subject coverage:", programs.filter((p) => p.subjectArea).length + "/" + programs.length);
