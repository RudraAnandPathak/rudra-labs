import type { CampusPlace, Dataset, Deadline, Fact, FeaturedEntry, Program, ProgramDetail, Requirement, Scholarship, Source, Tuition, University } from "./types";

export interface DataIndex {
  data: Dataset;
  universityById: Map<string, University>;
  sourceById: Map<string, Source>;
  scholarshipById: Map<string, Scholarship>;
  programsByUni: Map<string, Program[]>;
  tuitionByUni: Map<string, Tuition[]>;
  requirementsByUni: Map<string, Requirement[]>;
  deadlinesByUni: Map<string, Deadline[]>;
  scholarshipsByUni: Map<string, Scholarship[]>;
  countries: { code: string; name: string }[];
  featuredById: Map<string, FeaturedEntry>;
  factsByUni: Map<string, Fact[]>;
  detailByProgram: Map<string, ProgramDetail>;
  placesByUni: Map<string, CampusPlace[]>;
}
function group<T>(rows: T[], key: (r: T) => string | null): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const r of rows) { const k = key(r); if (!k) continue; (m.get(k) ?? m.set(k, []).get(k)!).push(r); }
  return m;
}
export function buildIndex(data: Dataset): DataIndex {
  const countries = [...new Map(data.universities.map((u) => [u.countryCode, u.country])).entries()]
    .map(([code, name]) => ({ code, name })).sort((a, b) => a.name.localeCompare(b.name));
  return {
    data,
    universityById: new Map(data.universities.map((u) => [u.id, u])),
    sourceById: new Map(data.sources.map((s) => [s.id, s])),
    scholarshipById: new Map(data.scholarships.map((s) => [s.id, s])),
    programsByUni: group(data.programs, (p) => p.universityId),
    tuitionByUni: group(data.tuition, (t) => t.universityId),
    requirementsByUni: group(data.requirements, (r) => r.universityId),
    deadlinesByUni: group(data.deadlines, (d) => d.universityId),
    scholarshipsByUni: group(data.scholarships, (s) => s.universityId),
    countries,
    featuredById: new Map((data.featured ?? []).map((f) => [f.universityId, f])),
    factsByUni: group(data.facts ?? [], (f) => f.universityId),
    detailByProgram: new Map((data.programDetails ?? []).map((d) => [d.programId, d])),
    placesByUni: group(data.campusPlaces ?? [], (p) => p.universityId),
  };
}
export async function fetchDataset(fetcher: typeof fetch = fetch, url = "/data/dataset.json"): Promise<Dataset> {
  const res = await fetcher(url, { cache: "no-cache" });
  if (!res.ok) throw new Error(`The dataset could not be loaded (HTTP ${res.status}).`);
  const json = (await res.json()) as Dataset;
  if (!json?.universities?.length) throw new Error("The dataset file is empty or malformed.");
  return json;
}
