/** NeuroSearch engine: BM25 keyword retrieval over sharded postings, LSA semantic retrieval, hybrid fusion and explanations.
 * Runs in the browser (and in Node for tests) against static shards: no server-side index is needed. */
import { fnv1a, nameTokens, normName, tokenize } from "./text";
import type { Attrs, Card, DataSource, Detail, Manifest, PostingTable } from "./types";

export type SearchField = "all" | "title" | "author" | "institution" | "doi";
export type SearchMode = "keyword" | "semantic" | "hybrid";
export interface Filters { yearFrom?: number; yearTo?: number; disciplines?: number[]; minCitations?: number; openAccess?: boolean; sources?: number[]; author?: string; institution?: string; types?: number[] }
export interface SearchQuery { q: string; field?: SearchField; mode?: SearchMode; filters?: Filters; operator?: "and" | "or"; sort?: "relevance" | "citations" | "newest" | "oldest"; page?: number; pageSize?: number }
export interface TermEvidence { term: string; inTitle: number; inAbstract: number; idf: number; bm25: number }
export interface Why { terms: TermEvidence[]; keywordScore: number | null; keywordRank: number | null; semantic: number | null; semanticRank: number | null; fused: number | null; notes: string[] }
export interface Hit { id: number; card: Card; score: number; why: Why }
export interface SearchResponse {
  total: number; page: number; pageSize: number; hits: Hit[]; mode: SearchMode; effectiveMode: SearchMode; queryTerms: string[]; unknownTerms: string[];
  notice?: string; elapsedMs: number; shardsLoaded: number;
}

const K1 = 1.2, B = 0.75, RRF_K = 60;

export class Corpus {
  manifest!: Manifest; attrs!: Attrs; dl!: number[]; n = 0; avgdl = 0;
  private cache = new Map<string, Promise<unknown>>();
  private lsa: { vocab: Map<string, number>; idf: Float32Array; terms: Int8Array; docs: Int8Array; k: number; scaleT: number } | null = null;
  shardsLoaded = 0;
  constructor(public ds: DataSource) {}

  private memo<T>(key: string, f: () => Promise<T>): Promise<T> {
    let p = this.cache.get(key) as Promise<T> | undefined;
    if (!p) { p = f(); this.cache.set(key, p); p.catch(() => this.cache.delete(key)); this.shardsLoaded++; }
    return p;
  }
  json<T>(path: string): Promise<T> { return this.memo(path, () => this.ds.json<T>(path)); }

  async init(): Promise<this> {
    const [manifest, attrs, dlmeta] = await Promise.all([
      this.ds.json<Manifest>("/data/manifest.json"), this.ds.json<Attrs>("/data/index/attrs.json"), this.ds.json<{ dl: number[]; avgdl: number }>("/data/index/dl.json")]);
    this.manifest = manifest; this.attrs = attrs; this.dl = dlmeta.dl; this.avgdl = dlmeta.avgdl; this.n = manifest.counts.works;
    return this;
  }

  // ---- shard access -------------------------------------------------------------------------------------------------
  async cards(ids: number[]): Promise<Map<number, Card>> {
    const size = this.manifest.shards.card;
    const shards = [...new Set(ids.map(i => Math.floor(i / size)))];
    const loaded = await Promise.all(shards.map(s => this.json<Card[]>(`/data/works/c-${s}.json`)));
    const out = new Map<number, Card>();
    const want = new Set(ids);
    for (const arr of loaded) for (const c of arr) if (want.has(c.i)) out.set(c.i, c);
    return out;
  }
  async card(id: number): Promise<Card | undefined> { return (await this.cards([id])).get(id); }
  async detail(id: number): Promise<Detail | undefined> {
    const s = Math.floor(id / this.manifest.shards.detail);
    const arr = await this.json<Detail[]>(`/data/works/d-${s}.json`);
    return arr.find(d => d.i === id);
  }
  private async postingsFor(prefix: string, shards: number, tokens: string[]): Promise<Map<string, number[]>> {
    const byShard = new Map<number, string[]>();
    for (const t of tokens) { const s = fnv1a(t) % shards; (byShard.get(s) ?? byShard.set(s, []).get(s)!).push(t); }
    const out = new Map<string, number[]>();
    await Promise.all([...byShard].map(async ([s, toks]) => {
      const table = await this.json<PostingTable>(`/data/index/${prefix}-${s}.json`);
      for (const t of toks) if (table[t]) out.set(t, table[t]);
    }));
    return out;
  }
  static decodePosting(p: number[]): { df: number; ids: Int32Array; tf: Int32Array } {
    const df = p[0]; const ids = new Int32Array(df), tf = new Int32Array(df);
    let acc = 0;
    for (let i = 0; i < df; i++) { acc += p[1 + i]; ids[i] = acc; tf[i] = p[1 + df + i]; }
    return { df, ids, tf };
  }

