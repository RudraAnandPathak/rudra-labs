// API route handlers. Mounted by functions/api/[[route]].ts.
import { ApiError, cached, json, rateLimit, sha256Hex, type Ctx } from "./core";
import { ID_PATTERNS, cleanText, qDate, qEnum, qInt, qStr, readJson } from "./validate";
import {
  countEuropePmc,
  getEuropePmc,
  PUBLICATION_TYPES,
  relatedPublications,
  RESEARCH_CATEGORIES,
  searchEuropePmc,
  searchPubmed,
} from "./sources/publications";
import { otDisease, otDrug, otSearch, otTarget, OT_SOURCE } from "./sources/opentargets";
import { ensemblLookup, getGene, getProtein, ORGANISMS, proteinsForGene, searchGenes, searchProteins, uniprotReviewedCount } from "./sources/genes";
import { countTrials, CTG_SOURCE, getTrial, recentTrialUpdates, searchTrials, TRIAL_PHASES, TRIAL_STATUSES } from "./sources/trials";
import { FDA_SOURCE, getAdverseEvents, getApprovals, getDrugLabel, searchDrugLabels } from "./sources/drugs";
import { medlinePlusTopic, MEDLINEPLUS_SOURCE } from "./sources/medlineplus";
import { GHO_SOURCE, indicatorData, INDICATORS } from "./sources/who";
import { alphafoldModel, pdbFile, pdbSummary, pubchemMolecule, reactomePathways } from "./sources/structures";
import { aiConfigured, analysePaper, comparePapers, explainTerm, groundedAnswer, type ContextItem, type ExplanationMode, type GeminiMessage, type PaperInput } from "./ai";
import { chunkText, detectKind, DOC_TTL_MS, extractText, MAX_UPLOAD_BYTES, newDocId, rankChunks } from "./documents";
import { expand, graphSearch, type NodeType } from "./graph";

type Handler = (ctx: Ctx) => Promise<Response>;

const H = 3600;
const DAY = 86400;

function envelope<T>(c: { data: T; cachedAt: string; fromCache: boolean }, extra: Record<string, unknown> = {}) {
  return { ...c.data, retrievedAt: c.cachedAt, fromCache: c.fromCache, ...extra };
}

// ---------------------------------------------------------------- meta

const health: Handler = async (ctx) =>
  json({
    status: "ok",
    service: "SynBioX API",
    time: new Date().toISOString(),
    bindings: { d1: !!ctx.env.DB, r2: !!ctx.env.FILES },
    ai: { configured: aiConfigured(ctx.env), provider: "Google Gemini", model: ctx.env.GEMINI_MODEL || "gemini-3.5-flash" },
  });

const stats: Handler = async (ctx) => {
  await rateLimit(ctx, "data");
  const compute = async () => {
    const year = new Date().getUTCFullYear();
    const settled = await Promise.allSettled([
      countEuropePmc("*"),
      countEuropePmc(`FIRST_PDATE:[${year}-01-01 TO ${year}-12-31]`),
      countTrials({}),
      countTrials({ "filter.overallStatus": "RECRUITING" }),
      uniprotReviewedCount(),
    ]);
    const val = (i: number) => (settled[i].status === "fulfilled" ? (settled[i] as PromiseFulfilledResult<number | null>).value : null);
    return {
      stats: [
        { key: "publications", label: "Publications indexed in Europe PMC", value: val(0), source: "Europe PMC", url: "https://europepmc.org" },
        { key: "publicationsYear", label: `Publications first published in ${year} (year to date)`, value: val(1), source: "Europe PMC", url: "https://europepmc.org" },
        { key: "trials", label: "Studies registered on ClinicalTrials.gov", value: val(2), source: "ClinicalTrials.gov", url: "https://clinicaltrials.gov" },
        { key: "recruiting", label: "Studies currently recruiting", value: val(3), source: "ClinicalTrials.gov", url: "https://clinicaltrials.gov" },
        { key: "proteins", label: "Reviewed protein entries (UniProtKB/Swiss-Prot)", value: val(4), source: "UniProt", url: "https://www.uniprot.org" },
      ],
    };
  };
  let c: { data: Awaited<ReturnType<typeof compute>>; cachedAt: string; fromCache: boolean };
  try {
    // Only cache complete results for 6 hours; a partial result (an upstream timed out) is served but not cached.
    c = await cached(ctx, "stats:landing:v3", 6 * H, async () => {
      const r = await compute();
      if (r.stats.some((x) => x.value === null)) throw Object.assign(new Error("partial"), { partial: r });
      return r;
    });
  } catch (e) {
    const partial = (e as { partial?: Awaited<ReturnType<typeof compute>> }).partial;
    if (!partial) throw e;
    c = { data: partial, cachedAt: new Date().toISOString(), fromCache: false };
  }
  return json(envelope(c), { cacheSeconds: 300 });
};

// ---------------------------------------------------------------- publications

