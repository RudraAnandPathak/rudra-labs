// Biomedical knowledge graph expansion. Every edge returned here comes from a retrieved source record
// and carries its evidence text and provenance link. Nothing is inferred.
import { ApiError, type Ctx, cached } from "./core";
import { otDisease, otDrug, otSearch, otTarget, OT_SOURCE } from "./sources/opentargets";
import { getProtein } from "./sources/genes";
import { searchTrials, getTrial } from "./sources/trials";
import { relatedPublications } from "./sources/publications";

export type NodeType = "disease" | "gene" | "protein" | "drug" | "trial" | "publication" | "process" | "pathway";

export interface GNode {
  id: string;
  type: NodeType;
  label: string;
  sublabel?: string;
  ref: string; // id understood by the matching detail API
  url?: string;
  expandable: boolean;
}

export interface GEdge {
  id: string;
  source: string;
  target: string;
  type: "associated_with" | "encodes" | "targets" | "indicated_for" | "studies" | "tests" | "involved_in" | "participates_in" | "mentions" | "annotated_with";
  label: string;
  evidence: string;
  score?: number;
  provenance: { name: string; url: string };
}

export interface Expansion {
  center: GNode;
  nodes: GNode[];
  edges: GEdge[];
  notes: string[];
}

const nid = (type: NodeType, ref: string) => `${type}:${ref}`;
const eid = (a: string, t: string, b: string) => `${a}|${t}|${b}`;

const LIMITS = { genes: 12, drugs: 8, trials: 5, pubs: 5, processes: 10, pathways: 6, diseases: 10 };

const EVIDENCE_LABEL: Record<string, string> = {
  genetic_association: "genetic association",
  somatic_mutation: "somatic mutation",
  known_drug: "known drug",
  clinical: "clinical",
  affected_pathway: "affected pathway",
  rna_expression: "RNA expression",
  literature: "text mining",
  animal_model: "animal model",
};

async function resolveDiseaseByName(name: string): Promise<string | null> {
  const hits = await otSearch(name, ["disease"], 1);
  return hits[0]?.id ?? null;
}

export async function graphSearch(q: string) {
  const out: GNode[] = [];
  const t = q.trim();
  if (/^NCT\d{8}$/i.test(t)) {
    const tr = await getTrial(t);
    out.push({ id: nid("trial", tr.nctId), type: "trial", label: tr.nctId, sublabel: tr.title, ref: tr.nctId, url: tr.url, expandable: true });
    return out;
  }
  if (/^[OPQ][0-9][A-Z0-9]{3}[0-9]$|^[A-NR-Z][0-9]([A-Z][A-Z0-9]{2}[0-9]){1,2}$/i.test(t)) {
    try {
      const p = await getProtein(t.toUpperCase());
      out.push({ id: nid("protein", p.accession), type: "protein", label: p.genes[0] ? `${p.genes[0]} protein` : p.accession, sublabel: p.name, ref: p.accession, url: p.url, expandable: true });
    } catch {
      /* not a protein accession; continue */
    }
  }
  const hits = await otSearch(t, ["disease", "target", "drug"], 12);
  for (const h of hits) {
    if (h.entity === "disease") out.push({ id: nid("disease", h.id), type: "disease", label: h.name, sublabel: h.id, ref: h.id, url: `https://platform.opentargets.org/disease/${h.id}`, expandable: true });
    if (h.entity === "target") out.push({ id: nid("gene", h.id), type: "gene", label: h.name, sublabel: h.description ?? h.id, ref: h.id, url: `https://platform.opentargets.org/target/${h.id}`, expandable: true });
    if (h.entity === "drug") out.push({ id: nid("drug", h.id), type: "drug", label: h.name, sublabel: h.id, ref: h.id, url: `https://platform.opentargets.org/drug/${h.id}`, expandable: true });
  }
  return out;
}

async function pubEdges(center: GNode, term: string, nodes: GNode[], edges: GEdge[]) {
  const pubs = await relatedPublications(term, LIMITS.pubs);
  for (const p of pubs.results) {
    const n: GNode = { id: nid("publication", p.id), type: "publication", label: p.title.length > 70 ? `${p.title.slice(0, 67)}…` : p.title, sublabel: [p.journal, p.pubYear].filter(Boolean).join(" · "), ref: p.id, url: p.url, expandable: false };
    nodes.push(n);
    edges.push({
      id: eid(n.id, "mentions", center.id),
      source: n.id,
      target: center.id,
      type: "mentions",
      label: "mentions",
      evidence: `"${term}" appears in the title or keywords of this publication (Europe PMC search, most recent first). This is a literature co-occurrence, not a curated biological relationship.`,
      provenance: { name: "Europe PMC", url: p.url },
    });
  }
}

