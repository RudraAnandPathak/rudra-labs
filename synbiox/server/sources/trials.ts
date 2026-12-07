// ClinicalTrials.gov API v2.
import { ApiError, asArray, upstreamJson } from "../core";

const CTG = "https://clinicaltrials.gov/api/v2/studies";
export const CTG_SOURCE = { name: "ClinicalTrials.gov API v2", url: "https://clinicaltrials.gov/data-api/api" };

export const TRIAL_STATUSES = [
  "RECRUITING",
  "NOT_YET_RECRUITING",
  "ACTIVE_NOT_RECRUITING",
  "ENROLLING_BY_INVITATION",
  "COMPLETED",
  "SUSPENDED",
  "TERMINATED",
  "WITHDRAWN",
  "UNKNOWN",
] as const;
export const TRIAL_PHASES = ["EARLY_PHASE1", "PHASE1", "PHASE2", "PHASE3", "PHASE4", "NA"] as const;

export interface Trial {
  nctId: string;
  title: string;
  officialTitle?: string;
  status: string;
  phases: string[];
  studyType?: string;
  sponsor?: string;
  conditions: string[];
  interventions: { type?: string; name: string }[];
  startDate?: string;
  completionDate?: string;
  lastUpdate?: string;
  enrollment?: number;
  summary?: string;
  description?: string;
  locations: { facility?: string; city?: string; country?: string; status?: string }[];
  countries: string[];
  hasResults: boolean;
  primaryOutcomes: string[];
  eligibility?: { criteria?: string; sex?: string; minimumAge?: string; maximumAge?: string; healthyVolunteers?: boolean };
  url: string;
}

interface CtgStudy {
  hasResults?: boolean;
  protocolSection?: {
    identificationModule?: { nctId: string; briefTitle?: string; officialTitle?: string };
    statusModule?: {
      overallStatus?: string;
      startDateStruct?: { date?: string };
      primaryCompletionDateStruct?: { date?: string };
      completionDateStruct?: { date?: string };
      lastUpdatePostDateStruct?: { date?: string };
    };
    sponsorCollaboratorsModule?: { leadSponsor?: { name?: string } };
    descriptionModule?: { briefSummary?: string; detailedDescription?: string };
    conditionsModule?: { conditions?: string[] };
    designModule?: { studyType?: string; phases?: string[]; enrollmentInfo?: { count?: number } };
    armsInterventionsModule?: { interventions?: { type?: string; name: string }[] };
    contactsLocationsModule?: { locations?: { facility?: string; city?: string; country?: string; status?: string }[] };
    outcomesModule?: { primaryOutcomes?: { measure: string }[] };
    eligibilityModule?: { eligibilityCriteria?: string; sex?: string; minimumAge?: string; maximumAge?: string; healthyVolunteers?: boolean };
  };
}

export function normTrial(s: CtgStudy, full = false): Trial {
  const p = s.protocolSection ?? {};
  const nct = p.identificationModule?.nctId ?? "";
  const locs = asArray(p.contactsLocationsModule?.locations);
  return {
    nctId: nct,
    title: p.identificationModule?.briefTitle ?? nct,
    officialTitle: p.identificationModule?.officialTitle,
    status: p.statusModule?.overallStatus ?? "UNKNOWN",
    phases: asArray(p.designModule?.phases),
    studyType: p.designModule?.studyType,
    sponsor: p.sponsorCollaboratorsModule?.leadSponsor?.name,
    conditions: asArray(p.conditionsModule?.conditions),
    interventions: asArray(p.armsInterventionsModule?.interventions).map((i) => ({ type: i.type, name: i.name })),
    startDate: p.statusModule?.startDateStruct?.date,
    completionDate: p.statusModule?.completionDateStruct?.date ?? p.statusModule?.primaryCompletionDateStruct?.date,
    lastUpdate: p.statusModule?.lastUpdatePostDateStruct?.date,
    enrollment: p.designModule?.enrollmentInfo?.count,
    summary: p.descriptionModule?.briefSummary,
    description: full ? p.descriptionModule?.detailedDescription : undefined,
    locations: full ? locs.slice(0, 200) : locs.slice(0, 5),
    countries: [...new Set(locs.map((l) => l.country).filter((c): c is string => !!c))],
    hasResults: !!s.hasResults,
    primaryOutcomes: asArray(p.outcomesModule?.primaryOutcomes).map((o) => o.measure).slice(0, 10),
    eligibility: full
      ? {
          criteria: p.eligibilityModule?.eligibilityCriteria,
          sex: p.eligibilityModule?.sex,
          minimumAge: p.eligibilityModule?.minimumAge,
          maximumAge: p.eligibilityModule?.maximumAge,
          healthyVolunteers: p.eligibilityModule?.healthyVolunteers,
        }
      : undefined,
    url: `https://clinicaltrials.gov/study/${nct}`,
  };
}