const pubSearch: Handler = async (ctx) => {
  await rateLimit(ctx, "data");
  const u = ctx.url;
  const provider = qEnum(u, "provider", ["europepmc", "pubmed"] as const, "europepmc");
  const params = {
    q: qStr(u, "q", { max: 400 }),
    title: qStr(u, "title", { max: 300 }),
    author: qStr(u, "author", { max: 150 }),
    from: qDate(u, "from"),
    to: qDate(u, "to"),
    type: qEnum(u, "type", ["", ...Object.keys(PUBLICATION_TYPES)], ""),
    category: qEnum(u, "category", ["", ...Object.keys(RESEARCH_CATEGORIES)], ""),
    openAccess: u.searchParams.get("oa") === "1",
    sort: qEnum(u, "sort", ["relevance", "date", "cited"] as const, "relevance"),
    cursor: qStr(u, "cursor", { max: 200 }),
    pageSize: qInt(u, "pageSize", { min: 5, max: 25, def: 10 }),
  };
  if (provider === "pubmed") {
    const page = qInt(u, "page", { min: 1, max: 500, def: 1 });
    const key = `pubmed:${await sha256Hex(JSON.stringify({ ...params, page }))}`;
    const c = await cached(ctx, key, 6 * H, () => searchPubmed(ctx.env, { ...params, page }), "PubMed");
    return json(envelope(c), { cacheSeconds: 600 });
  }
  const key = `epmc:search:${await sha256Hex(JSON.stringify(params))}`;
  const c = await cached(ctx, key, 6 * H, () => searchEuropePmc(params), "Europe PMC");
  return json(envelope(c), { cacheSeconds: 600 });
};

const pubFilters: Handler = async () =>
  json({
    categories: Object.entries(RESEARCH_CATEGORIES).map(([value, v]) => ({ value, label: v.label, query: v.query })),
    types: Object.entries(PUBLICATION_TYPES).map(([value, v]) => ({ value, label: v.label })),
  }, { cacheSeconds: DAY });

const pubGet: Handler = async (ctx) => {
  await rateLimit(ctx, "data");
  const id = qStr(ctx.url, "id", { required: true, max: 40, pattern: /^[A-Z]{3}:[A-Za-z0-9]{1,20}$/ });
  const c = await cached(ctx, `epmc:get:${id}`, 3 * DAY, () => getEuropePmc(id), "Europe PMC");
  return json({ publication: c.data, retrievedAt: c.cachedAt, source: { name: "Europe PMC REST API", url: "https://europepmc.org/RestfulWebService" } }, { cacheSeconds: 3600 });
};

const pubRelated: Handler = async (ctx) => {
  await rateLimit(ctx, "data");
  const term = qStr(ctx.url, "term", { required: true, max: 150 });
  const size = qInt(ctx.url, "size", { min: 1, max: 10, def: 6 });
  const c = await cached(ctx, `epmc:related:${term.toLowerCase()}:${size}`, 12 * H, () => relatedPublications(term, size), "Europe PMC");
  return json(envelope(c), { cacheSeconds: 1800 });
};

const TRENDING_TOPICS = [
  "CRISPR",
  "mRNA vaccine",
  "single-cell RNA sequencing",
  "gut microbiome",
  "Alzheimer's disease",
  "CAR-T",
  "antimicrobial resistance",
  "long COVID",
  "GLP-1",
  "spatial transcriptomics",
  "organoid",
  "AlphaFold",
];

const pubTrending: Handler = async (ctx) => {
  await rateLimit(ctx, "data");
  const c = await cached(ctx, "epmc:trending:v2", 24 * H, async () => {
    const day = 86400_000;
    // Year-over-year comparison of a 90-day window that ends 30 days ago, so both windows are fully indexed.
    const end = Date.now() - 30 * day;
    const start = end - 90 * day;
    const fmt = (t: number) => new Date(t).toISOString().slice(0, 10);
    const yearMs = 365 * day;
    const recent = `FIRST_PDATE:[${fmt(start)} TO ${fmt(end)}]`;
    const prior = `FIRST_PDATE:[${fmt(start - yearMs)} TO ${fmt(end - yearMs)}]`;
    const rows = await Promise.all(
      TRENDING_TOPICS.map(async (t) => {
        const q = `"${t}"`;
        const [a, b] = await Promise.all([countEuropePmc(`${q} AND ${recent}`).catch(() => null), countEuropePmc(`${q} AND ${prior}`).catch(() => null)]);
        return { topic: t, recent: a, yearEarlier: b, change: a !== null && b ? (a - b) / b : null };
      }),
    );
    return {
      topics: rows.sort((x, y) => (y.change ?? -9) - (x.change ?? -9)),
      windows: { recent: [fmt(start), fmt(end)], yearEarlier: [fmt(start - yearMs), fmt(end - yearMs)] },
      method:
        "For a fixed watch-list of topics, SynBioX counts Europe PMC records (phrase search) first published in a 90-day window ending 30 days ago, and compares that with the same window one year earlier. The 30-day gap avoids indexing lag. Growth in publication counts reflects research activity, not importance or correctness, and is influenced by overall growth of the literature.",
    };
  });
  return json(envelope(c), { cacheSeconds: 3600 });
};

const pubRecent: Handler = async (ctx) => {
  await rateLimit(ctx, "data");
  const c = await cached(ctx, "epmc:recent:v1", 3 * H, async () => {
    const res = await searchEuropePmc({
      q: '(MESH:"Neoplasms" OR MESH:"Nervous System Diseases" OR MESH:"Immunity" OR MESH:"Genomics" OR MESH:"Communicable Diseases") AND HAS_ABSTRACT:y',
      title: "",
      author: "",
      from: "",
      to: "",
      type: "research",
      category: "",
      openAccess: false,
      sort: "date",
      cursor: "",
      pageSize: 8,
    });
    return { results: res.results.map((p) => ({ ...p, abstract: p.abstract?.slice(0, 400) })), query: res.query };
  });
  return json(envelope(c), { cacheSeconds: 1800 });
};

// ---------------------------------------------------------------- diseases

const diseaseSearch: Handler = async (ctx) => {
  await rateLimit(ctx, "data");
  const q = qStr(ctx.url, "q", { required: true, max: 120 });
  const c = await cached(ctx, `ot:search:disease:${q.toLowerCase()}`, DAY, () => otSearch(q, ["disease"], 12), "Open Targets");
  return json({ results: c.data, retrievedAt: c.cachedAt, source: OT_SOURCE }, { cacheSeconds: 3600 });
};

