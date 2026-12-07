// Publications: Europe PMC (primary) and PubMed via NCBI E-utilities (secondary).
import { ApiError, asArray, stripTags, upstreamJson, upstreamText, type Env } from "../core";
import { luceneQuote } from "../validate";

export interface Publication {
  id: string; // "<SOURCE>:<id>", e.g. MED:12345 or PPR:PPR123
  source: string; // MED | PMC | PPR | AGR | ...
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
  url: string; // canonical record link
  fullTextUrls: { label: string; url: string }[];
  provider: "Europe PMC" | "PubMed";
}

const EPMC = "https://www.ebi.ac.uk/europepmc/webservices/rest";

const SOURCE_LABELS: Record<string, string> = {
  MED: "PubMed/MEDLINE",
  PMC: "PubMed Central",
  PPR: "Preprint",
  AGR: "Agricola",
  CBA: "Chinese Biological Abstracts",
  CTX: "CiteXplore",
  ETH: "EthOS theses",
  HIR: "NHS Evidence",
  PAT: "Patent",
};

// Research categories map to MeSH-based Europe PMC queries (documented in API docs).
export const RESEARCH_CATEGORIES: Record<string, { label: string; query: string }> = {
  oncology: { label: "Oncology", query: '(MESH:"Neoplasms")' },
  neuroscience: { label: "Neuroscience", query: '(MESH:"Nervous System Diseases" OR MESH:"Neurosciences" OR MESH:"Brain")' },
  immunology: { label: "Immunology", query: '(MESH:"Immune System Diseases" OR MESH:"Immunity")' },
  infectious: { label: "Infectious disease", query: '(MESH:"Infections" OR MESH:"Communicable Diseases")' },
  cardiovascular: { label: "Cardiovascular", query: '(MESH:"Cardiovascular Diseases")' },
  genetics: { label: "Genetics & genomics", query: '(MESH:"Genetics" OR MESH:"Genomics" OR MESH:"Genetic Diseases, Inborn")' },
  metabolic: { label: "Metabolism & endocrinology", query: '(MESH:"Metabolic Diseases" OR MESH:"Endocrine System Diseases")' },
  pharmacology: { label: "Pharmacology", query: '(MESH:"Pharmacology" OR MESH:"Drug Therapy")' },
  microbiology: { label: "Microbiology", query: '(MESH:"Microbiology" OR MESH:"Bacteria" OR MESH:"Viruses")' },
  public_health: { label: "Public health & epidemiology", query: '(MESH:"Public Health" OR MESH:"Epidemiology")' },
};

export const PUBLICATION_TYPES: Record<string, { label: string; query: string }> = {
  research: { label: "Research article", query: '(PUB_TYPE:"research-article" OR PUB_TYPE:"Journal Article")' },
  review: { label: "Review", query: '(PUB_TYPE:"review" OR PUB_TYPE:"Review")' },
  systematic_review: { label: "Systematic review", query: '(PUB_TYPE:"Systematic Review")' },
  meta_analysis: { label: "Meta-analysis", query: '(PUB_TYPE:"Meta-Analysis")' },
  clinical_trial: { label: "Clinical trial report", query: '(PUB_TYPE:"Clinical Trial" OR PUB_TYPE:"Randomized Controlled Trial")' },
  case_report: { label: "Case report", query: '(PUB_TYPE:"Case Reports")' },
  preprint: { label: "Preprint", query: "(SRC:PPR)" },
};

export interface SearchParams {
  q: string;
  title: string;
  author: string;
  from: string;
  to: string;
  type: string;
  category: string;
  openAccess: boolean;
  sort: "relevance" | "date" | "cited";
  cursor: string;
  pageSize: number;
}

export function buildEuropePmcQuery(p: Pick<SearchParams, "q" | "title" | "author" | "from" | "to" | "type" | "category" | "openAccess">): string {
  const parts: string[] = [];
  if (p.q) parts.push(`(${p.q.replace(/[{}[\]^~\\]/g, " ")})`);
  if (p.title) parts.push(`TITLE:${luceneQuote(p.title)}`);
  if (p.author) parts.push(`AUTH:${luceneQuote(p.author)}`);
  if (p.from || p.to) {
    const from = normaliseDate(p.from || "1800", "start");
    const to = normaliseDate(p.to || "3000", "end");
    parts.push(`FIRST_PDATE:[${from} TO ${to}]`);
  }
  if (p.type && PUBLICATION_TYPES[p.type]) parts.push(PUBLICATION_TYPES[p.type].query);
  if (p.category && RESEARCH_CATEGORIES[p.category]) parts.push(RESEARCH_CATEGORIES[p.category].query);
  if (p.openAccess) parts.push("OPEN_ACCESS:y");
  if (!parts.length) throw new ApiError(400, "invalid_input", "Enter a keyword, title or author to search.");
  return parts.join(" AND ");
}