export interface TrialSearch {
  condition: string;
  intervention: string;
  title: string;
  term: string;
  location: string;
  statuses: string[];
  phases: string[];
  sort: "relevance" | "updated" | "start";
  pageToken: string;
  pageSize: number;
}

export function buildTrialUrl(p: TrialSearch): string {
  const params = new URLSearchParams();
  if (p.condition) params.set("query.cond", p.condition);
  if (p.intervention) params.set("query.intr", p.intervention);
  if (p.title) params.set("query.titles", p.title);
  if (p.term) params.set("query.term", p.term);
  if (p.location) params.set("query.locn", p.location);
  if (!params.toString()) throw new ApiError(400, "invalid_input", "Enter a condition, intervention, title, keyword or location.");
  const statuses = p.statuses.filter((s) => (TRIAL_STATUSES as readonly string[]).includes(s));
  if (statuses.length) params.set("filter.overallStatus", statuses.join(","));
  const phases = p.phases.filter((s) => (TRIAL_PHASES as readonly string[]).includes(s));
  if (phases.length) params.set("filter.advanced", `AREA[Phase](${phases.join(" OR ")})`);
  if (p.sort === "updated") params.set("sort", "LastUpdatePostDate:desc");
  if (p.sort === "start") params.set("sort", "StartDate:desc");
  params.set("pageSize", String(p.pageSize));
  params.set("countTotal", "true");
  params.set("format", "json");
  if (p.pageToken) params.set("pageToken", p.pageToken);
  return `${CTG}?${params.toString()}`;
}

export async function searchTrials(p: TrialSearch) {
  const data = await upstreamJson<{ totalCount?: number; nextPageToken?: string; studies?: CtgStudy[] }>(buildTrialUrl(p), {
    source: "ClinicalTrials.gov",
    timeoutMs: 20000,
  });
  return {
    total: data?.totalCount ?? 0,
    nextPageToken: data?.nextPageToken ?? null,
    results: asArray(data?.studies).map((s) => normTrial(s)),
    source: CTG_SOURCE,
  };
}

export async function getTrial(nct: string): Promise<Trial> {
  const data = await upstreamJson<CtgStudy>(`${CTG}/${nct.toUpperCase()}?format=json`, { source: "ClinicalTrials.gov", allow404: true });
  if (!data?.protocolSection) throw new ApiError(404, "not_found", `ClinicalTrials.gov has no record ${nct}.`, "ClinicalTrials.gov");
  return normTrial(data, true);
}

export async function countTrials(params: Record<string, string>): Promise<number> {
  const q = new URLSearchParams({ ...params, countTotal: "true", pageSize: "1", format: "json", fields: "NCTId" });
  const data = await upstreamJson<{ totalCount?: number }>(`${CTG}?${q.toString()}`, { source: "ClinicalTrials.gov" });
  return data?.totalCount ?? 0;
}

export async function recentTrialUpdates(size = 8) {
  const params = new URLSearchParams({
    "filter.overallStatus": "RECRUITING",
    sort: "LastUpdatePostDate:desc",
    pageSize: String(size),
    format: "json",
    "query.term": "AREA[StudyType]INTERVENTIONAL",
  });
  const data = await upstreamJson<{ studies?: CtgStudy[] }>(`${CTG}?${params.toString()}`, { source: "ClinicalTrials.gov" });
  return asArray(data?.studies).map((s) => normTrial(s));
}