const diseaseGet: Handler = async (ctx) => {
  await rateLimit(ctx, "data");
  const id = qStr(ctx.url, "id", { required: true, max: 40, pattern: ID_PATTERNS.efo });
  const core = await cached(ctx, `ot:disease:${id}:25`, DAY, () => otDisease(id, 25), "Open Targets");
  const d = core.data;
  const [mlp, pubs] = await Promise.allSettled([
    cached(ctx, `mlp:${d.name.toLowerCase()}`, 7 * DAY, () => medlinePlusTopic(d.name), "MedlinePlus"),
    cached(ctx, `epmc:related:${d.name.toLowerCase()}:6`, 12 * H, () => relatedPublications(d.name, 6), "Europe PMC"),
  ]);
  return json(
    {
      disease: d,
      consumerSummary: mlp.status === "fulfilled" ? mlp.value.data : null,
      consumerSummaryError: mlp.status === "rejected" ? "MedlinePlus could not be reached." : null,
      publications: pubs.status === "fulfilled" ? pubs.value.data : null,
      retrievedAt: core.cachedAt,
      sources: [OT_SOURCE, MEDLINEPLUS_SOURCE, { name: "Europe PMC", url: "https://europepmc.org" }],
    },
    { cacheSeconds: 1800 },
  );
};

// ---------------------------------------------------------------- genes & proteins

const geneSearch: Handler = async (ctx) => {
  await rateLimit(ctx, "data");
  const q = qStr(ctx.url, "q", { required: true, max: 80 });
  const organism = qEnum(ctx.url, "organism", Object.keys(ORGANISMS), "human");
  const c = await cached(ctx, `ncbi:genesearch:${organism}:${q.toLowerCase()}`, DAY, () => searchGenes(ctx.env, q, organism), "NCBI Gene");
  return json({ ...c.data, retrievedAt: c.cachedAt, source: { name: "NCBI Gene (E-utilities)", url: "https://www.ncbi.nlm.nih.gov/gene" } }, { cacheSeconds: 3600 });
};

const geneGet: Handler = async (ctx) => {
  await rateLimit(ctx, "data");
  const id = qStr(ctx.url, "id", { required: true, max: 12, pattern: ID_PATTERNS.ncbiGene });
  const g = await cached(ctx, `ncbi:gene:${id}`, 3 * DAY, () => getGene(ctx.env, id), "NCBI Gene");
  const gene = g.data;
  const orgKey = Object.entries(ORGANISMS).find(([, o]) => o.taxid === gene.taxid)?.[0];
  const species = orgKey ? ORGANISMS[orgKey].ensembl : null;
  const [ens, prots, pubs] = await Promise.allSettled([
    species ? cached(ctx, `ensembl:${species}:${gene.symbol}`, 7 * DAY, () => ensemblLookup(gene.symbol, species), "Ensembl") : Promise.resolve(null),
    gene.taxid ? cached(ctx, `uniprot:forgene:${gene.taxid}:${gene.symbol}`, 3 * DAY, () => proteinsForGene(gene.symbol, gene.taxid!), "UniProt") : Promise.resolve(null),
    cached(ctx, `epmc:related:${gene.symbol.toLowerCase()} gene:6`, 12 * H, () => relatedPublications(`${gene.symbol}`, 6), "Europe PMC"),
  ]);
  const ensembl = ens.status === "fulfilled" && ens.value ? ens.value.data : null;
  let target = null;
  let targetError: string | null = null;
  if (gene.taxid === 9606 && ensembl?.id) {
    try {
      target = (await cached(ctx, `ot:target:${ensembl.id}`, DAY, () => otTarget(ensembl.id, 20), "Open Targets")).data;
    } catch {
      targetError = "Open Targets could not be reached; disease associations are unavailable.";
    }
  } else if (gene.taxid !== 9606) {
    targetError = "Disease associations from Open Targets are available for human genes only.";
  }
  return json(
    {
      gene,
      ensembl,
      ensemblError: ens.status === "rejected" ? "Ensembl could not be reached." : null,
      proteins: prots.status === "fulfilled" && prots.value ? prots.value.data : [],
      proteinsError: prots.status === "rejected" ? "UniProt could not be reached." : null,
      target,
      targetError,
      publications: pubs.status === "fulfilled" ? pubs.value.data : null,
      retrievedAt: g.cachedAt,
      sources: [
        { name: "NCBI Gene", url: gene.url },
        ...(ensembl ? [{ name: "Ensembl", url: ensembl.url }] : []),
        { name: "UniProtKB", url: "https://www.uniprot.org" },
        ...(target ? [{ name: "Open Targets Platform", url: `https://platform.opentargets.org/target/${target.ensemblId}` }] : []),
      ],
    },
    { cacheSeconds: 1800 },
  );
};

const proteinSearch: Handler = async (ctx) => {
  await rateLimit(ctx, "data");
  const q = qStr(ctx.url, "q", { required: true, max: 100 });
  const organism = qEnum(ctx.url, "organism", ["any", ...Object.keys(ORGANISMS)], "human");
  const reviewed = ctx.url.searchParams.get("reviewed") !== "0";
  const c = await cached(ctx, `uniprot:search:${organism}:${reviewed}:${q.toLowerCase()}`, DAY, () => searchProteins(q, organism, reviewed), "UniProt");
  return json({ results: c.data, retrievedAt: c.cachedAt, source: { name: "UniProtKB REST API", url: "https://rest.uniprot.org" } }, { cacheSeconds: 3600 });
};