  // ---- DOI lookup ---------------------------------------------------------------------------------------------------
  async byDoi(doi: string): Promise<number | null> {
    const d = normalizeDoi(doi); if (!d) return null;
    const table = await this.json<Record<string, number>>(`/data/index/doi-${fnv1a(d) % this.manifest.shards.doi}.json`);
    return table[d] ?? null;
  }

  // ---- candidate filters --------------------------------------------------------------------------------------------
  private passes(i: number, f: Filters): boolean {
    const a = this.attrs;
    if (f.yearFrom !== undefined && a.year[i] < f.yearFrom) return false;
    if (f.yearTo !== undefined && a.year[i] > f.yearTo) return false;
    if (f.disciplines?.length && !f.disciplines.includes(a.disc[i])) return false;
    if (f.minCitations !== undefined && (a.cites[i] < 0 || a.cites[i] < f.minCitations)) return false;   // -1 = no citation data
    if (f.openAccess && !a.oa[i]) return false;
    if (f.sources?.length && !f.sources.includes(a.source[i])) return false;
    if (f.types?.length && !f.types.includes(a.type[i])) return false;
    return true;
  }
  private async nameFilter(prefix: "au" | "in", text: string): Promise<Set<number> | null> {
    const toks = [...new Set(nameTokens(text))]; if (!toks.length) return null;
    const shards = prefix === "au" ? this.manifest.shards.author : this.manifest.shards.inst;
    const posts = await this.postingsFor(prefix, shards, toks);
    let acc: Set<number> | null = null;
    for (const t of toks) {
      const p = posts.get(t); const ids = new Set<number>();
      if (p) { let a = 0; for (let i = 1; i < p.length; i++) { a += p[i]; ids.add(a); } }
      const prev = acc as Set<number> | null; acc = prev ? new Set([...prev].filter(x => ids.has(x))) : ids;
    }
    return acc ?? new Set();
  }

  // ---- semantic (LSA) -----------------------------------------------------------------------------------------------
  async loadLsa(): Promise<void> {
    if (this.lsa) return;
    const meta = await this.ds.json<{ vocab: string[]; idf: number[]; k: number; scaleTerm: number }>("/data/vectors/meta.json");
    const [t, d] = await Promise.all([this.ds.bin("/data/vectors/terms.bin"), this.ds.bin("/data/vectors/docs.bin")]);
    this.lsa = { vocab: new Map(meta.vocab.map((w, i) => [w, i])), idf: Float32Array.from(meta.idf), terms: new Int8Array(t), docs: new Int8Array(d), k: meta.k, scaleT: meta.scaleTerm };
  }
  lsaReady(): boolean { return !!this.lsa; }
  /** Project text into the LSA space (unit length), or null when no query term is in the semantic vocabulary. */
  lsaVector(tokens: string[]): Float32Array | null {
    const L = this.lsa; if (!L) return null;
    const tf = new Map<string, number>(); for (const t of tokens) tf.set(t, (tf.get(t) ?? 0) + 1);
    const q = new Float32Array(L.k); let used = 0;
    for (const [t, c] of tf) {
      const ix = L.vocab.get(t); if (ix === undefined) continue;
      const w = (1 + Math.log(c)) * L.idf[ix]; used++;
      const base = ix * L.k;
      for (let j = 0; j < L.k; j++) q[j] += w * (L.terms[base + j] / L.scaleT);
    }
    if (!used) return null;
    let nrm = 0; for (let j = 0; j < L.k; j++) nrm += q[j] * q[j]; nrm = Math.sqrt(nrm) || 1;
    for (let j = 0; j < L.k; j++) q[j] /= nrm;
    return q;
  }
  semanticScores(vec: Float32Array): Float32Array {
    const L = this.lsa!; const out = new Float32Array(this.n);
    for (let i = 0; i < this.n; i++) {
      let s = 0; const base = i * L.k;
      for (let j = 0; j < L.k; j++) s += vec[j] * L.docs[base + j];
      out[i] = s / 127;
    }
    return out;
  }
  docVector(id: number): Float32Array | null {
    const L = this.lsa; if (!L) return null;
    const v = new Float32Array(L.k); for (let j = 0; j < L.k; j++) v[j] = L.docs[id * L.k + j] / 127; return v;
  }
  /** The k papers most similar to a paper in the LSA space (semantic similarity, not citation). */
  similar(id: number, k = 10, filter?: (i: number) => boolean): { id: number; score: number }[] {
    const v = this.docVector(id); if (!v) return [];
    const s = this.semanticScores(v); const out: { id: number; score: number }[] = [];
    for (let i = 0; i < this.n; i++) { if (i === id || (filter && !filter(i))) continue; out.push({ id: i, score: s[i] }); }
    return out.sort((a, b) => b.score - a.score).slice(0, k);
  }

