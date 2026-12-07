// Client-side shapes of SynBioX API responses (mirror server/ normalisers).
export interface SourceRef { name: string; url: string }

export interface Publication {
  id: string;
  source: string;
  sourceLabel: string;
  pmid?: string;
  pmcid?: string;
  doi?: string;
  title: string;
  authors: string[];
  authorString: string;
  journal?: string;
  pubDate?: string;
  pubYear?: string;
  abstract?: string;
  pubTypes: string[];
  keywords: string[];
  meshTerms: string[];
  citedByCount?: number;
  isOpenAccess?: boolean;
  url: string;
  fullTextUrls: { label: string; url: string }[];
  provider: "Europe PMC" | "PubMed";
}

export interface PubSearchResponse {
  query: string;
  total: number;
  nextCursor?: string | null;
  page?: number;
  hasMore?: boolean;
  results: Publication[];
  source: SourceRef;
  retrievedAt: string;
}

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

export interface OtDisease {
  id: string;
  name: string;
  description?: string;
  synonyms: string[];
  therapeuticAreas: { id: string; name: string }[];
  phenotypes: { id: string; name: string }[];
  phenotypeCount: number;
  targets: { ensemblId: string; symbol: string; name: string; score: number; evidence: { type: string; score: number }[] }[];
  targetCount: number;
  drugs: { chemblId: string; name: string; drugType?: string; stage: string; stageLabel: string }[];
  drugCount: number;
  parents: { id: string; name: string }[];
}

export interface MedlinePlusTopic {
  title: string;
  url: string;
  organization?: string;
  sections: { heading: string; kind: string; text: string }[];
}

export interface GeneSummary {
  ncbiId: string;
  symbol: string;
  name: string;
  organism: string;
  taxid?: number;
  chromosome?: string;
  mapLocation?: string;
  aliases: string[];
  summary?: string;
  omim: string[];
  genomic?: { accession: string; start: number; end: number; exons?: number };
  url: string;
}

export interface ProteinRecord {
  accession: string;
  reviewed: boolean;
  name: string;
  altNames: string[];
  genes: string[];
  organism: string;
  taxid?: number;
  length?: number;
  massDa?: number;
  functions: string[];
  subcellularLocations: string[];
  diseases: { name: string; acronym?: string; description?: string; mim?: string }[];
  biologicalProcesses: { id: string; name: string; evidence?: string }[];
  pdb: { id: string; method?: string; resolution?: string; chains?: string }[];
  alphafold?: string;
  reactome: { id: string; name: string }[];
  pubmedIds: string[];
  url: string;
}

export interface OtTarget {
  ensemblId: string;
  symbol: string;
  name: string;
  biotype?: string;
  functionDescriptions: string[];
  uniprotIds: string[];
  location?: { chromosome: string; start: number; end: number; strand: number };
  pathways: { id: string; name: string; topLevel?: string }[];
  biologicalProcesses: { id: string; name: string }[];
  diseases: { id: string; name: string; score: number }[];
  diseaseCount: number;
  drugs: { chemblId: string; name: string; stage: string; stageLabel: string }[];
}

export interface OtDrug {
  chemblId: string;
  name: string;
  drugType?: string;
  description?: string;
  stage?: string;
  stageLabel?: string;
  tradeNames: string[];
  synonyms: string[];
  mechanisms: { mechanism: string; actionType?: string; targets: { ensemblId: string; symbol: string }[]; references: { source: string; urls: string[] }[] }[];
  indications: { id: string; name: string; stage: string; stageLabel: string }[];
  indicationCount: number;
  warnings: { type?: string; toxicityClass?: string; country?: string; description?: string; year?: number }[];
}

export interface DrugLabel {
  id: string;
  setId?: string;
  effectiveDate?: string;
  brandNames: string[];
  genericNames: string[];
  manufacturers: string[];
  routes: string[];
  productTypes: string[];
  substances: string[];
  applicationNumbers: string[];
  pharmClasses: string[];
  mechanismClasses: string[];
  activeIngredientText?: string;
  sections: { key: string; title: string; text: string }[];
  url: string;
}

export type NodeType = "disease" | "gene" | "protein" | "drug" | "trial" | "publication" | "process" | "pathway";
export interface GNode { id: string; type: NodeType; label: string; sublabel?: string; ref: string; url?: string; expandable: boolean }
export interface GEdge { id: string; source: string; target: string; type: string; label: string; evidence: string; score?: number; provenance: SourceRef }
export interface Expansion { center: GNode; nodes: GNode[]; edges: GEdge[]; notes: string[]; retrievedAt: string }

export interface IndicatorDef { code: string; label: string; unit: string; category: string; definition: string; higherIsBetter: boolean }
