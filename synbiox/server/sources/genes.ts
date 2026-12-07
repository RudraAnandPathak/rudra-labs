// Genes & proteins: NCBI Gene (E-utilities), UniProtKB REST, Ensembl REST, AlphaFold DB.
import { ApiError, asArray, upstreamJson, type Env } from "../core";
import { ncbiParams } from "./publications";

const EUTILS = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils";
const UNIPROT = "https://rest.uniprot.org/uniprotkb";

export const ORGANISMS: Record<string, { label: string; taxid: number; ensembl: string }> = {
  human: { label: "Homo sapiens (human)", taxid: 9606, ensembl: "homo_sapiens" },
  mouse: { label: "Mus musculus (mouse)", taxid: 10090, ensembl: "mus_musculus" },
  rat: { label: "Rattus norvegicus (rat)", taxid: 10116, ensembl: "rattus_norvegicus" },
  zebrafish: { label: "Danio rerio (zebrafish)", taxid: 7955, ensembl: "danio_rerio" },
  fly: { label: "Drosophila melanogaster (fruit fly)", taxid: 7227, ensembl: "drosophila_melanogaster" },
  yeast: { label: "Saccharomyces cerevisiae (yeast)", taxid: 559292, ensembl: "saccharomyces_cerevisiae" },
};