const proteinGet: Handler = async (ctx) => {
  await rateLimit(ctx, "data");
  const acc = qStr(ctx.url, "id", { required: true, max: 15, pattern: ID_PATTERNS.uniprot }).toUpperCase();
  const c = await cached(ctx, `uniprot:${acc}`, 3 * DAY, () => getProtein(acc), "UniProt");
  return json({ protein: c.data, retrievedAt: c.cachedAt, source: { name: "UniProtKB", url: c.data.url } }, { cacheSeconds: 3600 });
};

// ---------------------------------------------------------------- trials

const trialSearch: Handler = async (ctx) => {
  await rateLimit(ctx, "data");
  const u = ctx.url;
  const split = (s: string) => s.split(",").map((x) => x.trim().toUpperCase()).filter(Boolean);
  const statuses = split(qStr(u, "status", { max: 200 })).filter((s) => (TRIAL_STATUSES as readonly string[]).includes(s));
  const phases = split(qStr(u, "phase", { max: 100 })).filter((s) => (TRIAL_PHASES as readonly string[]).includes(s));
  const params = {
    condition: qStr(u, "condition", { max: 200 }),
    intervention: qStr(u, "intervention", { max: 200 }),
    title: qStr(u, "title", { max: 200 }),
    term: qStr(u, "term", { max: 200 }),
    location: qStr(u, "location", { max: 120 }),
    statuses,
    phases,
    sort: qEnum(u, "sort", ["relevance", "updated", "start"] as const, "relevance"),
    pageToken: qStr(u, "pageToken", { max: 200, pattern: /^[A-Za-z0-9_\-=]+$/ }),
    pageSize: qInt(u, "pageSize", { min: 5, max: 50, def: 10 }),
  };
  const c = await cached(ctx, `ctg:search:${await sha256Hex(JSON.stringify(params))}`, 3 * H, () => searchTrials(params), "ClinicalTrials.gov");
  return json(envelope(c), { cacheSeconds: 600 });
};

const trialGet: Handler = async (ctx) => {
  await rateLimit(ctx, "data");
  const nct = qStr(ctx.url, "id", { required: true, max: 11, pattern: ID_PATTERNS.nct }).toUpperCase();
  const c = await cached(ctx, `ctg:${nct}`, 6 * H, () => getTrial(nct), "ClinicalTrials.gov");
  return json({ trial: c.data, retrievedAt: c.cachedAt, source: CTG_SOURCE }, { cacheSeconds: 1800 });
};

const trialUpdates: Handler = async (ctx) => {
  await rateLimit(ctx, "data");
  const c = await cached(ctx, "ctg:updates:v1", 3 * H, async () => ({ results: await recentTrialUpdates(8) }), "ClinicalTrials.gov");
  return json(envelope(c, { source: CTG_SOURCE }), { cacheSeconds: 1800 });
};

// ---------------------------------------------------------------- drugs

const drugSearch: Handler = async (ctx) => {
  await rateLimit(ctx, "data");
  const q = qStr(ctx.url, "q", { required: true, max: 100 });
  const [fda, ot] = await Promise.allSettled([
    cached(ctx, `fda:labelsearch:${q.toLowerCase()}`, DAY, () => searchDrugLabels(ctx.env, q), "openFDA"),
    cached(ctx, `ot:search:drug:${q.toLowerCase()}`, DAY, () => otSearch(q, ["drug"], 8), "Open Targets"),
  ]);
  if (fda.status === "rejected" && ot.status === "rejected") throw new ApiError(502, "upstream_error", "openFDA and Open Targets are both unavailable right now.");
  return json(
    {
      labels: fda.status === "fulfilled" ? fda.value.data.results : [],
      labelTotal: fda.status === "fulfilled" ? fda.value.data.total : 0,
      labelError: fda.status === "rejected" ? "openFDA could not be reached." : null,
      molecules: ot.status === "fulfilled" ? ot.value.data : [],
      moleculeError: ot.status === "rejected" ? "Open Targets could not be reached." : null,
      sources: [FDA_SOURCE, OT_SOURCE],
    },
    { cacheSeconds: 1800 },
  );
};