function normaliseDate(d: string, edge: "start" | "end"): string {
  if (/^\d{4}$/.test(d)) return edge === "start" ? `${d}-01-01` : `${d}-12-31`;
  if (/^\d{4}-\d{2}$/.test(d)) return edge === "start" ? `${d}-01` : `${d}-31`;
  return d;
}

interface EpmcResult {
  id: string;
  source: string;
  pmid?: string;
  pmcid?: string;
  doi?: string;
  title?: string;
  authorString?: string;
  authorList?: { author?: { fullName?: string; collectiveName?: string }[] };
  journalInfo?: { journal?: { title?: string; medlineAbbreviation?: string }; printPublicationDate?: string };
  bookOrReportDetails?: { publisher?: string };
  pubYear?: string;
  firstPublicationDate?: string;
  abstractText?: string;
  pubTypeList?: { pubType?: string[] };
  keywordList?: { keyword?: string[] };
  meshHeadingList?: { meshHeading?: { descriptorName?: string }[] };
  citedByCount?: number;
  isOpenAccess?: string;
  fullTextUrlList?: { fullTextUrl?: { url: string; documentStyle?: string; site?: string; availability?: string }[] };
}

export function normaliseEpmc(r: EpmcResult): Publication {
  const authors = asArray(r.authorList?.author)
    .map((a) => a.fullName ?? a.collectiveName ?? "")
    .filter(Boolean);
  const fullText = asArray(r.fullTextUrlList?.fullTextUrl).map((f) => ({
    label: `${f.site ?? "Link"}${f.documentStyle ? ` (${f.documentStyle})` : ""}${f.availability ? ` · ${f.availability}` : ""}`,
    url: f.url,
  }));
  const id = `${r.source}:${r.id}`;
  return {
    id,
    source: r.source,
    sourceLabel: SOURCE_LABELS[r.source] ?? r.source,
    pmid: r.pmid,
    pmcid: r.pmcid,
    doi: r.doi,
    title: stripTags(r.title) || "(untitled record)",
    authors,
    authorString: r.authorString ?? authors.join(", "),
    journal: r.journalInfo?.journal?.title ?? r.journalInfo?.journal?.medlineAbbreviation ?? r.bookOrReportDetails?.publisher,
    pubDate: r.firstPublicationDate ?? r.journalInfo?.printPublicationDate,
    pubYear: r.pubYear,
    abstract: stripTags(r.abstractText) || undefined,
    pubTypes: asArray(r.pubTypeList?.pubType),
    keywords: asArray(r.keywordList?.keyword).slice(0, 15),
    meshTerms: asArray(r.meshHeadingList?.meshHeading)
      .map((m) => m.descriptorName ?? "")
      .filter(Boolean)
      .slice(0, 20),
    citedByCount: r.citedByCount,
    isOpenAccess: r.isOpenAccess === "Y",
    url: `https://europepmc.org/article/${r.source}/${r.id}`,
    fullTextUrls: fullText,
    provider: "Europe PMC",
  };
}

export async function searchEuropePmc(p: SearchParams) {
  const query = buildEuropePmcQuery(p);
  const sort = p.sort === "date" ? "&sort=FIRST_PDATE_D%20desc" : p.sort === "cited" ? "&sort=CITED%20desc" : "";
  const url = `${EPMC}/search?query=${encodeURIComponent(query)}&format=json&resultType=core&pageSize=${p.pageSize}&cursorMark=${encodeURIComponent(p.cursor || "*")}${sort}`;
  const data = await upstreamJson<{ hitCount: number; nextCursorMark?: string; resultList?: { result?: EpmcResult[] } }>(url, {
    source: "Europe PMC",
    timeoutMs: 28000,
  });
  const results = asArray(data?.resultList?.result).map(normaliseEpmc);
  return {
    query,
    total: data?.hitCount ?? 0,
    nextCursor: data?.nextCursorMark && results.length === p.pageSize ? data.nextCursorMark : null,
    results,
    source: { name: "Europe PMC REST API", url: "https://europepmc.org/RestfulWebService" },
  };
}

