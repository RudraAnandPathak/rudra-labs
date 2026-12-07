import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useCorpus } from "../lib/CorpusContext";
import { loadCatalog, loadStats, loadValidation } from "../lib/stats";
import { useAsync } from "../lib/data";
import { Callout, ErrorBox, Loading, Page, PageHeader, SourceLine, Stat, Tag } from "../components/ui";
import { fmt, pct, doiUrl } from "../lib/format";
import { normalizeDoi } from "../lib/shared/search";

interface Live { found?: boolean; title?: string | null; year?: number | null; venue?: string | null; publisher?: string | null; citedByCount?: number | null; referenceCount?: number | null; authors?: string[]; error?: string; retrieved?: string }
interface LiveSearch { total?: number; results?: { openalexId: string; title: string; year: number | null; doi: string | null; citations: number; venue: string | null; authors: string[] }[]; error?: string }

export default function Observatory() {
  const corpus = useCorpus();
  const s = useAsync(async () => { if (!corpus) return new Promise<never>(() => {}); const [cat, val, st] = await Promise.all([loadCatalog(corpus), loadValidation(corpus), loadStats(corpus)]); return { cat, val, st }; }, [corpus]);
  if (!corpus || s.status === "loading") return <Page><Loading /></Page>; if (s.status === "error") return <Page><ErrorBox message={s.error} retry={s.reload} /></Page>;
  const { cat, val, st } = s.data; const cr = val.crossref, pm = val.pubmed;
  return (<><PageHeader eyebrow="Data observatory" title="Where the data comes from and how far to trust it">
    Sources, licences, retrieval dates, known gaps and the results of NeuroScope's own verification checks, all in one place.</PageHeader>
    <Page>
      <section aria-label="Sources"><h2 className="text-2xl">Sources</h2>
        <div className="mt-4 overflow-x-auto rounded-2xl border border-line scroll-thin"><table className="data min-w-[760px]"><thead><tr><th>Source</th><th>Role</th><th>Licence</th><th>Records</th><th>Status</th></tr></thead>
          <tbody>{cat.sources.map(x => <tr key={x.id}><td><a href={x.url} target="_blank" rel="noopener noreferrer" className="text-bright">{x.name}</a></td><td className="text-sm text-mute">{x.use}{x.reason && <div className="text-xs text-dim">{x.reason}</div>}</td><td className="text-xs text-mute">{x.licence}</td><td className="mono">{x.records !== undefined ? fmt(x.records) : "–"}</td><td><Tag color={x.status === "not used" ? "#8189ad" : x.status === "used" ? "#34d399" : "#22d3ee"}>{x.status}</Tag></td></tr>)}</tbody></table></div>
        <SourceLine>All data retrieved {cat.retrieved}. “Records” are raw records retrieved (before validation and de-duplication) or, for verification sources, the sample checked. The index itself holds the validated, de-duplicated count shown below.</SourceLine></section>

      <section className="mt-10" aria-label="Validation"><h2 className="text-2xl">Validation and quality checks</h2>
        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4"><Stat label="Retrieved" value={fmt(val.index.retrievedRaw)} note="raw records" /><Stat label="Passed validation" value={fmt(val.index.validated)} /><Stat label="Kept after dedupe" value={fmt(val.index.kept)} /><Stat label="Citation edges" value={fmt(val.graph.internalEdges)} note={`${val.graph.edgesViolatingTimeOrderOver1Year} run backwards >1 yr (${pct(val.graph.share, 2)})`} /></div>
        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <div className="panel p-5"><h3 className="text-lg">Independent spot checks</h3>
            <dl className="mt-3 grid grid-cols-[1fr_auto] gap-y-2 text-sm text-mute"><dt>Crossref: sampled records</dt><dd className="mono text-silver">{cr.sample}</dd><dt>Found by DOI</dt><dd className="mono text-silver">{cr.found} ({pct(cr.found / cr.sample, 1)})</dd><dt>Title matches</dt><dd className="mono text-silver">{cr.title_match}</dd><dt>Year matches</dt><dd className="mono text-silver">{cr.year_match}</dd>
              <dt>PubMed: sampled records</dt><dd className="mono text-silver">{pm.sample}</dd><dt>Found by PMID</dt><dd className="mono text-silver">{pm.found}</dd><dt>Title matches</dt><dd className="mono text-silver">{pm.title_match}</dd></dl>
            <p className="mt-3 text-xs leading-relaxed text-dim">{cr.not_found} sampled DOIs were not found in Crossref, which fits DOIs issued by other agencies (for example DataCite for arXiv). {pm.mismatches?.length ? `${pm.mismatches.length} PubMed titles differed in wording (similarity ${pm.mismatches.map(m => m.jaccard).join(", ")}).` : ""} Samples are random and small; they indicate quality, not guarantee it.</p></div>
          <div className="panel p-5"><h3 className="text-lg">What validation removed or noted</h3>
            <ul className="mt-3 flex flex-col gap-1.5 text-sm text-mute">{Object.entries(val.issues).map(([k, v]) => <li key={k} className="flex justify-between gap-3"><span>{k}</span><span className="mono text-silver">{fmt(v)}</span></li>)}</ul>
            <p className="mt-3 text-xs text-dim">{val.graph.explanation}</p></div></div></section>

      <section className="mt-10" aria-label="Completeness"><h2 className="text-2xl">Completeness of the index</h2>
        <div className="mt-4 grid gap-x-8 gap-y-3 md:grid-cols-2">{Object.entries(st.completeness).map(([k, v]) => <div key={k}><div className="flex justify-between text-sm"><span className="capitalize text-silver">{k === "doi" ? "DOI" : k.replace(/([A-Z])/g, " $1")}</span><span className="mono text-mute">{pct(v, 1)}</span></div><div className="mt-1 h-2 rounded bg-line"><div className="h-2 rounded bg-cyan" style={{ width: pct(v) }} /></div></div>)}</div>
        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">{Object.entries(st.strata).map(([k, v]) => <Stat key={k} label={`${k.replace("_", " ")} sample`} value={fmt(v)} />)}</div>
        <SourceLine>The index was assembled from stratified samples (top-cited, recent, other, and a supplementary pass) of open-access English-language works with abstracts. It is not a census of any field.</SourceLine></section>

      <LivePanel />
      <div className="mt-10"><Callout title="Data you can download">The static data behind this app is public: <a href="/data/catalog.json">catalog.json</a>, <a href="/data/validation-report.json">validation-report.json</a>, <a href="/data/stats.json">stats.json</a>, <a href="/data/manifest.json">manifest.json</a>. See <Link to="/methodology">Methodology</Link> for how they were produced.</Callout></div>
    </Page></>);
}