export async function expand(ctx: Ctx, type: NodeType, ref: string): Promise<Expansion> {
  const nodes: GNode[] = [];
  const edges: GEdge[] = [];
  const notes: string[] = [];

  if (type === "disease") {
    let id = ref;
    if (ref.startsWith("name:")) {
      const resolved = await resolveDiseaseByName(ref.slice(5));
      if (!resolved) throw new ApiError(404, "not_found", `Could not match "${ref.slice(5)}" to an Open Targets disease.`);
      notes.push(`"${ref.slice(5)}" was matched to Open Targets disease ${resolved} by name search.`);
      id = resolved;
    }
    const d = (await cached(ctx, `ot:disease:${id}:25`, 86400, () => otDisease(id, 25), "Open Targets")).data;
    const center: GNode = { id: nid("disease", d.id), type: "disease", label: d.name, sublabel: d.id, ref: d.id, url: `https://platform.opentargets.org/disease/${d.id}`, expandable: true };
    for (const t of d.targets.slice(0, LIMITS.genes)) {
      const n: GNode = { id: nid("gene", t.ensemblId), type: "gene", label: t.symbol, sublabel: t.name, ref: t.ensemblId, url: `https://platform.opentargets.org/target/${t.ensemblId}`, expandable: true };
      nodes.push(n);
      const ev = t.evidence.sort((a, b) => b.score - a.score).map((e) => `${EVIDENCE_LABEL[e.type] ?? e.type} ${e.score.toFixed(2)}`).join(", ");
      edges.push({
        id: eid(center.id, "associated_with", n.id),
        source: center.id,
        target: n.id,
        type: "associated_with",
        label: "associated gene",
        score: t.score,
        evidence: `Open Targets overall association score ${t.score.toFixed(3)} (0–1). Evidence types: ${ev}. An association score summarises evidence strength; it is not proof of causation.`,
        provenance: { name: OT_SOURCE.name, url: `https://platform.opentargets.org/evidence/${t.ensemblId}/${d.id}` },
      });
    }
    for (const dr of d.drugs.slice(0, LIMITS.drugs)) {
      const n: GNode = { id: nid("drug", dr.chemblId), type: "drug", label: dr.name, sublabel: dr.stageLabel, ref: dr.chemblId, url: `https://platform.opentargets.org/drug/${dr.chemblId}`, expandable: true };
      nodes.push(n);
      edges.push({
        id: eid(n.id, "indicated_for", center.id),
        source: n.id,
        target: center.id,
        type: "indicated_for",
        label: dr.stageLabel,
        evidence: `Open Targets lists ${dr.name} as a drug or clinical candidate for this disease, with maximum clinical stage "${dr.stageLabel}". A clinical stage reflects development status, not proven effectiveness.`,
        provenance: { name: OT_SOURCE.name, url: `https://platform.opentargets.org/disease/${d.id}` },
      });
    }
    const trials = await searchTrials({ condition: d.name, intervention: "", title: "", term: "", location: "", statuses: ["RECRUITING", "ACTIVE_NOT_RECRUITING"], phases: [], sort: "relevance", pageToken: "", pageSize: LIMITS.trials }).catch(() => null);
    for (const tr of trials?.results ?? []) {
      const n: GNode = { id: nid("trial", tr.nctId), type: "trial", label: tr.nctId, sublabel: tr.title, ref: tr.nctId, url: tr.url, expandable: true };
      nodes.push(n);
      edges.push({
        id: eid(n.id, "studies", center.id),
        source: n.id,
        target: center.id,
        type: "studies",
        label: "registered trial",
        evidence: `Registered study (status ${tr.status.replace(/_/g, " ").toLowerCase()}) whose conditions match "${d.name}" in ClinicalTrials.gov. Registration is not evidence that an intervention works.`,
        provenance: { name: "ClinicalTrials.gov", url: tr.url },
      });
    }
    if (!trials) notes.push("ClinicalTrials.gov could not be reached; trials were omitted.");
    await pubEdges(center, d.name, nodes, edges).catch(() => notes.push("Europe PMC could not be reached; publications were omitted."));
    notes.push(`Showing top ${Math.min(LIMITS.genes, d.targets.length)} of ${d.targetCount.toLocaleString("en")} associated targets and ${Math.min(LIMITS.drugs, d.drugs.length)} of ${d.drugCount} drugs.`);
    return { center, nodes, edges, notes };
  }

  if (type === "gene") {
    const t = (await cached(ctx, `ot:target:${ref}`, 86400, () => otTarget(ref, 20), "Open Targets")).data;
    const center: GNode = { id: nid("gene", t.ensemblId), type: "gene", label: t.symbol, sublabel: t.name, ref: t.ensemblId, url: `https://platform.opentargets.org/target/${t.ensemblId}`, expandable: true };
    for (const acc of t.uniprotIds.slice(0, 3)) {
      const n: GNode = { id: nid("protein", acc), type: "protein", label: `${t.symbol} protein`, sublabel: acc, ref: acc, url: `https://www.uniprot.org/uniprotkb/${acc}/entry`, expandable: true };
      nodes.push(n);
      edges.push({ id: eid(center.id, "encodes", n.id), source: center.id, target: n.id, type: "encodes", label: "encodes", evidence: `Reviewed UniProtKB/Swiss-Prot entry ${acc} is the protein product cross-referenced to ${t.symbol} (${t.ensemblId}).`, provenance: { name: "Open Targets / UniProt", url: `https://www.uniprot.org/uniprotkb/${acc}/entry` } });
    }
    for (const dz of t.diseases.slice(0, LIMITS.diseases)) {
      const n: GNode = { id: nid("disease", dz.id), type: "disease", label: dz.name, sublabel: dz.id, ref: dz.id, url: `https://platform.opentargets.org/disease/${dz.id}`, expandable: true };
      nodes.push(n);
      edges.push({ id: eid(n.id, "associated_with", center.id), source: n.id, target: center.id, type: "associated_with", label: "associated disease", score: dz.score, evidence: `Open Targets overall association score ${dz.score.toFixed(3)} (0–1). This summarises evidence strength and is not proof of causation.`, provenance: { name: OT_SOURCE.name, url: `https://platform.opentargets.org/evidence/${t.ensemblId}/${dz.id}` } });
    }
    for (const dr of t.drugs.slice(0, LIMITS.drugs)) {
      const n: GNode = { id: nid("drug", dr.chemblId), type: "drug", label: dr.name, sublabel: dr.stageLabel, ref: dr.chemblId, url: `https://platform.opentargets.org/drug/${dr.chemblId}`, expandable: true };
      nodes.push(n);
      edges.push({ id: eid(n.id, "targets", center.id), source: n.id, target: center.id, type: "targets", label: "targets", evidence: `Open Targets (ChEMBL-derived) lists ${t.symbol} as a target of ${dr.name}; maximum clinical stage ${dr.stageLabel}.`, provenance: { name: OT_SOURCE.name, url: `https://platform.opentargets.org/target/${t.ensemblId}` } });
    }
    for (const bp of t.biologicalProcesses.slice(0, LIMITS.processes)) {
      const n: GNode = { id: nid("process", bp.id), type: "process", label: bp.name, sublabel: bp.id, ref: `${bp.id}|${bp.name}`, url: `https://www.ebi.ac.uk/QuickGO/term/${bp.id}`, expandable: true };
      nodes.push(n);
      edges.push({ id: eid(center.id, "involved_in", n.id), source: center.id, target: n.id, type: "involved_in", label: "involved in", evidence: `Gene Ontology biological-process annotation of ${t.symbol} to ${bp.id} "${bp.name}".`, provenance: { name: "Gene Ontology (via Open Targets)", url: `https://www.ebi.ac.uk/QuickGO/annotations?geneProductId=${t.uniprotIds[0] ?? t.symbol}&goId=${bp.id}` } });
    }
    for (const pw of t.pathways.slice(0, LIMITS.pathways)) {
      const n: GNode = { id: nid("pathway", pw.id), type: "pathway", label: pw.name, sublabel: pw.topLevel ?? pw.id, ref: `${pw.id}|${pw.name}`, url: `https://reactome.org/content/detail/${pw.id}`, expandable: true };
      nodes.push(n);
      edges.push({ id: eid(center.id, "participates_in", n.id), source: center.id, target: n.id, type: "participates_in", label: "pathway", evidence: `Reactome curates ${t.symbol} as a participant in pathway ${pw.id}.`, provenance: { name: "Reactome (via Open Targets)", url: `https://reactome.org/content/detail/${pw.id}` } });
    }
    notes.push(`Showing up to ${LIMITS.diseases} of ${t.diseaseCount.toLocaleString("en")} associated diseases, ${LIMITS.processes} GO processes and ${LIMITS.pathways} pathways.`);
    return { center, nodes, edges, notes };
  }

  if (type === "protein") {
    const p = (await cached(ctx, `uniprot:${ref}`, 86400 * 3, () => getProtein(ref), "UniProt")).data;
    const center: GNode = { id: nid("protein", p.accession), type: "protein", label: p.genes[0] ? `${p.genes[0]} protein` : p.accession, sublabel: p.name, ref: p.accession, url: p.url, expandable: true };
    if (p.genes[0] && p.taxid === 9606) {
      const hit = (await otSearch(p.genes[0], ["target"], 3)).find((h) => h.name.toUpperCase() === p.genes[0].toUpperCase());
      if (hit) {
        const n: GNode = { id: nid("gene", hit.id), type: "gene", label: hit.name, sublabel: hit.description, ref: hit.id, url: `https://platform.opentargets.org/target/${hit.id}`, expandable: true };
        nodes.push(n);
        edges.push({ id: eid(n.id, "encodes", center.id), source: n.id, target: center.id, type: "encodes", label: "encodes", evidence: `UniProt lists ${p.genes[0]} as the gene name for ${p.accession}; matched to Ensembl gene ${hit.id} by approved symbol.`, provenance: { name: "UniProt", url: p.url } });
      }
    }
    for (const bp of p.biologicalProcesses.slice(0, 12)) {
      const n: GNode = { id: nid("process", bp.id), type: "process", label: bp.name, sublabel: bp.id, ref: `${bp.id}|${bp.name}`, url: `https://www.ebi.ac.uk/QuickGO/term/${bp.id}`, expandable: true };
      nodes.push(n);
      edges.push({ id: eid(center.id, "involved_in", n.id), source: center.id, target: n.id, type: "involved_in", label: "involved in", evidence: `UniProt GO annotation ${bp.id}${bp.evidence ? ` (evidence: ${bp.evidence})` : ""}.`, provenance: { name: "UniProt / Gene Ontology", url: `https://www.ebi.ac.uk/QuickGO/term/${bp.id}` } });
    }
    for (const pw of p.reactome.slice(0, LIMITS.pathways)) {
      const n: GNode = { id: nid("pathway", pw.id), type: "pathway", label: pw.name, sublabel: pw.id, ref: `${pw.id}|${pw.name}`, url: `https://reactome.org/content/detail/${pw.id}`, expandable: true };
      nodes.push(n);
      edges.push({ id: eid(center.id, "participates_in", n.id), source: center.id, target: n.id, type: "participates_in", label: "pathway", evidence: `UniProt cross-references ${p.accession} to Reactome pathway ${pw.id}.`, provenance: { name: "UniProt / Reactome", url: `https://reactome.org/content/detail/${pw.id}` } });
    }
    for (const dz of p.diseases.slice(0, 8)) {
      const n: GNode = { id: nid("disease", `name:${dz.name}`), type: "disease", label: dz.name, sublabel: dz.mim ? `OMIM ${dz.mim}` : "UniProt disease", ref: `name:${dz.name}`, url: dz.mim ? `https://omim.org/entry/${dz.mim}` : p.url, expandable: true };
      nodes.push(n);
      edges.push({ id: eid(n.id, "associated_with", center.id), source: n.id, target: center.id, type: "associated_with", label: "disease involvement", evidence: `UniProt "Involvement in disease" annotation: ${dz.description?.slice(0, 220) ?? dz.name}`, provenance: { name: "UniProt", url: p.url } });
    }
    return { center, nodes, edges, notes };
  }

  if (type === "drug") {
    const d = (await cached(ctx, `ot:drug:${ref}`, 86400, () => otDrug(ref), "Open Targets")).data;
    const center: GNode = { id: nid("drug", d.chemblId), type: "drug", label: d.name, sublabel: d.stageLabel ?? d.chemblId, ref: d.chemblId, url: `https://platform.opentargets.org/drug/${d.chemblId}`, expandable: true };
    const seen = new Set<string>();
    for (const m of d.mechanisms) {
      for (const tg of m.targets.slice(0, 8)) {
        if (seen.has(tg.ensemblId) || seen.size >= LIMITS.genes) continue;
        seen.add(tg.ensemblId);
        const n: GNode = { id: nid("gene", tg.ensemblId), type: "gene", label: tg.symbol, ref: tg.ensemblId, url: `https://platform.opentargets.org/target/${tg.ensemblId}`, expandable: true };
        nodes.push(n);
        const refUrl = m.references[0]?.urls[0];
        edges.push({ id: eid(center.id, "targets", n.id), source: center.id, target: n.id, type: "targets", label: (m.actionType ?? "targets").toLowerCase(), evidence: `Mechanism of action (ChEMBL curation): ${m.mechanism}.${m.references.length ? ` References: ${m.references.map((r) => r.source).join(", ")}.` : ""}`, provenance: { name: "ChEMBL via Open Targets", url: refUrl ?? `https://www.ebi.ac.uk/chembl/compound_report_card/${d.chemblId}/` } });
      }
    }
    for (const ind of d.indications.slice(0, LIMITS.diseases)) {
      const n: GNode = { id: nid("disease", ind.id), type: "disease", label: ind.name, sublabel: ind.id, ref: ind.id, url: `https://platform.opentargets.org/disease/${ind.id}`, expandable: true };
      nodes.push(n);
      edges.push({ id: eid(center.id, "indicated_for", n.id), source: center.id, target: n.id, type: "indicated_for", label: ind.stageLabel, evidence: `ChEMBL/Open Targets indication record with maximum clinical stage "${ind.stageLabel}". Clinical stage is development status, not proof of effectiveness.`, provenance: { name: "ChEMBL via Open Targets", url: `https://platform.opentargets.org/drug/${d.chemblId}` } });
    }
    const trials = await searchTrials({ condition: "", intervention: d.name, title: "", term: "", location: "", statuses: [], phases: [], sort: "updated", pageToken: "", pageSize: LIMITS.trials }).catch(() => null);
    for (const tr of trials?.results ?? []) {
      const n: GNode = { id: nid("trial", tr.nctId), type: "trial", label: tr.nctId, sublabel: tr.title, ref: tr.nctId, url: tr.url, expandable: true };
      nodes.push(n);
      edges.push({ id: eid(n.id, "tests", center.id), source: n.id, target: center.id, type: "tests", label: "tests", evidence: `ClinicalTrials.gov registration lists an intervention matching "${d.name}" (status ${tr.status.replace(/_/g, " ").toLowerCase()}).`, provenance: { name: "ClinicalTrials.gov", url: tr.url } });
    }
    notes.push(`${d.indicationCount} indication records in total; showing up to ${LIMITS.diseases}.`);
    return { center, nodes, edges, notes };
  }

  if (type === "trial") {
    const tr = (await cached(ctx, `ctg:${ref}`, 21600, () => getTrial(ref), "ClinicalTrials.gov")).data;
    const center: GNode = { id: nid("trial", tr.nctId), type: "trial", label: tr.nctId, sublabel: tr.title, ref: tr.nctId, url: tr.url, expandable: true };
    for (const c of tr.conditions.slice(0, 6)) {
      const n: GNode = { id: nid("disease", `name:${c}`), type: "disease", label: c, sublabel: "condition (as registered)", ref: `name:${c}`, expandable: true };
      nodes.push(n);
      edges.push({ id: eid(center.id, "studies", n.id), source: center.id, target: n.id, type: "studies", label: "studies", evidence: `"${c}" is listed as a condition in the trial registration.`, provenance: { name: "ClinicalTrials.gov", url: tr.url } });
    }
    for (const iv of tr.interventions.filter((i) => i.type === "DRUG" || i.type === "BIOLOGICAL").slice(0, 5)) {
      const hit = (await otSearch(iv.name, ["drug"], 1).catch(() => []))[0];
      if (!hit || !iv.name.toLowerCase().includes(hit.name.toLowerCase().split(" ")[0])) continue;
      const n: GNode = { id: nid("drug", hit.id), type: "drug", label: hit.name, sublabel: hit.id, ref: hit.id, url: `https://platform.opentargets.org/drug/${hit.id}`, expandable: true };
      nodes.push(n);
      edges.push({ id: eid(center.id, "tests", n.id), source: center.id, target: n.id, type: "tests", label: "tests", evidence: `Registered intervention "${iv.name}" matched to ChEMBL drug ${hit.id} by name.`, provenance: { name: "ClinicalTrials.gov", url: tr.url } });
    }
    return { center, nodes, edges, notes };
  }

  if (type === "process" || type === "pathway") {
    const [id, ...nameParts] = ref.split("|");
    const name = nameParts.join("|") || id;
    const center: GNode = {
      id: nid(type, id),
      type,
      label: name,
      sublabel: id,
      ref,
      url: type === "process" ? `https://www.ebi.ac.uk/QuickGO/term/${id}` : `https://reactome.org/content/detail/${id}`,
      expandable: true,
    };
    await pubEdges(center, name, nodes, edges);
    notes.push("Publications are matched by title/keyword text search and indicate literature co-occurrence only.");
    return { center, nodes, edges, notes };
  }

  throw new ApiError(400, "invalid_input", `Node type "${type}" cannot be expanded.`);
}