export async function countEuropePmc(query: string): Promise<number> {
  const url = `${EPMC}/search?query=${encodeURIComponent(query)}&format=json&resultType=idlist&pageSize=1`;
  const data = await upstreamJson<{ hitCount: number }>(url, { source: "Europe PMC", timeoutMs: 25000 });
  return data?.hitCount ?? 0;
}

export async function getEuropePmc(id: string): Promise<Publication> {
  const [src, ext] = id.split(":");
  if (!src || !ext || !/^[A-Z]{3}$/.test(src) || !/^[A-Za-z0-9]{1,20}$/.test(ext)) {
    throw new ApiError(400, "invalid_input", "Publication id must look like MED:12345678 or PPR:PPR123456.");
  }
  const query = src === "PMC" ? `PMCID:${ext}` : `EXT_ID:${ext} AND SRC:${src}`;
  const url = `${EPMC}/search?query=${encodeURIComponent(query)}&format=json&resultType=core&pageSize=1`;
  const data = await upstreamJson<{ resultList?: { result?: EpmcResult[] } }>(url, { source: "Europe PMC", timeoutMs: 28000 });
  const r = asArray(data?.resultList?.result)[0];
  if (!r) throw new ApiError(404, "not_found", `No Europe PMC record found for ${id}.`, "Europe PMC");
  return normaliseEpmc(r);
}

/** Lightweight related search used by disease/gene/drug pages (title-only matches ranked by relevance). */
export async function relatedPublications(term: string, size = 6) {
  const query = `(TITLE:${luceneQuote(term)} OR KW:${luceneQuote(term)}) AND (SRC:MED OR SRC:PPR OR SRC:PMC)`;
  const url = `${EPMC}/search?query=${encodeURIComponent(query)}&format=json&resultType=core&pageSize=${size}&sort=${encodeURIComponent("FIRST_PDATE_D desc")}`;
  const data = await upstreamJson<{ hitCount: number; resultList?: { result?: EpmcResult[] } }>(url, { source: "Europe PMC", timeoutMs: 28000 });
  return {
    total: data?.hitCount ?? 0,
    query,
    results: asArray(data?.resultList?.result).map(normaliseEpmc).map((p) => ({ ...p, abstract: p.abstract?.slice(0, 600) })),
  };
}

// ---------------- PubMed (NCBI E-utilities) ----------------

const EUTILS = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils";

export function ncbiParams(env: Env): string {
  const p = [`tool=${encodeURIComponent(env.NCBI_TOOL || "synbiox")}`];
  if (env.NCBI_EMAIL) p.push(`email=${encodeURIComponent(env.NCBI_EMAIL)}`);
  if (env.NCBI_API_KEY) p.push(`api_key=${encodeURIComponent(env.NCBI_API_KEY)}`);
  return p.join("&");
}

export function buildPubmedTerm(p: Pick<SearchParams, "q" | "title" | "author" | "from" | "to" | "type">): string {
  const parts: string[] = [];
  if (p.q) parts.push(`(${p.q})`);
  if (p.title) parts.push(`${luceneQuote(p.title)}[Title]`);
  if (p.author) parts.push(`${luceneQuote(p.author)}[Author]`);
  if (p.from || p.to) {
    const f = (p.from || "1800").replace(/-/g, "/");
    const t = (p.to || "3000").replace(/-/g, "/");
    parts.push(`("${f}"[Date - Publication] : "${t}"[Date - Publication])`);
  }
  const typeMap: Record<string, string> = {
    review: "review[pt]",
    systematic_review: "systematic review[pt]",
    meta_analysis: "meta-analysis[pt]",
    clinical_trial: "clinical trial[pt]",
    case_report: "case reports[pt]",
    research: "journal article[pt]",
  };
  if (p.type && typeMap[p.type]) parts.push(typeMap[p.type]);
  if (!parts.length) throw new ApiError(400, "invalid_input", "Enter a keyword, title or author to search.");
  return parts.join(" AND ");
}

