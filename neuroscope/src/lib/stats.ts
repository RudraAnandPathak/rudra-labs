import type { Corpus } from "./shared/search";
export interface IndexStats {
  works: number; byDiscipline: Record<string, number>; bySource: Record<string, number>; byType: Record<string, number>; byYear: Record<string, Record<string, number>>;
  topCited: number[]; topInstitutions: { id: string; name: string; cc: string; works: number }[]; crossCitations: number[][];
  completeness: Record<string, number>; citationCoverage: Record<string, number>; graph: { internalEdges: number; withInternalRefs: number; withInternalCitations: number; timeOrderViolations: number };
  strata: Record<string, number>;
}
export interface GlobalSummary { retrieved: string; years: number[]; workTypes: string; yearly: Record<string, Record<string, number>>; pairs: Record<string, Record<string, number>> }
export interface GlobalTopic { id: string; name: string; counts: number[] }
export interface GlobalDiscipline { topics: GlobalTopic[]; institutions: { id: string; name: string; works: number }[]; keywords: { id: string; name: string; early: number; late: number }[] }
export interface Catalog { retrieved: string; sources: { id: string; name: string; url: string; licence: string; use: string; retrieved?: string; records?: number; status: string; reason?: string }[] }
export interface ValidationReport { retrieved: string; index: { retrievedRaw: number; validated: number; kept: number }; issues: Record<string, number>; graph: { internalEdges: number; edgesViolatingTimeOrderOver1Year: number; share: number; explanation: string }; crossref: Record<string, number>; pubmed: { sample: number; found: number; title_match: number; mismatches?: { pmid: string; jaccard: number }[] }; notes: string[] }
export interface Concept { key: string; label: string; discipline: string; query: string; status: string; note: string; wiki: { title: string; extract: string; url: string; description?: string } | null; openalex: { id: string; name: string; description?: string; works: number; related: { name: string; score: number }[]; ancestors: string[]; byYear: Record<string, number> } | null }
export interface Milestone { doi: string; title: string; year: number | null; eventYear: number | null; authors: string[]; nAuthors: number; venue: string; why: string; discipline: string; verifiedBy: string }

export const loadStats = (c: Corpus) => c.json<IndexStats>("/data/stats.json");
export const loadGlobal = (c: Corpus) => c.json<GlobalSummary>("/data/global/summary.json");
export const loadGlobalDisc = (c: Corpus, slug: string) => c.json<GlobalDiscipline>(`/data/global/${slug}.json`);
export const loadCatalog = (c: Corpus) => c.json<Catalog>("/data/catalog.json");
export const loadValidation = (c: Corpus) => c.json<ValidationReport>("/data/validation-report.json");
export const loadConcepts = (c: Corpus) => c.json<{ retrieved: string; concepts: Concept[] }>("/data/concepts.json");
export const loadMilestones = (c: Corpus) => c.json<{ retrieved: string; milestones: Milestone[]; dropped: string[] }>("/data/milestones.json");