const drugGet: Handler = async (ctx) => {
  await rateLimit(ctx, "data");
  const name = qStr(ctx.url, "name", { max: 100 });
  const labelId = qStr(ctx.url, "label", { max: 60 });
  const chembl = qStr(ctx.url, "chembl", { max: 20, pattern: ID_PATTERNS.chembl }).toUpperCase();
  if (!name && !labelId && !chembl) throw new ApiError(400, "invalid_input", "Provide a drug name, label id or ChEMBL id.");
  let molecule = null;
  let moleculeError: string | null = null;
  if (chembl) {
    try {
      molecule = (await cached(ctx, `ot:drug:${chembl}`, DAY, () => otDrug(chembl), "Open Targets")).data;
    } catch (e) {
      moleculeError = e instanceof ApiError ? e.message : "Open Targets could not be reached.";
    }
  }
  const label = labelId || name || molecule?.name ? (await cached(ctx, `fda:label:${labelId || (name || molecule?.name || "").toLowerCase()}`, DAY, () => getDrugLabel(ctx.env, labelId ? { id: labelId } : { name: name || molecule!.name }), "openFDA").catch(() => null))?.data ?? null : null;
  const lookupName = name || molecule?.name || label?.genericNames[0] || "";
  if (!molecule && lookupName) {
    try {
      const hit = (await otSearch(lookupName, ["drug"], 3)).find((h) => h.name.toLowerCase() === lookupName.toLowerCase());
      if (hit) molecule = (await cached(ctx, `ot:drug:${hit.id}`, DAY, () => otDrug(hit.id), "Open Targets")).data;
    } catch {
      moleculeError = "Open Targets could not be reached.";
    }
  }
  const [approvals, events, pubs] = await Promise.allSettled([
    lookupName ? cached(ctx, `fda:approvals:${lookupName.toLowerCase()}`, DAY, () => getApprovals(ctx.env, lookupName), "openFDA") : Promise.resolve(null),
    lookupName ? cached(ctx, `fda:events:${lookupName.toLowerCase()}`, DAY, () => getAdverseEvents(ctx.env, lookupName), "openFDA") : Promise.resolve(null),
    lookupName ? cached(ctx, `epmc:related:${lookupName.toLowerCase()}:6`, 12 * H, () => relatedPublications(lookupName, 6), "Europe PMC") : Promise.resolve(null),
  ]);
  if (!label && !molecule) throw new ApiError(404, "not_found", "No openFDA label or Open Targets drug record matched this query.");
  return json(
    {
      name: lookupName,
      label,
      molecule,
      moleculeError,
      approvals: approvals.status === "fulfilled" && approvals.value ? approvals.value.data : [],
      adverseEvents: events.status === "fulfilled" && events.value ? events.value.data : null,
      adverseEventsError: events.status === "rejected" ? "openFDA FAERS could not be reached." : null,
      publications: pubs.status === "fulfilled" && pubs.value ? pubs.value.data : null,
      retrievedAt: new Date().toISOString(),
      sources: [FDA_SOURCE, OT_SOURCE, { name: "Europe PMC", url: "https://europepmc.org" }],
      disclaimer: "Regulatory and label information is provided for education and research. It is not medical advice and must not be used to choose or change any medication.",
    },
    { cacheSeconds: 1800 },
  );
};

// ---------------------------------------------------------------- graph

const graphSearchH: Handler = async (ctx) => {
  await rateLimit(ctx, "data");
  const q = qStr(ctx.url, "q", { required: true, max: 100 });
  const c = await cached(ctx, `graph:search:${q.toLowerCase()}`, DAY, () => graphSearch(q), "Open Targets");
  return json({ results: c.data, retrievedAt: c.cachedAt }, { cacheSeconds: 3600 });
};

const graphExpand: Handler = async (ctx) => {
  await rateLimit(ctx, "data");
  const type = qEnum(ctx.url, "type", ["disease", "gene", "protein", "drug", "trial", "process", "pathway"] as const, "disease") as NodeType;
  const ref = qStr(ctx.url, "ref", { required: true, max: 220 });
  const c = await cached(ctx, `graph:expand:v2:${type}:${ref}`, 12 * H, () => expand(ctx, type, ref), "graph");
  return json(envelope(c), { cacheSeconds: 1800 });
};

// ---------------------------------------------------------------- observatory

const obsIndicators: Handler = async () => json({ indicators: INDICATORS, source: GHO_SOURCE }, { cacheSeconds: DAY });

const obsData: Handler = async (ctx) => {
  await rateLimit(ctx, "data");
  const code = qStr(ctx.url, "indicator", { required: true, max: 60, pattern: ID_PATTERNS.gho });
  const c = await cached(ctx, `gho:${code}`, DAY, () => indicatorData(code), "WHO GHO");
  return json(envelope(c), { cacheSeconds: 3600 });
};

// [ISO3, display name, affiliation aliases]
const RESEARCH_COUNTRIES: [string, string, string[]][] = [
  ["USA", "United States", ["USA", "United States", "U.S.A."]], ["CHN", "China", ["China", "P.R. China", "PR China"]], ["GBR", "United Kingdom", ["United Kingdom", "UK", "England", "Scotland", "Wales"]],
  ["DEU", "Germany", ["Germany"]], ["JPN", "Japan", ["Japan"]], ["IND", "India", ["India"]], ["FRA", "France", ["France"]], ["ITA", "Italy", ["Italy"]],
  ["CAN", "Canada", ["Canada"]], ["AUS", "Australia", ["Australia"]], ["ESP", "Spain", ["Spain"]], ["KOR", "South Korea", ["Korea", "Republic of Korea"]],
  ["BRA", "Brazil", ["Brazil", "Brasil"]], ["NLD", "Netherlands", ["Netherlands", "The Netherlands"]], ["CHE", "Switzerland", ["Switzerland"]], ["SWE", "Sweden", ["Sweden"]],
  ["IRN", "Iran", ["Iran"]], ["TUR", "Türkiye", ["Turkey", "Türkiye", "Turkiye"]], ["POL", "Poland", ["Poland"]], ["BEL", "Belgium", ["Belgium"]], ["DNK", "Denmark", ["Denmark"]],
  ["SAU", "Saudi Arabia", ["Saudi Arabia"]], ["EGY", "Egypt", ["Egypt"]], ["PAK", "Pakistan", ["Pakistan"]], ["ZAF", "South Africa", ["South Africa"]], ["MEX", "Mexico", ["Mexico", "México"]],
  ["ISR", "Israel", ["Israel"]], ["SGP", "Singapore", ["Singapore"]], ["NOR", "Norway", ["Norway"]], ["AUT", "Austria", ["Austria"]], ["NGA", "Nigeria", ["Nigeria"]],
  ["KEN", "Kenya", ["Kenya"]], ["BGD", "Bangladesh", ["Bangladesh"]], ["ARG", "Argentina", ["Argentina"]], ["CHL", "Chile", ["Chile"]], ["IDN", "Indonesia", ["Indonesia"]],
  ["THA", "Thailand", ["Thailand"]], ["MYS", "Malaysia", ["Malaysia"]], ["VNM", "Viet Nam", ["Vietnam", "Viet Nam"]], ["ETH", "Ethiopia", ["Ethiopia"]],
];

