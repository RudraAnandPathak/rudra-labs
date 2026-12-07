import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useCorpus } from "../lib/CorpusContext";
import { loadConcepts } from "../lib/stats";
import { useAsync } from "../lib/data";
import Chart, { axis } from "../components/Chart";
import { Callout, ErrorBox, Loading, Page, PageHeader, PaperCard, SourceLine, Tag } from "../components/ui";
import { DISC_COLORS } from "../lib/colors";
import { compact, fmt } from "../lib/format";

export default function Concepts() { const { key } = useParams(); return key ? <ConceptPage k={key} /> : <ConceptIndex />; }

function ConceptIndex() {
  const corpus = useCorpus(); const s = useAsync(async () => corpus ? loadConcepts(corpus) : new Promise<never>(() => {}), [corpus]); const [q, setQ] = useState(""); const [disc, setDisc] = useState("");
  const shown = useMemo(() => s.status === "ready" ? s.data.concepts.filter(c => (!disc || c.discipline === disc) && (!q || (c.label + " " + c.note).toLowerCase().includes(q.toLowerCase()))) : [], [s, q, disc]);
  if (!corpus || s.status === "loading") return <Page><Loading /></Page>; if (s.status === "error") return <Page><ErrorBox message={s.error} retry={s.reload} /></Page>;
  const slugs = corpus.manifest.disciplines;
  return (<><PageHeader eyebrow="Concept explorer" title="Ideas, with the status of the evidence">
    Each concept page gives a plain summary, then says what is settled, what is still being worked out, and which papers in the index discuss it.</PageHeader>
    <Page><div className="flex flex-wrap gap-3"><input className="input max-w-xs" placeholder="Filter concepts" aria-label="Filter concepts" value={q} onChange={e => setQ(e.target.value)} />
      <select className="input !w-auto" aria-label="Discipline" value={disc} onChange={e => setDisc(e.target.value)}><option value="">All disciplines</option>{slugs.map(d => <option key={d.slug} value={d.slug}>{d.label}</option>)}</select></div>
      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{shown.map(c => { const di = slugs.findIndex(d => d.slug === c.discipline); return <Link key={c.key} to={`/concepts/${c.key}`} className="panel group p-5 hover:border-violet2 hover:no-underline">
        <div className="flex items-center gap-2 text-xs text-mute"><span className="h-2 w-2 rounded-full" style={{ background: DISC_COLORS[di] }} />{slugs[di]?.label}</div>
        <h2 className="mt-1 text-xl text-bright group-hover:text-cyan2">{c.label}</h2><p className="mt-2 text-xs text-violet2">{c.status}</p>
        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-mute">{c.wiki?.description ?? c.note}</p></Link>; })}
        {!shown.length && <p className="text-mute">No concepts match.</p>}</div></Page></>);
}

function ConceptPage({ k }: { k: string }) {
  const corpus = useCorpus();
  const s = useAsync(async () => {
    if (!corpus) return new Promise<never>(() => {}); const all = await loadConcepts(corpus); const c = all.concepts.find(x => x.key === k); if (!c) throw new Error("Unknown concept.");
    const r = await corpus.search({ q: c.query, mode: "hybrid", pageSize: 6, sort: "relevance" }); const labels = new Map(all.concepts.map(x => [x.label.toLowerCase(), x.key]));
    return { c, hits: r.hits.map(h => h.card), retrieved: all.retrieved, labels };
  }, [corpus, k]);
  if (!corpus || s.status === "loading") return <Page><Loading /></Page>; if (s.status === "error") return <Page><ErrorBox message={s.error} /><Link className="btn mt-4" to="/concepts">All concepts</Link></Page>;
  const { c, hits, retrieved, labels } = s.data; const di = corpus.manifest.disciplines.findIndex(d => d.slug === c.discipline); const oa = c.openalex;
  const years = oa ? Object.keys(oa.byYear).sort() : [];
  return (<><PageHeader eyebrow={`Concept · ${corpus.manifest.disciplines[di]?.label}`} title={c.label}><span className="text-violet2">{c.status}</span></PageHeader>
    <Page><div className="grid gap-6 lg:grid-cols-[1fr_340px]"><div className="flex flex-col gap-6">
      <section className="panel p-5"><h2 className="text-xl">Summary</h2>
        {c.wiki ? <><p className="mt-2 text-[15px] leading-relaxed text-silver">{c.wiki.extract}</p><p className="mt-2 text-xs text-dim">From Wikipedia, “{c.wiki.title}”, licensed <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a>{c.wiki.url && <> · <a href={c.wiki.url} target="_blank" rel="noopener noreferrer">read the full article</a></>}. Retrieved {retrieved}.</p></> : <p className="mt-2 text-sm text-mute">No external summary could be retrieved for this concept.</p>}</section>
      <section className="panel p-5"><h2 className="text-xl">What is settled and what is not</h2><p className="mt-2 text-[15px] leading-relaxed text-silver">{c.note}</p>
        <p className="mt-2 text-xs text-dim">This status line is NeuroScope's own short editorial summary. It is a pointer, not a ruling; check the sources and the papers below.</p></section>
      <section><h2 className="text-2xl">Papers in the index about this concept</h2><p className="mt-1 text-sm text-mute">Retrieved by searching “{c.query}”. Each paper is one study's claim.</p><div className="mt-3 grid gap-3">{hits.map(h => <PaperCard key={h.i} c={h} />)}</div><Link className="btn mt-4" to={`/search?q=${encodeURIComponent(c.query)}`}>See all results</Link></section></div>
      <aside className="flex flex-col gap-6">
        {oa && <section className="panel p-5"><h2 className="text-lg">In the literature</h2><p className="mt-2 text-sm text-mute"><b className="mono text-silver">{fmt(oa.works)}</b> works tagged “{oa.name}” in OpenAlex.</p>
          {years.length > 0 && <Chart ariaLabel="OpenAlex works per year for this concept" height={180} option={{ grid: { left: 44, top: 8, bottom: 24 }, xAxis: axis({ type: "category", data: years }), yAxis: axis({ type: "value", axisLabel: { color: "#8189ad", formatter: (v: number) => compact(v) } }), series: [{ type: "bar", data: years.map(y => oa.byYear[y]), itemStyle: { color: "#8b5cf6" } }] }} />}
          <SourceLine>Source: OpenAlex concept record {oa.id}, retrieved {retrieved}. Tags are assigned automatically and imperfectly; volume is attention, not validity.</SourceLine></section>}
        {oa && oa.related.length > 0 && <section className="panel p-5"><h2 className="text-lg">Related concepts</h2><div className="mt-3 flex flex-wrap gap-1.5">{oa.related.map(r => { const lk = labels.get(r.name.toLowerCase()); return lk ? <Link key={r.name} to={`/concepts/${lk}`} className="hover:no-underline"><Tag color="#22d3ee">{r.name}</Tag></Link> : <Link key={r.name} to={`/search?q=${encodeURIComponent(r.name)}`} className="hover:no-underline"><Tag>{r.name}</Tag></Link>; })}</div></section>}
        <Callout title="About evidence status">“Established” means widely replicated and built upon. “Active frontier” means useful results exist but key questions are open. Neither label applies to any single paper.</Callout></aside></div></Page></>);
}