function LivePanel() {
  const corpus = useCorpus()!; const [q, setQ] = useState(""); const [busy, setBusy] = useState(false); const [doiRes, setDoiRes] = useState<(Live & { inIndex: number | null; doi: string }) | null>(null); const [sr, setSr] = useState<LiveSearch | null>(null);
  const run = async (e: FormEvent) => { e.preventDefault(); const t = q.trim(); if (t.length < 3) return; setBusy(true); setDoiRes(null); setSr(null);
    try { const doi = normalizeDoi(t);
      if (doi) { const idx = await corpus.byDoi(doi); const r = await fetch(`/api/live/doi?doi=${encodeURIComponent(doi)}`); const d = r.headers.get("content-type")?.includes("json") ? await r.json() as Live : { error: "The live lookup service is not available in this environment." }; setDoiRes({ ...d, inIndex: idx, doi }); }
      else { const r = await fetch(`/api/live/search?q=${encodeURIComponent(t)}`); setSr(r.headers.get("content-type")?.includes("json") ? await r.json() as LiveSearch : { error: "The live lookup service is not available in this environment." }); }
    } catch { setSr({ error: "The live lookup service did not respond." }); } finally { setBusy(false); } };
  return (<section className="mt-10" aria-label="Live lookup"><h2 className="text-2xl">Live lookup</h2><p className="mt-1 text-sm text-mute">Check a DOI against Crossref and the index, or search OpenAlex live for papers the index does not hold. Results are metadata only, fetched on demand through NeuroScope's server so no keys reach your browser.</p>
    <form onSubmit={run} className="mt-3 flex max-w-2xl gap-2"><label className="sr-only" htmlFor="live">DOI or search words</label><input id="live" className="input" value={q} maxLength={200} placeholder="A DOI (10.1038/nature14539) or search words" onChange={e => setQ(e.target.value)} /><button className="btn" disabled={busy || q.trim().length < 3}>{busy ? "Looking…" : "Look up"}</button></form>
    {doiRes && <div className="panel mt-4 max-w-3xl p-4 text-sm" role="status">{doiRes.error ? <span className="text-amber">{doiRes.error}</span> : <>
      <div className="text-silver">DOI <span className="mono">{doiRes.doi}</span>: {doiRes.found ? <b className="text-emerald-300">exists in Crossref</b> : <b className="text-amber">not found in Crossref</b>}</div>
      {doiRes.found && <><div className="mt-1 font-serif text-lg text-bright">{doiRes.title}</div><div className="text-xs text-mute">{doiRes.authors?.join(", ")} · {doiRes.year} · {doiRes.venue ?? "venue n/a"} · {doiRes.publisher}</div><div className="text-xs text-dim">Crossref cited-by: {doiRes.citedByCount ?? "n/a"} · references: {doiRes.referenceCount ?? "n/a"}</div></>}
      <div className="mt-2 text-xs">{doiRes.inIndex !== null ? <Link to={`/paper/${doiRes.inIndex}`}>Open this paper in the index →</Link> : <span className="text-dim">Not in the NeuroScope index.</span>} <a href={doiUrl(doiRes.doi)!} target="_blank" rel="noopener noreferrer" className="ml-3">doi.org ↗</a></div></>}</div>}
    {sr && <div className="mt-4 max-w-3xl" role="status">{sr.error ? <p className="text-sm text-amber">{sr.error}</p> : <><p className="text-xs text-dim">{fmt(sr.total ?? 0)} results from OpenAlex (live). Showing the first {sr.results?.length}.</p><ul className="mt-2 flex flex-col gap-2">{sr.results?.map(r => <li key={r.openalexId} className="panel p-3 text-sm"><div className="font-serif text-[15px] text-bright">{r.title}</div><div className="text-xs text-mute">{r.authors.slice(0, 4).join(", ")} · {r.year ?? "n.d."} · {r.venue ?? "venue n/a"} · {fmt(r.citations)} citations{r.doi && <> · <a href={doiUrl(r.doi)!} target="_blank" rel="noopener noreferrer">DOI ↗</a></>}</div></li>)}</ul></>}</div>}
  </section>);
}
