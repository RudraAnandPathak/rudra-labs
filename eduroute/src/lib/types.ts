export type Level = "bachelors" | "masters" | "doctoral";
export type LevelOrAll = Level | "all";
export const LEVELS: Level[] = ["bachelors", "masters", "doctoral"];
export const LEVEL_LABEL: Record<LevelOrAll, string> = { bachelors: "Bachelor's", masters: "Master's", doctoral: "Doctoral", all: "All levels" };

export interface Source {
  id: string; organization: string; title: string; url: string;
  kind: "official" | "reference"; verifiedOn: string; confidence: "high" | "medium" | "low"; note: string | null;
  academicYear: string | null; verificationStatus: VerificationStatus; linkStatus: LinkStatus; linkCheckedOn: string | null;
}
export type VerificationStatus = "verified" | "partially_verified" | "awaiting_verification" | "reference_only";
export type LinkStatus = "ok" | "redirected" | "blocked" | "broken" | "unchecked";
export const VERIFICATION_LABEL: Record<VerificationStatus, string> = { verified: "Verified against the official page", partially_verified: "Partly verified", awaiting_verification: "Awaiting verification", reference_only: "Reference source (not the institution)" };
export interface University {
  id: string; name: string; countryCode: string; country: string; city: string | null; website: string | null;
  established: number | null; type: "public" | "private" | null; lat: number | null; lng: number | null;
  wikidataId: string | null; baseSourceId: string; campus: string | null;
}
export interface Program {
  id: string; universityId: string; name: string; level: Level; degree: string | null;
  subjectArea: string | null; subjectDerived: boolean; sourceId: string;
}
export interface Tuition {
  id: string; universityId: string; level: LevelOrAll; studentGroup: string; label: string;
  amountMin: number | null; amountMax: number | null; currency: string; period: "year" | "semester" | "programme";
  appliesFrom: string | null; note: string | null; sourceId: string;
}
export interface Requirement {
  id: string; universityId: string; level: LevelOrAll; kind: "english_test" | "other"; test: string | null;
  minOverall: number | null; minSection: number | null; requiredTests: string[] | null; detail: string; sourceId: string;
}
export interface Deadline {
  id: string; universityId: string | null; scholarshipId: string | null; level: LevelOrAll; intake: string | null; label: string;
  dateIso: string | null; recurringMd: string | null; dateText: string; kind: "application" | "scholarship" | "payment" | "document";
  note: string | null; sourceId: string;
}
export type ScholarshipCategory = "fully_funded" | "partially_funded" | "merit" | "need" | "government" | "university" | "research";
export const CATEGORY_LABEL: Record<ScholarshipCategory, string> = {
  fully_funded: "Fully funded", partially_funded: "Partially funded", merit: "Merit", need: "Need-based",
  government: "Government", university: "University", research: "Research",
};
export interface Scholarship {
  id: string; name: string; provider: string; providerType: "government" | "university" | "foundation" | null;
  universityId: string | null; hostCountryCode: string | null; categories: ScholarshipCategory[]; levels: Level[];
  fundingType: "full" | "partial" | null; fundingPercent: number | null; tuitionCoverage: string | null;
  livingAllowance: string | null; otherBenefits: string | null; eligibility: string[];
  nationalityRule: "any_except" | "list" | "group" | "unspecified" | null; eligibleNationalities: string | null;
  excludedNationalityCodes: string[]; needBased: boolean; meritBased: boolean; documents: string[] | null;
  deadlineText: string | null; deadlineIso: string | null; link: string | null; sourceId: string; note: string | null;
  subjects: string[] | null; eligibleNationalityCodes: string[] | null; academicYear: string | null; applicationUrl: string | null; minAcademic: string | null;
}
export type FeaturedLevel = "flagship" | "featured";
export interface FeaturedEntry { universityId: string; region: string; position: number; level: FeaturedLevel; note: string | null; summary: string | null }
export const FACT_CATEGORIES = ["overview", "history", "location", "campus", "structure", "programmes", "curriculum", "admissions", "india", "english", "tests", "documents", "deadlines", "fees", "scholarships", "financial_aid", "accommodation", "student_life", "clubs", "sports", "food", "transport", "healthcare", "support", "research", "partnerships", "exchange", "internships", "careers", "ranking", "accreditation", "facilities", "contact"] as const;
export type FactCategory = (typeof FACT_CATEGORIES)[number];
/** One normalized, sourced statement about a university. History is kept: the same title may exist for several academic years. */
export interface Fact { id: string; universityId: string; programId: string | null; category: FactCategory; title: string; description: string; academicYear: string | null; sourceId: string; accessedOn: string; conflict?: boolean }
export interface CurriculumModule { code: string | null; title: string | null; au?: number | null; prerequisite?: string | null; kind?: string | null }
export interface CurriculumBlock { label: string; modules: CurriculumModule[]; note: string | null }
export interface ProgramDetail {
  programId: string; duration: string | null; school: string | null; overview: string | null; entrySummary: string | null;
  careers: string[] | null; curriculum: CurriculumBlock[] | null; academicYear: string | null; sourceId: string; accessedOn: string;
}
export interface CampusPlace { id: string; universityId: string; name: string; category: string; lat: number; lng: number; description: string | null; sourceId: string }
export interface ReferenceRate { id: string; base: string; quote: string; rate: number; asOf: string; method: string; sourceId: string }
export interface DatasetMeta {
  version: string; dataVerifiedOn: string; oldestVerification: string; subjectAreas: string[];
  counts: Record<string, number>;
}
export interface Dataset {
  meta: DatasetMeta; sources: Source[]; universities: University[]; programs: Program[]; tuition: Tuition[];
  requirements: Requirement[]; deadlines: Deadline[]; scholarships: Scholarship[];
  featured?: FeaturedEntry[]; facts?: Fact[]; programDetails?: ProgramDetail[]; campusPlaces?: CampusPlace[]; rates?: ReferenceRate[];
}
export const UNAVAILABLE = "Information unavailable";
