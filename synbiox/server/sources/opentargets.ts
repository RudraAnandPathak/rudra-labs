// Open Targets Platform GraphQL API: disease–target associations, drug mechanisms and indications.
import { ApiError, upstreamJson } from "../core";

const OT = "https://api.platform.opentargets.org/api/v4/graphql";
export const OT_SOURCE = { name: "Open Targets Platform", url: "https://platform.opentargets.org" };

async function gql<T>(query: string, variables: Record<string, unknown>): Promise<T> {
  const res = await upstreamJson<{ data?: T; errors?: { message: string }[] }>(OT, {
    source: "Open Targets",
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ query, variables }),
    timeoutMs: 20000,
  });
  if (res?.errors?.length && !res.data) throw new ApiError(502, "upstream_error", `Open Targets error: ${res.errors[0].message.slice(0, 160)}`, "Open Targets");
  if (!res?.data) throw new ApiError(502, "upstream_error", "Open Targets returned no data.", "Open Targets");
  return res.data;
}

export interface OtHit {
  id: string;
  entity: "disease" | "target" | "drug";
  name: string;
  description?: string;
}

export async function otSearch(q: string, entities: ("disease" | "target" | "drug")[], size = 10): Promise<OtHit[]> {
  const data = await gql<{ search: { hits: OtHit[] } }>(
    `query S($q:String!, $e:[String!], $s:Int!){ search(queryString:$q, entityNames:$e, page:{index:0,size:$s}) { hits { id entity name description } } }`,
    { q, e: entities, s: size },
  );
  return data.search.hits.filter((h) => entities.includes(h.entity));
}