  // ---- main entry ---------------------------------------------------------------------------------------------------
  async search(sq: SearchQuery): Promise<SearchResponse> {
    const t0 = performance.now();
    const field = sq.field ?? "all", filters = sq.filters ?? {}, pageSize = Math.min(50, sq.pageSize ?? 10), page = Math.max(1, sq.page ?? 1);
    let mode = sq.mode ?? "hybrid", notice: string | undefined;
    const q = (sq.q ?? "").trim();
    const base: Omit<SearchResponse, "total" | "hits" | "elapsedMs" | "shardsLoaded"> = { page, pageSize, mode, effectiveMode: mode, queryTerms: [], unknownTerms: [] };
    const finish = (total: number, hits: Hit[]): SearchResponse => ({ ...base, total, hits, elapsedMs: Math.round(performance.now() - t0), shardsLoaded: this.shardsLoaded, notice });

    // DOI: exact lookup
    if (field === "doi" || (field === "all" && /^(?:https?:\/\/(?:dx\.)?doi\.org\/|doi:)?10\.\d{4,9}\/\S+$/i.test(q))) {
      const id = await this.byDoi(q);
      if (id === null) { notice = "No indexed record has this DOI. Use live search to look it up in OpenAlex or Crossref."; return finish(0, []); }
      const card = (await this.card(id))!;
      return finish(1, [{ id, card, score: 1, why: { terms: [], keywordScore: null, keywordRank: null, semantic: null, semanticRank: null, fused: null, notes: ["Exact DOI match."] } }]);
    }

    // candidate restriction from author / institution filters
    let allowed: Set<number> | null = null;
    const nameFilters: ["au" | "in", string][] = [];
    if (field === "author") nameFilters.push(["au", q]); if (field === "institution") nameFilters.push(["in", q]);
    if (filters.author) nameFilters.push(["au", filters.author]); if (filters.institution) nameFilters.push(["in", filters.institution]);
    for (const [p, text] of nameFilters) {
      const s = await this.nameFilter(p, text);
      if (s) { const prev = allowed as Set<number> | null; allowed = prev ? new Set([...prev].filter(x => s.has(x))) : s; }
    }
    const nameOnly = field === "author" || field === "institution";
    const tokens = nameOnly ? [] : [...new Set(tokenize(q))];
    base.queryTerms = tokens;
    const ok = (i: number) => this.passes(i, filters) && (!allowed || allowed.has(i));

    // keyword scores
    const kw = new Float32Array(this.n); const evidence = new Map<number, TermEvidence[]>(); let matched = new Uint8Array(this.n);
    const idfs: Record<string, number> = {};
    if (tokens.length) {
      const posts = await this.postingsFor("p", this.manifest.shards.term, tokens);
      base.unknownTerms = tokens.filter(t => !posts.has(t));
      for (const t of tokens) {
        const p = posts.get(t); if (!p) continue;
        const { df, ids, tf } = Corpus.decodePosting(p);
        const idf = Math.log(1 + (this.n - df + 0.5) / (df + 0.5)); idfs[t] = idf;
        for (let j = 0; j < df; j++) {
          const i = ids[j]; const f = tf[j], len = this.dl[i];
          const s = idf * (f * (K1 + 1)) / (f + K1 * (1 - B + B * len / this.avgdl));
          kw[i] += s; matched[i]++;
          const arr = evidence.get(i) ?? []; arr.push({ term: t, inTitle: 0, inAbstract: f, idf, bm25: s }); evidence.set(i, arr);
        }
      }
    }

    // semantic scores
    let sem: Float32Array | null = null;
    const wantSem = tokens.length && (mode === "semantic" || mode === "hybrid");
    if (wantSem) {
      try {
        await this.loadLsa();
        const v = this.lsaVector(tokens);
        if (v) sem = this.semanticScores(v); else notice = "None of the query words are in the semantic vocabulary; showing keyword results.";
      } catch { notice = "Semantic vectors could not be loaded; showing keyword results."; }
    }
    const eff: SearchMode = sem ? mode : "keyword";
    base.effectiveMode = tokens.length ? eff : "keyword"; mode = base.effectiveMode;

    // candidates
    const cand: number[] = [];
    if (!tokens.length) { for (let i = 0; i < this.n; i++) if (ok(i) && (nameOnly ? allowed?.has(i) : true)) cand.push(i); }
    else if (eff === "keyword") { for (let i = 0; i < this.n; i++) if (matched[i] && ok(i) && (sq.operator !== "and" || matched[i] === Object.keys(idfs).length)) cand.push(i); }
    else {
      const minSem = 0.2;
      for (let i = 0; i < this.n; i++) if (ok(i) && (matched[i] || sem![i] >= minSem)) cand.push(i);
      if (sq.operator === "and") { const need = Object.keys(idfs).length; for (let x = cand.length - 1; x >= 0; x--) if (matched[cand[x]] < need) cand.splice(x, 1); }
    }

    // ranks and fusion
    const kwRank = new Map<number, number>(), semRank = new Map<number, number>();
    if (tokens.length) {
      [...cand].filter(i => matched[i]).sort((a, b) => kw[b] - kw[a]).forEach((i, r) => kwRank.set(i, r + 1));
      if (sem) [...cand].sort((a, b) => sem![b] - sem![a]).forEach((i, r) => semRank.set(i, r + 1));
    }
    const fused = (i: number) => {
      if (!tokens.length) return 0;
      if (eff === "keyword") return kw[i];
      if (eff === "semantic") return sem![i];
      return (kwRank.has(i) ? 1 / (RRF_K + kwRank.get(i)!) : 0) + (semRank.has(i) ? 1 / (RRF_K + semRank.get(i)!) : 0);
    };
    const sort = sq.sort ?? "relevance";
    const cmp = sort === "citations" ? (a: number, b: number) => (this.attrs.cites[b] - this.attrs.cites[a]) || fused(b) - fused(a)
      : sort === "newest" ? (a: number, b: number) => (this.attrs.year[b] - this.attrs.year[a]) || fused(b) - fused(a)
      : sort === "oldest" ? (a: number, b: number) => (this.attrs.year[a] - this.attrs.year[b]) || fused(b) - fused(a)
      : tokens.length ? (a: number, b: number) => fused(b) - fused(a) || this.attrs.cites[b] - this.attrs.cites[a]
      : (a: number, b: number) => this.attrs.cites[b] - this.attrs.cites[a];
    cand.sort(cmp);
    let total = cand.length;
    let pageIds = cand.slice((page - 1) * pageSize, page * pageSize);
    let cards = await this.cards(pageIds);

    // verify name filters on a bounded candidate set (token postings cannot tell whether tokens belong to one person)
    if (nameFilters.length && total <= 600) {
      const all = await this.cards(cand);
      const keep = cand.filter(i => {
        const c = all.get(i)!;
        return nameFilters.every(([p, text]) => p === "in" ? true : authorMatches(c.a, text));
      });
      if (keep.length !== cand.length) { cand.length = 0; cand.push(...keep); total = keep.length; pageIds = cand.slice((page - 1) * pageSize, page * pageSize); cards = await this.cards(pageIds); }
    } else if (nameFilters.some(f => f[0] === "au") && total > 600) notice = (notice ? notice + " " : "") + "Author matching uses name words and may include papers where the words belong to different authors; add a first name or narrow the filters.";

    const hits: Hit[] = pageIds.map(id => {
      const card = cards.get(id)!;
      const titleToks = tokenize(card.t);
      const terms = (evidence.get(id) ?? []).map(e => {
        const inTitle = titleToks.filter(t => t === e.term).length;
        return { ...e, inTitle, inAbstract: Math.max(0, e.inAbstract - 3 * inTitle) };
      }).sort((a, b) => b.bm25 - a.bm25);
      const notes: string[] = [];
      if (tokens.length && !terms.length && sem) notes.push("No query word appears in this record; it is returned because its meaning is close to the query (semantic similarity only).");
      if (terms.length && terms.length < Object.keys(idfs).length) notes.push(`Matches ${terms.length} of ${Object.keys(idfs).length} query words.`);
      if (nameOnly) notes.push(field === "author" ? "Author name matches." : "Institution name matches.");
      for (const [p, text] of nameFilters) if (!nameOnly || p !== (field === "author" ? "au" : "in")) notes.push(`${p === "au" ? "Author" : "Institution"} filter: "${text}".`);
      return {
        id, card, score: fused(id), why: {
          terms, keywordScore: tokens.length && matched[id] ? kw[id] : null, keywordRank: kwRank.get(id) ?? null,
          semantic: sem ? sem[id] : null, semanticRank: semRank.get(id) ?? null, fused: tokens.length ? fused(id) : null, notes,
        },
      };
    });
    return finish(total, hits);
  }
}

export function authorMatches(authors: string[], text: string): boolean {
  const want = nameTokens(text); if (!want.length) return true;
  return authors.some(a => { const have = new Set(nameTokens(a)); return want.every(t => have.has(t)); });
}

export function normalizeDoi(s: string): string | null {
  const m = s.trim().toLowerCase().replace(/^https?:\/\/(?:dx\.)?doi\.org\//, "").replace(/^doi:\s*/, "");
  return /^10\.\d{4,9}\/\S+$/.test(m) ? m : null;
}
export { normName };
