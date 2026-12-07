import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useCorpus } from "../lib/CorpusContext";
import { Callout, ErrorBox, Loading, PageHeader, Page, Pager, PaperLink, PaperMeta, Tag } from "../components/ui";
import type { Filters, Hit, SearchField, SearchMode, SearchResponse } from "../lib/shared/search";
import { authorLine, fmt } from "../lib/format";
import { discColor } from "../lib/colors";

const MODES: { id: SearchMode; label: string; help: string }[] = [
  { id: "hybrid", label: "Hybrid", help: "BM25 keyword ranking fused with LSA similarity (reciprocal rank fusion)." },
  { id: "keyword", label: "Keyword", help: "BM25 over title and abstract. Exact stemmed terms only." },
  { id: "semantic", label: "Semantic (LSA)", help: "Latent semantic analysis: finds papers using related vocabulary. Not a neural embedding model." },
];
const FIELDS: { id: SearchField; label: string }[] = [{ id: "all", label: "Everything" }, { id: "title", label: "Title" }, { id: "author", label: "Author" }, { id: "institution", label: "Institution" }, { id: "doi", label: "DOI" }];
const SORTS = [["relevance", "Relevance"], ["citations", "Most cited"], ["newest", "Newest"], ["oldest", "Oldest"]] as const;
const num = (s: string | null) => (s && /^\d+$/.test(s) ? Number(s) : undefined);