export function parsePubmedXml(xml: string): Publication[] {
  const articles = xml.split(/<PubmedArticle>/).slice(1);
  return articles.map((a) => {
    const get = (re: RegExp) => stripTags(a.match(re)?.[1] ?? "");
    const pmid = get(/<PMID[^>]*>(\d+)<\/PMID>/);
    const title = get(/<ArticleTitle[^>]*>([\s\S]*?)<\/ArticleTitle>/);
    const abstractParts = [...a.matchAll(/<AbstractText([^>]*)>([\s\S]*?)<\/AbstractText>/g)].map((m) => {
      const label = m[1].match(/Label="([^"]+)"/)?.[1];
      const text = stripTags(m[2]);
      return label ? `${label}: ${text}` : text;
    });
    const authors = [...a.matchAll(/<Author[^>]*>([\s\S]*?)<\/Author>/g)].map((m) => {
      const last = stripTags(m[1].match(/<LastName>([\s\S]*?)<\/LastName>/)?.[1] ?? "");
      const init = stripTags(m[1].match(/<Initials>([\s\S]*?)<\/Initials>/)?.[1] ?? "");
      const coll = stripTags(m[1].match(/<CollectiveName>([\s\S]*?)<\/CollectiveName>/)?.[1] ?? "");
      return coll || `${last} ${init}`.trim();
    }).filter(Boolean);
    const journal = get(/<Journal>[\s\S]*?<Title>([\s\S]*?)<\/Title>/);
    const year = get(/<PubDate>[\s\S]*?<Year>(\d{4})<\/Year>/) || get(/<PubDate>[\s\S]*?<MedlineDate>(\d{4})/);
    const month = get(/<PubDate>[\s\S]*?<Month>([A-Za-z0-9]+)<\/Month>/);
    const doi = get(/<ArticleId IdType="doi">([\s\S]*?)<\/ArticleId>/);
    const pmcid = get(/<ArticleId IdType="pmc">([\s\S]*?)<\/ArticleId>/);
    const pubTypes = [...a.matchAll(/<PublicationType[^>]*>([\s\S]*?)<\/PublicationType>/g)].map((m) => stripTags(m[1]));
    const mesh = [...a.matchAll(/<DescriptorName[^>]*>([\s\S]*?)<\/DescriptorName>/g)].map((m) => stripTags(m[1])).slice(0, 20);
    const keywords = [...a.matchAll(/<Keyword[^>]*>([\s\S]*?)<\/Keyword>/g)].map((m) => stripTags(m[1])).slice(0, 15);
    return {
      id: `MED:${pmid}`,
      source: "MED",
      sourceLabel: "PubMed/MEDLINE",
      pmid,
      pmcid: pmcid || undefined,
      doi: doi || undefined,
      title: title || "(untitled record)",
      authors,
      authorString: authors.join(", "),
      journal: journal || undefined,
      pubDate: [year, month].filter(Boolean).join(" ") || undefined,
      pubYear: year || undefined,
      abstract: abstractParts.join("\n") || undefined,
      pubTypes,
      keywords,
      meshTerms: mesh,
      url: `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`,
      fullTextUrls: [
        ...(doi ? [{ label: "DOI", url: `https://doi.org/${doi}` }] : []),
        ...(pmcid ? [{ label: "PubMed Central (free full text)", url: `https://pmc.ncbi.nlm.nih.gov/articles/${pmcid}/` }] : []),
      ],
      provider: "PubMed" as const,
    };
  });
}

export async function searchPubmed(env: Env, p: SearchParams & { page: number }) {
  const term = buildPubmedTerm(p);
  const sort = p.sort === "date" ? "pub_date" : "relevance";
  const retstart = (p.page - 1) * p.pageSize;
  const es = await upstreamJson<{ esearchresult?: { count?: string; idlist?: string[] } }>(
    `${EUTILS}/esearch.fcgi?db=pubmed&retmode=json&retmax=${p.pageSize}&retstart=${retstart}&sort=${sort}&term=${encodeURIComponent(term)}&${ncbiParams(env)}`,
    { source: "NCBI PubMed" },
  );
  const ids = es?.esearchresult?.idlist ?? [];
  const total = Number(es?.esearchresult?.count ?? 0);
  let results: Publication[] = [];
  if (ids.length) {
    const xml = await upstreamText(`${EUTILS}/efetch.fcgi?db=pubmed&retmode=xml&id=${ids.join(",")}&${ncbiParams(env)}`, {
      source: "NCBI PubMed",
      timeoutMs: 20000,
    });
    const parsed = parsePubmedXml(xml ?? "");
    const order = new Map(ids.map((id, i) => [id, i]));
    results = parsed.sort((a, b) => (order.get(a.pmid ?? "") ?? 0) - (order.get(b.pmid ?? "") ?? 0));
  }
  return {
    query: term,
    total,
    page: p.page,
    hasMore: retstart + ids.length < total,
    results,
    source: { name: "NCBI E-utilities (PubMed)", url: "https://www.ncbi.nlm.nih.gov/books/NBK25501/" },
  };
}