const obsResearch: Handler = async (ctx) => {
  await rateLimit(ctx, "data");
  const thisYear = new Date().getUTCFullYear();
  const year = qInt(ctx.url, "year", { min: 2000, max: thisYear, def: thisYear - 1 });
  const c = await cached(ctx, `epmc:countries:v2:${year}`, 7 * DAY, async () => {
    const out: { iso3: string; country: string; count: number | null }[] = [];
    for (let i = 0; i < RESEARCH_COUNTRIES.length; i += 8) {
      const batch = RESEARCH_COUNTRIES.slice(i, i + 8);
      const res = await Promise.all(
        batch.map(async ([iso3, name, aliases]) => ({
          iso3,
          country: name,
          count: await countEuropePmc(`(${aliases.map((a) => `AFF:"${a}"`).join(" OR ")}) AND PUB_YEAR:${year}`).catch(() => null),
        })),
      );
      out.push(...res);
    }
    return {
      year,
      points: out,
      method: `Europe PMC records published in ${year} with at least one author affiliation containing the country's name or a common variant (e.g. "USA", "United States"). Affiliation text is free-form, so counts are approximate: multi-country papers count once for each country, some records lack affiliations, and short aliases can occasionally over-match.`,
      source: { name: "Europe PMC (affiliation search)", url: "https://europepmc.org/searchsyntax" },
    };
  });
  return json(envelope(c), { cacheSeconds: 3600 });
};

// ---------------------------------------------------------------- structures

const structurePdb: Handler = async (ctx) => {
  await rateLimit(ctx, "data");
  const id = qStr(ctx.url, "id", { required: true, max: 4, pattern: ID_PATTERNS.pdb }).toUpperCase();
  const [file, meta] = await Promise.all([pdbFile(id), pdbSummary(id).catch(() => null)]);
  return json({ ...file, meta, retrievedAt: new Date().toISOString() }, { cacheSeconds: DAY });
};

const structureAlphafold: Handler = async (ctx) => {
  await rateLimit(ctx, "data");
  const id = qStr(ctx.url, "id", { required: true, max: 15, pattern: ID_PATTERNS.uniprot }).toUpperCase();
  return json({ ...(await alphafoldModel(id)), retrievedAt: new Date().toISOString() }, { cacheSeconds: DAY });
};

