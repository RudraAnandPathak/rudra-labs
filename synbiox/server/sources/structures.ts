// Structural data: RCSB PDB, AlphaFold DB, PubChem 3D conformers, Reactome pathways.
import { ApiError, asArray, upstream, upstreamJson } from "../core";

export async function pdbFile(id: string): Promise<{ text: string; format: "pdb" | "cif"; source: { name: string; url: string } }> {
  const up = id.toUpperCase();
  const pdb = await upstream(`https://files.rcsb.org/download/${up}.pdb`, { source: "RCSB PDB", allow404: true, timeoutMs: 20000 });
  const source = { name: `RCSB Protein Data Bank — entry ${up}`, url: `https://www.rcsb.org/structure/${up}` };
  if (pdb) return { text: await pdb.text(), format: "pdb", source };
  // Very large entries are only distributed as mmCIF.
  const cif = await upstream(`https://files.rcsb.org/download/${up}.cif`, { source: "RCSB PDB", allow404: true, timeoutMs: 25000 });
  if (!cif) throw new ApiError(404, "not_found", `RCSB PDB has no entry ${up}.`, "RCSB PDB");
  return { text: await cif.text(), format: "cif", source };
}

export async function pdbSummary(id: string) {
  const data = await upstreamJson<{
    struct?: { title?: string };
    exptl?: { method?: string }[];
    rcsb_entry_info?: { resolution_combined?: number[]; deposited_atom_count?: number; polymer_entity_count_protein?: number };
    rcsb_accession_info?: { initial_release_date?: string };
    citation?: { title?: string; pdbx_database_id_PubMed?: number; year?: number }[];
  }>(`https://data.rcsb.org/rest/v1/core/entry/${id.toUpperCase()}`, { source: "RCSB PDB", allow404: true });
  if (!data) return null;
  return {
    title: data.struct?.title,
    method: data.exptl?.[0]?.method,
    resolution: data.rcsb_entry_info?.resolution_combined?.[0],
    atoms: data.rcsb_entry_info?.deposited_atom_count,
    released: data.rcsb_accession_info?.initial_release_date?.slice(0, 10),
    citation: data.citation?.[0] ? { title: data.citation[0].title, pmid: data.citation[0].pdbx_database_id_PubMed, year: data.citation[0].year } : undefined,
  };
}

export async function alphafoldModel(accession: string) {
  const data = await upstreamJson<{ pdbUrl?: string; cifUrl?: string; modelCreatedDate?: string; latestVersion?: number; uniprotDescription?: string; globalMetricValue?: number }[]>(
    `https://alphafold.ebi.ac.uk/api/prediction/${encodeURIComponent(accession)}`,
    { source: "AlphaFold DB", allow404: true },
  );
  const m = asArray(data)[0];
  if (!m?.pdbUrl) throw new ApiError(404, "not_found", `AlphaFold DB has no model for ${accession}.`, "AlphaFold DB");
  const file = await upstream(m.pdbUrl, { source: "AlphaFold DB", timeoutMs: 20000 });
  return {
    text: await file!.text(),
    format: "pdb" as const,
    meta: { created: m.modelCreatedDate, version: m.latestVersion, description: m.uniprotDescription, meanPlddt: m.globalMetricValue },
    source: { name: `AlphaFold Protein Structure Database — ${accession} (predicted model, not experimentally determined)`, url: `https://alphafold.ebi.ac.uk/entry/${accession}` },
  };
}

export async function pubchemMolecule(name: string) {
  const base = "https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name";
  const props = await upstreamJson<{ PropertyTable?: { Properties?: { CID: number; MolecularFormula?: string; MolecularWeight?: string; IUPACName?: string; CanonicalSMILES?: string; ConnectivitySMILES?: string }[] } }>(
    `${base}/${encodeURIComponent(name)}/property/MolecularFormula,MolecularWeight,IUPACName,ConnectivitySMILES/JSON`,
    { source: "PubChem", allow404: true, timeoutMs: 15000 },
  );
  const p = props?.PropertyTable?.Properties?.[0];
  if (!p) throw new ApiError(404, "not_found", `PubChem has no compound named "${name}".`, "PubChem");
  let sdf: string | null = null;
  let conformer: "3d" | "2d" = "3d";
  const r3 = await upstream(`https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/${p.CID}/SDF?record_type=3d`, { source: "PubChem", allow404: true, timeoutMs: 15000 });
  if (r3) sdf = await r3.text();
  else {
    const r2 = await upstream(`https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/${p.CID}/SDF?record_type=2d`, { source: "PubChem", allow404: true, timeoutMs: 15000 });
    sdf = r2 ? await r2.text() : null;
    conformer = "2d";
  }
  if (!sdf) throw new ApiError(404, "not_found", `PubChem has no structure file for CID ${p.CID}.`, "PubChem");
  return {
    cid: p.CID,
    formula: p.MolecularFormula,
    weight: p.MolecularWeight,
    iupac: p.IUPACName,
    smiles: p.ConnectivitySMILES ?? p.CanonicalSMILES,
    conformer,
    sdf,
    source: { name: `PubChem Compound CID ${p.CID} (${conformer === "3d" ? "computed 3D conformer" : "2D depiction — no 3D conformer available"})`, url: `https://pubchem.ncbi.nlm.nih.gov/compound/${p.CID}` },
  };
}

export async function reactomePathways(query: string) {
  // Reactome search restricted to human pathways.
  const data = await upstreamJson<{ results?: { typeName: string; entries: { stId: string; name: string; species?: string[]; summation?: string }[] }[] }>(
    `https://reactome.org/ContentService/search/query?query=${encodeURIComponent(query)}&species=Homo%20sapiens&types=Pathway&cluster=true&rows=12`,
    { source: "Reactome", allow404: true },
  );
  const entries = asArray(data?.results).flatMap((r) => r.entries ?? []);
  return entries.slice(0, 12).map((e) => ({
    id: e.stId,
    name: e.name.replace(/<[^>]+>/g, ""),
    summary: e.summation?.replace(/<[^>]+>/g, "").slice(0, 500),
    url: `https://reactome.org/content/detail/${e.stId}`,
    diagramUrl: `https://reactome.org/ContentService/exporter/diagram/${e.stId}.png?quality=7&diagramProfile=Modern`,
  }));
}