export const STAGE_LABEL: Record<string, string> = {
  APPROVAL: "Approved",
  PHASE_4: "Phase 4",
  PHASE_3: "Phase 3",
  PHASE_2_3: "Phase 2/3",
  PHASE_2: "Phase 2",
  PHASE_1_2: "Phase 1/2",
  PHASE_1: "Phase 1",
  EARLY_PHASE_1: "Early phase 1",
  PRECLINICAL: "Preclinical",
  UNKNOWN: "Unknown stage",
};
const STAGE_RANK = ["APPROVAL", "PHASE_4", "PHASE_3", "PHASE_2_3", "PHASE_2", "PHASE_1_2", "PHASE_1", "EARLY_PHASE_1", "PRECLINICAL", "UNKNOWN"];
export function stageRank(s?: string | null): number {
  const i = STAGE_RANK.indexOf(s ?? "UNKNOWN");
  return i === -1 ? STAGE_RANK.length : i;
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

export async function otDisease(id: string, targetSize = 25): Promise<OtDisease> {
  const data = await gql<{
    disease: null | {
      id: string;
      name: string;
      description?: string;
      synonyms?: { relation: string; terms: string[] }[];
      therapeuticAreas?: { id: string; name: string }[];
      parents?: { id: string; name: string }[];
      phenotypes?: { count: number; rows: { phenotypeHPO: { id: string; name: string } | null }[] };
      associatedTargets: { count: number; rows: { score: number; target: { id: string; approvedSymbol: string; approvedName: string }; datatypeScores: { id: string; score: number }[] }[] };
      drugAndClinicalCandidates?: { count: number; rows: { maxClinicalStage: string; drug: { id: string; name: string; drugType?: string } | null }[] };
    };
  }>(
    `query D($id:String!, $n:Int!){ disease(efoId:$id){ id name description synonyms{relation terms} therapeuticAreas{id name} parents{id name}
      phenotypes(page:{index:0,size:30}){ count rows{ phenotypeHPO{id name} } }
      associatedTargets(page:{index:0,size:$n}){ count rows{ score target{id approvedSymbol approvedName} datatypeScores{id score} } }
      drugAndClinicalCandidates{ count rows{ maxClinicalStage drug{id name drugType} } } } }`,
    { id, n: targetSize },
  );
  const d = data.disease;
  if (!d) throw new ApiError(404, "not_found", `Open Targets has no disease with id ${id}.`, "Open Targets");
  const syn = new Set<string>();
  (d.synonyms ?? []).filter((s) => s.relation === "hasExactSynonym").forEach((s) => s.terms.forEach((t) => syn.add(t)));
  const drugsSeen = new Map<string, OtDisease["drugs"][number]>();
  for (const r of d.drugAndClinicalCandidates?.rows ?? []) {
    if (!r.drug) continue;
    const prev = drugsSeen.get(r.drug.id);
    if (!prev || stageRank(r.maxClinicalStage) < stageRank(prev.stage)) {
      drugsSeen.set(r.drug.id, {
        chemblId: r.drug.id,
        name: r.drug.name,
        drugType: r.drug.drugType,
        stage: r.maxClinicalStage,
        stageLabel: STAGE_LABEL[r.maxClinicalStage] ?? r.maxClinicalStage,
      });
    }
  }
  return {
    id: d.id,
    name: d.name,
    description: d.description,
    synonyms: [...syn].slice(0, 12),
    therapeuticAreas: d.therapeuticAreas ?? [],
    parents: d.parents ?? [],
    phenotypes: (d.phenotypes?.rows ?? []).map((r) => r.phenotypeHPO).filter((p): p is { id: string; name: string } => !!p),
    phenotypeCount: d.phenotypes?.count ?? 0,
    targets: d.associatedTargets.rows.map((r) => ({
      ensemblId: r.target.id,
      symbol: r.target.approvedSymbol,
      name: r.target.approvedName,
      score: r.score,
      evidence: r.datatypeScores.map((x) => ({ type: x.id, score: x.score })),
    })),
    targetCount: d.associatedTargets.count,
    drugs: [...drugsSeen.values()].sort((a, b) => stageRank(a.stage) - stageRank(b.stage)),
    drugCount: drugsSeen.size,
  };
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

export async function otTarget(ensemblId: string, diseaseSize = 20): Promise<OtTarget> {
  const data = await gql<{
    target: null | {
      id: string;
      approvedSymbol: string;
      approvedName: string;
      biotype?: string;
      functionDescriptions?: string[];
      proteinIds?: { id: string; source: string }[];
      genomicLocation?: { chromosome: string; start: number; end: number; strand: number };
      pathways?: { pathway: string; pathwayId: string; topLevelTerm?: string }[];
      geneOntology?: { aspect: string; term: { id: string; label: string } }[];
      associatedDiseases: { count: number; rows: { score: number; disease: { id: string; name: string } }[] };
      drugAndClinicalCandidates?: { count: number; rows: { maxClinicalStage: string; drug: { id: string; name: string } | null }[] };
    };
  }>(
    `query T($id:String!, $n:Int!){ target(ensemblId:$id){ id approvedSymbol approvedName biotype functionDescriptions proteinIds{id source}
      genomicLocation{chromosome start end strand} pathways{pathway pathwayId topLevelTerm} geneOntology{aspect term{id label}}
      associatedDiseases(page:{index:0,size:$n}){ count rows{ score disease{id name} } }
      drugAndClinicalCandidates{ count rows{ maxClinicalStage drug{id name} } } } }`,
    { id: ensemblId, n: diseaseSize },
  );
  const t = data.target;
  if (!t) throw new ApiError(404, "not_found", `Open Targets has no target with id ${ensemblId}.`, "Open Targets");
  const bp = new Map<string, string>();
  for (const g of t.geneOntology ?? []) if (g.aspect === "P" && g.term?.label) bp.set(g.term.id, g.term.label);
  const drugs = new Map<string, OtTarget["drugs"][number]>();
  for (const r of t.drugAndClinicalCandidates?.rows ?? []) {
    if (!r.drug) continue;
    const prev = drugs.get(r.drug.id);
    if (!prev || stageRank(r.maxClinicalStage) < stageRank(prev.stage)) {
      drugs.set(r.drug.id, { chemblId: r.drug.id, name: r.drug.name, stage: r.maxClinicalStage, stageLabel: STAGE_LABEL[r.maxClinicalStage] ?? r.maxClinicalStage });
    }
  }
  return {
    ensemblId: t.id,
    symbol: t.approvedSymbol,
    name: t.approvedName,
    biotype: t.biotype,
    functionDescriptions: (t.functionDescriptions ?? []).map((f) => f.replace(/\s*\(PubMed:[^)]+\)/g, "")),
    uniprotIds: (t.proteinIds ?? []).filter((p) => p.source === "uniprot_swissprot").map((p) => p.id),
    location: t.genomicLocation,
    pathways: (t.pathways ?? []).map((p) => ({ id: p.pathwayId, name: p.pathway, topLevel: p.topLevelTerm })),
    biologicalProcesses: [...bp.entries()].map(([id, name]) => ({ id, name })),
    diseases: t.associatedDiseases.rows.map((r) => ({ id: r.disease.id, name: r.disease.name, score: r.score })),
    diseaseCount: t.associatedDiseases.count,
    drugs: [...drugs.values()].sort((a, b) => stageRank(a.stage) - stageRank(b.stage)),
  };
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

export async function otDrug(chemblId: string): Promise<OtDrug> {
  const data = await gql<{
    drug: null | {
      id: string;
      name: string;
      drugType?: string;
      description?: string;
      maximumClinicalStage?: string;
      tradeNames?: { label: string }[];
      synonyms?: { label: string }[];
      mechanismsOfAction?: { rows: { mechanismOfAction: string; actionType?: string; targets: { id: string; approvedSymbol: string }[]; references?: { source: string; urls?: string[] }[] }[] };
      indications?: { count: number; rows: { maxClinicalStage: string; disease: { id: string; name: string } | null }[] };
      drugWarnings?: { warningType?: string; toxicityClass?: string; country?: string; description?: string; year?: number }[];
    };
  }>(
    `query G($id:String!){ drug(chemblId:$id){ id name drugType description maximumClinicalStage tradeNames{label} synonyms{label}
      mechanismsOfAction{ rows{ mechanismOfAction actionType targets{id approvedSymbol} references{source urls} } }
      indications{ count rows{ maxClinicalStage disease{id name} } }
      drugWarnings{ warningType toxicityClass country description year } } }`,
    { id: chemblId },
  );
  const d = data.drug;
  if (!d) throw new ApiError(404, "not_found", `Open Targets has no drug with id ${chemblId}.`, "Open Targets");
  const ind = (d.indications?.rows ?? [])
    .filter((r) => r.disease)
    .map((r) => ({ id: r.disease!.id, name: r.disease!.name, stage: r.maxClinicalStage, stageLabel: STAGE_LABEL[r.maxClinicalStage] ?? r.maxClinicalStage }))
    .sort((a, b) => stageRank(a.stage) - stageRank(b.stage));
  return {
    chemblId: d.id,
    name: d.name,
    drugType: d.drugType,
    description: d.description,
    stage: d.maximumClinicalStage,
    stageLabel: d.maximumClinicalStage ? STAGE_LABEL[d.maximumClinicalStage] ?? d.maximumClinicalStage : undefined,
    tradeNames: [...new Set((d.tradeNames ?? []).map((t) => t.label))].slice(0, 15),
    synonyms: [...new Set((d.synonyms ?? []).map((t) => t.label))].slice(0, 15),
    mechanisms: (d.mechanismsOfAction?.rows ?? []).map((m) => ({
      mechanism: m.mechanismOfAction,
      actionType: m.actionType,
      targets: m.targets.map((t) => ({ ensemblId: t.id, symbol: t.approvedSymbol })),
      references: (m.references ?? []).map((r) => ({ source: r.source, urls: (r.urls ?? []).slice(0, 3) })),
    })),
    indications: ind,
    indicationCount: d.indications?.count ?? ind.length,
    warnings: (d.drugWarnings ?? []).map((w) => ({ type: w.warningType, toxicityClass: w.toxicityClass, country: w.country, description: w.description, year: w.year })),
  };
}