export default function Search() {
  const corpus = useCorpus(); const [sp, setSp] = useSearchParams();
  const q = sp.get("q") ?? ""; const mode = (sp.get("mode") as SearchMode) || "hybrid"; const field = (sp.get("field") as SearchField) || "all";
  const sort = (sp.get("sort") as (typeof SORTS)[number][0]) || "relevance"; const page = num(sp.get("page")) ?? 1; const op = sp.get("op") === "or" ? "or" : "and";
  const filters: Filters = useMemo(() => ({
    yearFrom: num(sp.get("from")), yearTo: num(sp.get("to")), minCitations: num(sp.get("minc")), openAccess: sp.get("oa") === "1" || undefined,
    disciplines: sp.get("disc") ? sp.get("disc")!.split(",").map(Number).filter(n => Number.isInteger(n)) : undefined,
    author: sp.get("author") || undefined, institution: sp.get("inst") || undefined,
  }), [sp]);
  const [res, setRes] = useState<SearchResponse | null>(null); const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState(q); useEffect(() => setDraft(q), [q]);
  const set = (k: string, v: string | null) => setSp(p => { const n = new URLSearchParams(p); if (v === null || v === "") n.delete(k); else n.set(k, v); if (k !== "page") n.delete("page"); return n; }, { replace: false });

  useEffect(() => {
    if (!corpus) return; let alive = true;
    const hasFilter = Object.values(filters).some(v => v !== undefined);
    if (!q.trim() && !hasFilter) { setRes(null); return; }
    setBusy(true); setErr(null);
    corpus.search({ q, mode, field, filters, sort, page, pageSize: 15, operator: op })
      .then(r => alive && setRes(r)).catch(e => alive && setErr(e instanceof Error ? e.message : String(e))).finally(() => alive && setBusy(false));
    return () => { alive = false; };
  }, [corpus, q, mode, field, sort, page, op, filters]);

  if (!corpus) return <Page><Loading label="Loading the research index" /></Page>;
  const discs = corpus.manifest.disciplines; const selected = new Set(filters.disciplines ?? []);
  const toggleDisc = (i: number) => { const s = new Set(selected); s.has(i) ? s.delete(i) : s.add(i); set("disc", [...s].sort((a, b) => a - b).join(",") || null); };
  const [y0, y1] = corpus.manifest.years;

  return (
    <>
      <PageHeader eyebrow="NeuroSearch" title="Search the literature">
        Keyword, semantic and hybrid retrieval over {fmt(corpus.manifest.counts.works)} indexed works. Every result shows why it was returned.
      </PageHeader>
      <Page wide>
        <form className="mx-auto max-w-[1280px]" onSubmit={e => { e.preventDefault(); set("q", draft.trim()); }}>
          <div className="flex flex-col gap-2 sm:flex-row">
            <label className="sr-only" htmlFor="q">Query</label>
            <input id="q" className="input text-base" value={draft} maxLength={300} placeholder="e.g. graphene thermal conductivity, or a DOI, or an author name" onChange={e => setDraft(e.target.value)} />
            <button className="btn btn-primary sm:w-32 justify-center" type="submit">Search</button>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
            <div role="radiogroup" aria-label="Search mode" className="flex gap-1 rounded-xl border border-line bg-ink p-1">
              {MODES.map(m => <button type="button" key={m.id} role="radio" aria-checked={mode === m.id} title={m.help} className={`rounded-lg px-3 py-1.5 ${mode === m.id ? "bg-violet/25 text-white" : "text-mute hover:text-bright"}`} onClick={() => set("mode", m.id === "hybrid" ? null : m.id)}>{m.label}</button>)}
            </div>
            <label className="flex items-center gap-2 text-mute">Search in
              <select className="input !w-auto" value={field} onChange={e => set("field", e.target.value === "all" ? null : e.target.value)}>{FIELDS.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}</select></label>
            <label className="flex items-center gap-2 text-mute">Terms
              <select className="input !w-auto" value={op} onChange={e => set("op", e.target.value === "and" ? null : e.target.value)}><option value="and">Match all</option><option value="or">Match any</option></select></label>
            <label className="flex items-center gap-2 text-mute">Sort
              <select className="input !w-auto" value={sort} onChange={e => set("sort", e.target.value === "relevance" ? null : e.target.value)}>{SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          </div>
          <p className="mt-2 text-xs text-dim">{MODES.find(m => m.id === mode)!.help}</p>
        </form>

        <div className="mx-auto mt-6 grid max-w-[1280px] gap-6 lg:grid-cols-[260px_1fr]">
          <aside aria-label="Filters" className="panel h-fit p-4 text-sm">
            <div className="eyebrow">Filters</div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <label className="text-xs text-mute">From year<input className="input mt-1" inputMode="numeric" placeholder={String(y0)} defaultValue={filters.yearFrom ?? ""} key={"f" + (filters.yearFrom ?? "")} onBlur={e => set("from", /^\d{4}$/.test(e.target.value) ? e.target.value : null)} /></label>
              <label className="text-xs text-mute">To year<input className="input mt-1" inputMode="numeric" placeholder={String(y1)} defaultValue={filters.yearTo ?? ""} key={"t" + (filters.yearTo ?? "")} onBlur={e => set("to", /^\d{4}$/.test(e.target.value) ? e.target.value : null)} /></label>
            </div>
            <label className="mt-3 block text-xs text-mute">Minimum citations<input className="input mt-1" inputMode="numeric" defaultValue={filters.minCitations ?? ""} key={"m" + (filters.minCitations ?? "")} onBlur={e => set("minc", /^\d+$/.test(e.target.value) ? e.target.value : null)} /></label>
            <label className="mt-3 block text-xs text-mute">Author<input className="input mt-1" placeholder="Family name or full name" defaultValue={filters.author ?? ""} key={"a" + (filters.author ?? "")} onBlur={e => set("author", e.target.value.trim().slice(0, 80) || null)} /></label>
            <label className="mt-3 block text-xs text-mute">Institution<input className="input mt-1" placeholder="e.g. Max Planck" defaultValue={filters.institution ?? ""} key={"i" + (filters.institution ?? "")} onBlur={e => set("inst", e.target.value.trim().slice(0, 80) || null)} /></label>
            <label className="mt-3 flex items-center gap-2 text-silver"><input type="checkbox" checked={!!filters.openAccess} onChange={e => set("oa", e.target.checked ? "1" : null)} />Open access only</label>
            <fieldset className="mt-4"><legend className="text-xs text-mute">Discipline</legend>
              <div className="mt-2 flex flex-col gap-1">{discs.map((d, i) => <label key={d.slug} className="flex items-center gap-2 text-silver"><input type="checkbox" checked={selected.has(i)} onChange={() => toggleDisc(i)} /><span className="h-2 w-2 rounded-full" style={{ background: discColor(i) }} />{d.label}</label>)}</div>
            </fieldset>
            <button className="btn mt-4 w-full justify-center" type="button" onClick={() => setSp(q ? { q } : {})}>Clear filters</button>
          </aside>

          <section aria-live="polite" aria-busy={busy}>
            {err && <ErrorBox message={err} />}
            {!res && !err && !busy && <Callout title="Start with a question">Type a topic, an author, an institution or a DOI. Results are limited to the indexed sample, so a missing paper does not mean it does not exist. Try <a href="/search?q=gravitational+waves">gravitational waves</a>, <a href="/search?q=protein+structure+prediction">protein structure prediction</a> or <a href="/search?q=climate+model+uncertainty">climate model uncertainty</a>.</Callout>}
            {busy && !res && <Loading label="Searching" />}
            {res && <>
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm text-mute">
                <div><span className="mono text-bright">{fmt(res.total)}</span> result{res.total === 1 ? "" : "s"} · {res.effectiveMode} · {Math.round(res.elapsedMs)} ms</div>
                {res.queryTerms.length > 0 && <div className="text-xs">Terms: {res.queryTerms.map(t => <Tag key={t}>{t}</Tag>)}</div>}
              </div>
              {res.notice && <div className="mt-3"><Callout title="Note" tone="warn">{res.notice}</Callout></div>}
              {res.unknownTerms.length > 0 && <p className="mt-2 text-xs text-amber">Not found in the index: {res.unknownTerms.join(", ")}</p>}
              {res.total === 0 && <div className="mt-4"><Callout title="No results">Nothing in the indexed sample matches. Try fewer or broader terms, switch to "Match any", or remove filters.</Callout></div>}
              <ol className="mt-4 flex flex-col gap-3">{res.hits.map(h => <HitCard key={h.id} h={h} terms={res.queryTerms} />)}</ol>
              <Pager page={res.page} total={res.total} pageSize={res.pageSize} onPage={p => set("page", String(p))} />
            </>}
          </section>
        </div>
      </Page>
    </>
  );
}

function HitCard({ h, terms }: { h: Hit; terms: string[] }) {
  const [open, setOpen] = useState(false); const c = h.card; const w = h.why;
  return (
    <li className="panel p-4">
      <PaperLink c={c} />
      <div className="mt-1 text-sm text-silver">{authorLine(c.a, c.n)}</div>
      <PaperMeta c={c} />
      <p className="mt-2 text-sm leading-relaxed text-mute"><Highlight text={c.sn} terms={terms} /></p>
      <button className="mt-2 text-xs text-violet2 hover:underline" aria-expanded={open} onClick={() => setOpen(o => !o)}>{open ? "Hide" : "Why was this returned?"}</button>
      {open && (
        <div className="mt-2 rounded-lg border border-line bg-ink p-3 text-xs text-mute">
          <div className="flex flex-wrap gap-x-5 gap-y-1">
            {w.keywordScore !== null && <span>Keyword (BM25) <b className="mono text-silver">{w.keywordScore.toFixed(2)}</b>{w.keywordRank ? ` · rank ${w.keywordRank}` : ""}</span>}
            {w.semantic !== null && <span>LSA similarity <b className="mono text-silver">{w.semantic.toFixed(3)}</b>{w.semanticRank ? ` · rank ${w.semanticRank}` : ""}</span>}
            {w.fused !== null && <span>Fused score <b className="mono text-silver">{w.fused.toFixed(4)}</b></span>}
          </div>
          {w.terms.length > 0 && <table className="data mt-2"><thead><tr><th>Term</th><th>In title</th><th>In abstract</th><th>IDF</th><th>BM25</th></tr></thead>
            <tbody>{w.terms.map(t => <tr key={t.term}><td className="mono">{t.term}</td><td className="mono">{t.inTitle}</td><td className="mono">{t.inAbstract}</td><td className="mono">{t.idf.toFixed(2)}</td><td className="mono">{t.bm25.toFixed(2)}</td></tr>)}</tbody></table>}
          {w.notes.map((n, i) => <p key={i} className="mt-1">{n}</p>)}
        </div>
      )}
    </li>
  );
}

function Highlight({ text, terms }: { text: string; terms: string[] }) {
  const parts = useMemo(() => {
    const roots = terms.filter(t => t.length >= 3).map(t => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    if (!roots.length) return [text];
    const re = new RegExp(`\\b(${roots.join("|")})[a-z]*`, "gi");
    const out: (string | { m: string })[] = []; let last = 0; let m: RegExpExecArray | null;
    while ((m = re.exec(text))) { if (m.index > last) out.push(text.slice(last, m.index)); out.push({ m: m[0] }); last = m.index + m[0].length; if (m[0].length === 0) re.lastIndex++; }
    out.push(text.slice(last)); return out;
  }, [text, terms]);
  return <>{parts.map((p, i) => typeof p === "string" ? p : <mark key={i} className="hit">{p.m}</mark>)}</>;
}