const molecule: Handler = async (ctx) => {
  await rateLimit(ctx, "data");
  const name = qStr(ctx.url, "name", { required: true, max: 80, pattern: /^[A-Za-z0-9 ,()'\-+[\]]+$/ });
  const c = await cached(ctx, `pubchem:${name.toLowerCase()}`, 7 * DAY, () => pubchemMolecule(name), "PubChem");
  return json(envelope(c), { cacheSeconds: DAY });
};

const pathways: Handler = async (ctx) => {
  await rateLimit(ctx, "data");
  const q = qStr(ctx.url, "q", { required: true, max: 80 });
  const c = await cached(ctx, `reactome:${q.toLowerCase()}`, 7 * DAY, async () => ({ results: await reactomePathways(q) }), "Reactome");
  return json(envelope(c, { source: { name: "Reactome Pathway Knowledgebase", url: "https://reactome.org" } }), { cacheSeconds: DAY });
};

// ---------------------------------------------------------------- AI

function asMode(v: unknown): ExplanationMode {
  return v === "beginner" ? "beginner" : "research";
}

function toPaperInput(raw: unknown): PaperInput {
  const r = (raw ?? {}) as Record<string, unknown>;
  const id = cleanText(r.id, 60);
  const title = cleanText(r.title, 600);
  if (!id || !title) throw new ApiError(400, "invalid_input", "Each publication needs an id and title.");
  return {
    id,
    title,
    authors: cleanText(r.authors, 1500) || undefined,
    journal: cleanText(r.journal, 300) || undefined,
    year: cleanText(r.year, 10) || undefined,
    doi: cleanText(r.doi, 200) || undefined,
    url: cleanText(r.url, 400) || undefined,
    abstract: cleanText(r.abstract, 15000),
    fullTextExcerpt: cleanText(r.fullTextExcerpt, 20000) || undefined,
  };
}

const aiAnalyze: Handler = async (ctx) => {
  await rateLimit(ctx, "ai");
  const body = await readJson<{ paper: unknown; mode?: string; focus?: string }>(ctx.request, 60_000);
  const paper = toPaperInput(body.paper);
  const mode = asMode(body.mode);
  const focus = cleanText(body.focus, 300);
  const key = `ai:analyze:${await sha256Hex(JSON.stringify({ paper, mode, focus, model: ctx.env.GEMINI_MODEL ?? "" }))}`;
  const c = await cached(ctx, key, 30 * DAY, () => analysePaper(ctx.env, paper, mode, focus), "Gemini");
  return json({ ...c.data, fromCache: c.fromCache });
};

const aiExplain: Handler = async (ctx) => {
  await rateLimit(ctx, "ai");
  const body = await readJson<{ term?: string; context?: string; mode?: string }>(ctx.request, 10_000);
  const term = cleanText(body.term, 120);
  if (!term) throw new ApiError(400, "invalid_input", "Provide a term to explain.");
  const mode = asMode(body.mode);
  const context = cleanText(body.context, 2000);
  const key = `ai:term:${await sha256Hex(JSON.stringify({ term: term.toLowerCase(), context, mode }))}`;
  const c = await cached(ctx, key, 30 * DAY, () => explainTerm(ctx.env, term, context, mode), "Gemini");
  return json(c.data);
};

const aiCompare: Handler = async (ctx) => {
  await rateLimit(ctx, "ai");
  const body = await readJson<{ papers?: unknown[]; mode?: string }>(ctx.request, 150_000);
  const papers = (body.papers ?? []).slice(0, 5).map(toPaperInput);
  if (papers.length < 2) throw new ApiError(400, "invalid_input", "Select between 2 and 5 publications to compare.");
  const mode = asMode(body.mode);
  const key = `ai:compare:${await sha256Hex(JSON.stringify({ ids: papers.map((p) => p.id), a: papers.map((p) => p.abstract.length), mode }))}`;
  const c = await cached(ctx, key, 30 * DAY, () => comparePapers(ctx.env, papers, mode), "Gemini");
  return json({ ...c.data, fromCache: c.fromCache });
};

interface InlineDoc {
  id: string;
  name: string;
  chunks: string[];
}

async function loadDocChunks(ctx: Ctx, docIds: string[], inline: InlineDoc[]): Promise<{ id: string; name: string; chunks: string[] }[]> {
  const out: { id: string; name: string; chunks: string[] }[] = [];
  for (const d of inline.slice(0, 3)) {
    const chunks = (Array.isArray(d.chunks) ? d.chunks : []).slice(0, 400).map((c) => cleanText(c, 3000));
    out.push({ id: cleanText(d.id, 40), name: cleanText(d.name, 200), chunks });
  }
  if (ctx.env.DB) {
    for (const id of docIds.slice(0, 3)) {
      if (!ID_PATTERNS.docId.test(id) || out.some((o) => o.id === id)) continue;
      const doc = await ctx.env.DB.prepare("SELECT id, name FROM documents WHERE id = ?1 AND expires_at > ?2").bind(id, Date.now()).first<{ id: string; name: string }>();
      if (!doc) continue;
      const rows = await ctx.env.DB.prepare("SELECT text FROM document_chunks WHERE document_id = ?1 ORDER BY idx").bind(id).all<{ text: string }>();
      out.push({ id: doc.id, name: doc.name, chunks: rows.results.map((r) => r.text) });
    }
  }
  return out;
}

const aiChat: Handler = async (ctx) => {
  await rateLimit(ctx, "ai");
  const body = await readJson<{
    question?: string;
    history?: { role?: string; text?: string }[];
    docIds?: string[];
    documents?: InlineDoc[];
    useLiterature?: boolean;
    paperIds?: string[];
    mode?: string;
  }>(ctx.request, 1_500_000);
  const question = cleanText(body.question, 2000);
  if (!question) throw new ApiError(400, "invalid_input", "Ask a question.");
  const history: GeminiMessage[] = (body.history ?? [])
    .slice(-8)
    .map((m) => ({ role: m.role === "model" ? ("model" as const) : ("user" as const), text: cleanText(m.text, 4000) }))
    .filter((m) => m.text);
  const context: ContextItem[] = [];
  const docs = await loadDocChunks(ctx, (body.docIds ?? []).map((d) => cleanText(d, 40)), body.documents ?? []);
  docs.forEach((d, di) => {
    for (const r of rankChunks(d.chunks, question, docs.length > 1 ? 4 : 6)) {
      context.push({ label: `D${di + 1}.${r.index + 1}`, kind: "document", title: `${d.name} — passage ${r.index + 1}`, text: d.chunks[r.index], ref: d.id });
    }
  });
  const notes: string[] = [];
  const paperIds = (body.paperIds ?? []).map((p) => cleanText(p, 40)).filter((p) => /^[A-Z]{3}:[A-Za-z0-9]{1,20}$/.test(p)).slice(0, 5);
  for (const pid of paperIds) {
    try {
      const p = (await cached(ctx, `epmc:get:${pid}`, 3 * DAY, () => getEuropePmc(pid), "Europe PMC")).data;
      if (p.abstract) context.push({ label: `P${context.filter((c) => c.kind === "publication").length + 1}`, kind: "publication", title: `${p.title} (${p.journal ?? ""} ${p.pubYear ?? ""})`.trim(), text: p.abstract, url: p.url, ref: p.id });
    } catch {
      notes.push(`Could not retrieve ${pid}.`);
    }
  }
  if (body.useLiterature !== false) {
    try {
      const search = await cached(ctx, `epmc:qa:${await sha256Hex(question.toLowerCase())}`, 12 * H, () =>
        searchEuropePmc({ q: `(${question.replace(/[?"():[\]{}^~\\]/g, " ")}) AND HAS_ABSTRACT:y`, title: "", author: "", from: "", to: "", type: "", category: "", openAccess: false, sort: "relevance", cursor: "", pageSize: 6 }),
      "Europe PMC");
      for (const p of search.data.results) {
        if (!p.abstract || context.some((c) => c.ref === p.id)) continue;
        context.push({ label: `P${context.filter((c) => c.kind === "publication").length + 1}`, kind: "publication", title: `${p.title} (${p.journal ?? ""} ${p.pubYear ?? ""})`.trim(), text: p.abstract, url: p.url, ref: p.id });
      }
    } catch {
      notes.push("Europe PMC literature retrieval failed; answering from documents only.");
    }
  }
  const result = await groundedAnswer(ctx.env, question, history, context, asMode(body.mode));
  return json({ ...result, notes });
};

// ---------------------------------------------------------------- documents

const docUpload: Handler = async (ctx) => {
  await rateLimit(ctx, "upload");
  const len = Number(ctx.request.headers.get("content-length") ?? "0");
  if (len > MAX_UPLOAD_BYTES + 64 * 1024) throw new ApiError(413, "payload_too_large", "Files must be 10 MB or smaller.");
  const ct = ctx.request.headers.get("content-type") ?? "";
  if (!ct.startsWith("multipart/form-data")) throw new ApiError(415, "unsupported_media_type", "Upload with multipart/form-data.");
  const form = await ctx.request.formData();
  const file = form.get("file");
  if (!file || typeof file === "string") throw new ApiError(400, "invalid_input", "No file field in the upload.");
  const f = file as unknown as File;
  if (f.size > MAX_UPLOAD_BYTES) throw new ApiError(413, "payload_too_large", "Files must be 10 MB or smaller.");
  if (f.size === 0) throw new ApiError(400, "invalid_input", "The file is empty.");
  const name = cleanText(f.name, 180).replace(/[\\/]/g, "_") || "document";
  const buf = await f.arrayBuffer();
  const bytes = new Uint8Array(buf);
  const kind = detectKind(name, bytes);
  const { text, pages } = await extractText(kind, bytes);
  const chunks = chunkText(text);
  const id = newDocId();
  const sha = await sha256Hex(buf);
  const now = Date.now();
  let stored = false;
  let r2Key: string | null = null;
  if (ctx.env.FILES) {
    r2Key = `uploads/${id}/${sha.slice(0, 16)}.${kind}`;
    try {
      await ctx.env.FILES.put(r2Key, buf, {
        httpMetadata: { contentType: kind === "pdf" ? "application/pdf" : kind === "docx" ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document" : "text/plain" },
        customMetadata: { name, expires: String(now + DOC_TTL_MS) },
      });
    } catch {
      r2Key = null;
    }
  }
  if (ctx.env.DB) {
    try {
      const stmts = [
        ctx.env.DB.prepare("INSERT INTO documents (id, name, mime, size_bytes, sha256, r2_key, char_count, chunk_count, created_at, expires_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10)").bind(
          id, name, kind, f.size, sha, r2Key, text.length, chunks.length, now, now + DOC_TTL_MS,
        ),
        ...chunks.map((c, i) => ctx.env.DB!.prepare("INSERT INTO document_chunks (document_id, idx, text) VALUES (?1, ?2, ?3)").bind(id, i, c)),
      ];
      for (let i = 0; i < stmts.length; i += 90) await ctx.env.DB.batch(stmts.slice(i, i + 90));
      stored = true;
    } catch (e) {
      console.warn("D1 document store failed", e);
    }
  }
  return json({
    document: { id, name, kind, sizeBytes: f.size, pages: pages ?? null, charCount: text.length, chunkCount: chunks.length, stored, expiresAt: new Date(now + DOC_TTL_MS).toISOString() },
    preview: text.slice(0, 1200),
    // When server storage is unavailable the client keeps the chunks locally and sends them with each question.
    chunks: stored ? undefined : chunks,
  });
};

const docDelete: Handler = async (ctx) => {
  await rateLimit(ctx, "upload");
  const id = qStr(ctx.url, "id", { required: true, max: 40, pattern: ID_PATTERNS.docId });
  if (ctx.env.DB) {
    const row = await ctx.env.DB.prepare("SELECT r2_key FROM documents WHERE id = ?1").bind(id).first<{ r2_key: string | null }>();
    await ctx.env.DB.batch([
      ctx.env.DB.prepare("DELETE FROM document_chunks WHERE document_id = ?1").bind(id),
      ctx.env.DB.prepare("DELETE FROM documents WHERE id = ?1").bind(id),
    ]);
    if (row?.r2_key && ctx.env.FILES) await ctx.env.FILES.delete(row.r2_key).catch(() => undefined);
  }
  return json({ deleted: true, id });
};

// ---------------------------------------------------------------- routing table

export const ROUTES: Record<string, Partial<Record<"GET" | "POST" | "DELETE", Handler>>> = {
  "health": { GET: health },
  "stats": { GET: stats },
  "publications/search": { GET: pubSearch },
  "publications/filters": { GET: pubFilters },
  "publications/get": { GET: pubGet },
  "publications/related": { GET: pubRelated },
  "publications/trending": { GET: pubTrending },
  "publications/recent": { GET: pubRecent },
  "diseases/search": { GET: diseaseSearch },
  "diseases/get": { GET: diseaseGet },
  "genes/search": { GET: geneSearch },
  "genes/get": { GET: geneGet },
  "proteins/search": { GET: proteinSearch },
  "proteins/get": { GET: proteinGet },
  "trials/search": { GET: trialSearch },
  "trials/get": { GET: trialGet },
  "trials/updates": { GET: trialUpdates },
  "drugs/search": { GET: drugSearch },
  "drugs/get": { GET: drugGet },
  "graph/search": { GET: graphSearchH },
  "graph/expand": { GET: graphExpand },
  "observatory/indicators": { GET: obsIndicators },
  "observatory/data": { GET: obsData },
  "observatory/research": { GET: obsResearch },
  "structures/pdb": { GET: structurePdb },
  "structures/alphafold": { GET: structureAlphafold },
  "molecules": { GET: molecule },
  "pathways": { GET: pathways },
  "ai/analyze": { POST: aiAnalyze },
  "ai/explain": { POST: aiExplain },
  "ai/compare": { POST: aiCompare },
  "ai/chat": { POST: aiChat },
  "documents/upload": { POST: docUpload },
  "documents/delete": { DELETE: docDelete },
};