interface NcbiGeneSummary {
  uid: string;
  name: string;
  description: string;
  chromosome?: string;
  maplocation?: string;
  otheraliases?: string;
  summary?: string;
  mim?: string[];
  organism?: { scientificname: string; commonname?: string; taxid: number };
  genomicinfo?: { chraccver: string; chrstart: number; chrstop: number; exoncount?: number }[];
  status?: string;
  error?: string;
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

function normGene(g: NcbiGeneSummary): GeneSummary {
  const gi = g.genomicinfo?.[0];
  return {
    ncbiId: g.uid,
    symbol: g.name,
    name: g.description,
    organism: g.organism ? `${g.organism.scientificname}${g.organism.commonname ? ` (${g.organism.commonname})` : ""}` : "",
    taxid: g.organism?.taxid,
    chromosome: g.chromosome || undefined,
    mapLocation: g.maplocation || undefined,
    aliases: (g.otheraliases ?? "").split(",").map((s) => s.trim()).filter(Boolean),
    summary: g.summary || undefined,
    omim: g.mim ?? [],
    genomic: gi ? { accession: gi.chraccver, start: Math.min(gi.chrstart, gi.chrstop) + 1, end: Math.max(gi.chrstart, gi.chrstop) + 1, exons: gi.exoncount } : undefined,
    url: `https://www.ncbi.nlm.nih.gov/gene/${g.uid}`,
  };
}

async function geneSummaries(env: Env, ids: string[]): Promise<GeneSummary[]> {
  if (!ids.length) return [];
  const data = await upstreamJson<{ result?: Record<string, NcbiGeneSummary | string[]> }>(
    `${EUTILS}/esummary.fcgi?db=gene&retmode=json&id=${ids.join(",")}&${ncbiParams(env)}`,
    { source: "NCBI Gene" },
  );
  const res = data?.result ?? {};
  return ids
    .map((id) => res[id] as NcbiGeneSummary | undefined)
    .filter((g): g is NcbiGeneSummary => !!g && !g.error && !g.status)
    .map(normGene);
}

export async function searchGenes(env: Env, q: string, organism: string) {
  const org = ORGANISMS[organism] ?? ORGANISMS.human;
  const safe = q.replace(/[[\]"()]/g, " ").trim();
  // Prefer exact symbol match, then broader text match.
  const term = `(${safe}[sym] OR ${safe}[gene name] OR ${safe}[All Fields]) AND txid${org.taxid}[orgn] AND alive[prop]`;
  const es = await upstreamJson<{ esearchresult?: { idlist?: string[]; count?: string } }>(
    `${EUTILS}/esearch.fcgi?db=gene&retmode=json&retmax=15&sort=relevance&term=${encodeURIComponent(term)}&${ncbiParams(env)}`,
    { source: "NCBI Gene" },
  );
  const ids = es?.esearchresult?.idlist ?? [];
  const genes = await geneSummaries(env, ids);
  const upper = safe.toUpperCase();
  genes.sort((a, b) => Number(b.symbol.toUpperCase() === upper) - Number(a.symbol.toUpperCase() === upper));
  return { total: Number(es?.esearchresult?.count ?? 0), results: genes, organism: org.label };
}

export async function getGene(env: Env, ncbiId: string): Promise<GeneSummary> {
  const [g] = await geneSummaries(env, [ncbiId]);
  if (!g) throw new ApiError(404, "not_found", `NCBI Gene has no live record ${ncbiId}.`, "NCBI Gene");
  return g;
}

export interface EnsemblGene {
  id: string;
  displayName?: string;
  biotype?: string;
  description?: string;
  assembly?: string;
  seqRegion?: string;
  start?: number;
  end?: number;
  strand?: number;
  url: string;
}

export async function ensemblLookup(symbol: string, species: string): Promise<EnsemblGene | null> {
  const data = await upstreamJson<{
    id: string;
    display_name?: string;
    biotype?: string;
    description?: string;
    assembly_name?: string;
    seq_region_name?: string;
    start?: number;
    end?: number;
    strand?: number;
  }>(`https://rest.ensembl.org/lookup/symbol/${species}/${encodeURIComponent(symbol)}?content-type=application/json`, {
    source: "Ensembl",
    allow404: true,
    timeoutMs: 12000,
  }).catch((e) => {
    // Ensembl answers 400 for unknown symbols; treat as "no record" rather than an outage.
    if (e instanceof ApiError && /HTTP 400/.test(e.message)) return null;
    throw e;
  });
  if (!data?.id) return null;
  return {
    id: data.id,
    displayName: data.display_name,
    biotype: data.biotype,
    description: data.description?.replace(/\s*\[Source:.*\]$/, ""),
    assembly: data.assembly_name,
    seqRegion: data.seq_region_name,
    start: data.start,
    end: data.end,
    strand: data.strand,
    url: `https://www.ensembl.org/id/${data.id}`,
  };
}

// ---------------- UniProt ----------------

interface UniProtEntry {
  primaryAccession: string;
  entryType?: string;
  uniProtkbId?: string;
  organism?: { scientificName?: string; commonName?: string; taxonId?: number };
  proteinDescription?: {
    recommendedName?: { fullName?: { value: string } };
    submissionNames?: { fullName?: { value: string } }[];
    alternativeNames?: { fullName?: { value: string } }[];
  };
  genes?: { geneName?: { value: string }; synonyms?: { value: string }[] }[];
  comments?: {
    commentType: string;
    texts?: { value: string }[];
    note?: { texts?: { value: string }[] };
    disease?: { diseaseId?: string; acronym?: string; description?: string; diseaseCrossReference?: { database: string; id: string } };
    subcellularLocations?: { location?: { value: string } }[];
  }[];
  uniProtKBCrossReferences?: { database: string; id: string; properties?: { key: string; value: string }[] }[];
  sequence?: { length?: number; molWeight?: number };
  references?: { citation?: { citationCrossReferences?: { database: string; id: string }[]; title?: string } }[];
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

const PROTEIN_FIELDS = [
  "accession",
  "id",
  "reviewed",
  "protein_name",
  "gene_names",
  "organism_name",
  "organism_id",
  "length",
  "mass",
  "cc_function",
  "cc_subcellular_location",
  "cc_disease",
  "go_p",
  "xref_pdb",
  "xref_reactome",
  "xref_alphafolddb",
  "lit_pubmed_id",
].join(",");

export function normProtein(e: UniProtEntry): ProteinRecord {
  const comments = e.comments ?? [];
  const xrefs = e.uniProtKBCrossReferences ?? [];
  const prop = (x: { properties?: { key: string; value: string }[] }, k: string) => x.properties?.find((p) => p.key === k)?.value;
  const pubmed = new Set<string>();
  for (const r of e.references ?? []) for (const c of r.citation?.citationCrossReferences ?? []) if (c.database === "PubMed") pubmed.add(c.id);
  return {
    accession: e.primaryAccession,
    reviewed: (e.entryType ?? "").includes("reviewed (Swiss-Prot)"),
    name: e.proteinDescription?.recommendedName?.fullName?.value ?? e.proteinDescription?.submissionNames?.[0]?.fullName?.value ?? e.primaryAccession,
    altNames: (e.proteinDescription?.alternativeNames ?? []).map((a) => a.fullName?.value ?? "").filter(Boolean).slice(0, 8),
    genes: (e.genes ?? []).map((g) => g.geneName?.value ?? "").filter(Boolean),
    organism: e.organism ? `${e.organism.scientificName ?? ""}${e.organism.commonName ? ` (${e.organism.commonName})` : ""}` : "",
    taxid: e.organism?.taxonId,
    length: e.sequence?.length,
    massDa: e.sequence?.molWeight,
    functions: comments.filter((c) => c.commentType === "FUNCTION").flatMap((c) => (c.texts ?? []).map((t) => t.value.replace(/\s*\((?:PubMed|PMID):[^)]*\)/g, ""))),
    subcellularLocations: [
      ...new Set(comments.filter((c) => c.commentType === "SUBCELLULAR LOCATION").flatMap((c) => (c.subcellularLocations ?? []).map((s) => s.location?.value ?? ""))),
    ].filter(Boolean),
    diseases: comments
      .filter((c) => c.commentType === "DISEASE" && c.disease)
      .map((c) => ({
        name: c.disease!.diseaseId ?? "",
        acronym: c.disease!.acronym,
        description: c.disease!.description,
        mim: c.disease!.diseaseCrossReference?.database === "MIM" ? c.disease!.diseaseCrossReference.id : undefined,
      })),
    biologicalProcesses: xrefs
      .filter((x) => x.database === "GO" && (prop(x, "GoTerm") ?? "").startsWith("P:"))
      .map((x) => ({ id: x.id, name: (prop(x, "GoTerm") ?? "").slice(2), evidence: prop(x, "GoEvidenceType") })),
    pdb: xrefs
      .filter((x) => x.database === "PDB")
      .map((x) => ({ id: x.id, method: prop(x, "Method"), resolution: prop(x, "Resolution"), chains: prop(x, "Chains") })),
    alphafold: xrefs.find((x) => x.database === "AlphaFoldDB")?.id,
    reactome: xrefs.filter((x) => x.database === "Reactome").map((x) => ({ id: x.id, name: prop(x, "PathwayName") ?? x.id })),
    pubmedIds: [...pubmed].slice(0, 40),
    url: `https://www.uniprot.org/uniprotkb/${e.primaryAccession}/entry`,
  };
}

export async function getProtein(accession: string): Promise<ProteinRecord> {
  const e = await upstreamJson<UniProtEntry>(`${UNIPROT}/${encodeURIComponent(accession)}?format=json&fields=${PROTEIN_FIELDS}`, {
    source: "UniProt",
    allow404: true,
  });
  if (!e?.primaryAccession) throw new ApiError(404, "not_found", `UniProt has no entry ${accession}.`, "UniProt");
  return normProtein(e);
}

export async function searchProteins(q: string, organism: string, reviewedOnly: boolean, size = 15) {
  const org = ORGANISMS[organism];
  const safe = q.replace(/[()"\\:]/g, " ").trim();
  const parts = [`(${safe})`];
  if (org) parts.push(`(organism_id:${org.taxid})`);
  if (reviewedOnly) parts.push("(reviewed:true)");
  const url = `${UNIPROT}/search?query=${encodeURIComponent(parts.join(" AND "))}&fields=accession,reviewed,protein_name,gene_names,organism_name,length&format=json&size=${size}`;
  const data = await upstreamJson<{ results?: UniProtEntry[] }>(url, { source: "UniProt" });
  return asArray(data?.results).map((e) => {
    const p = normProtein(e);
    return { accession: p.accession, reviewed: p.reviewed, name: p.name, genes: p.genes, organism: p.organism, length: p.length, url: p.url };
  });
}

export async function proteinsForGene(symbol: string, taxid: number) {
  const q = `(gene_exact:${symbol.replace(/[^A-Za-z0-9._-]/g, "")}) AND (organism_id:${taxid})`;
  const url = `${UNIPROT}/search?query=${encodeURIComponent(q)}&fields=accession,reviewed,protein_name,gene_names,organism_name,length&format=json&size=10`;
  const data = await upstreamJson<{ results?: UniProtEntry[] }>(url, { source: "UniProt" });
  return asArray(data?.results)
    .map(normProtein)
    .sort((a, b) => Number(b.reviewed) - Number(a.reviewed))
    .map((p) => ({ accession: p.accession, reviewed: p.reviewed, name: p.name, genes: p.genes, length: p.length, url: p.url }));
}

/** Counts of reviewed UniProtKB entries (used for live landing statistics). */
export async function uniprotReviewedCount(): Promise<number | null> {
  const res = await fetch(`${UNIPROT}/search?query=reviewed:true&size=1&fields=accession&format=json`, {
    headers: { "user-agent": "SynBioX/1.0" },
  });
  if (!res.ok) return null;
  const total = res.headers.get("x-total-results");
  return total ? Number(total) : null;
}
