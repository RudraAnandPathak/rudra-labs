import { Link, useParams } from "react-router-dom";
import { useCorpus } from "../lib/CorpusContext";
import { loadGlobal, loadGlobalDisc, loadStats } from "../lib/stats";
import { useAsync } from "../lib/data";
import type { Cluster } from "../lib/shared/types";
import Chart, { axis } from "../components/Chart";
import { Callout, ErrorBox, Loading, Page, PageHeader, PaperCard, SourceLine, Stat } from "../components/ui";
import { DISC_COLORS } from "../lib/colors";
import { compact, fmt } from "../lib/format";

export default function Fields() {
  const { slug } = useParams(); return slug ? <FieldPage slug={slug} /> : <FieldIndex />;
}

function FieldIndex() {
  const corpus = useCorpus();
  const s = useAsync(async () => { if (!corpus) return new Promise<never>(() => {}); const [st, gl] = await Promise.all([loadStats(corpus), loadGlobal(corpus)]); return { st, gl }; }, [corpus]);
  if (!corpus || s.status === "loading") return <Page><Loading /></Page>;
  if (s.status === "error") return <Page><ErrorBox message={s.error} retry={s.reload} /></Page>;
  const { st, gl } = s.data; const y = gl.years;
  return (<>
    <PageHeader eyebrow="Research field intelligence" title="Thirteen disciplines, classified in the open">
      Every paper is assigned one primary discipline by a published rule applied to OpenAlex's own topic hierarchy. Nothing is classified by hidden judgement, and the rule for each field is shown below.
    </PageHeader>
    <Page>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{corpus.manifest.disciplines.map((d, i) => {
        const v = gl.yearly[d.slug]; const last = v?.[String(y.at(-1))] ?? 0; const first = v?.[String(y[0])] ?? 0;
        return <Link key={d.slug} to={`/fields/${d.slug}`} className="panel group p-5 hover:border-violet2 hover:no-underline">
          <div className="flex items-center gap-2"><span className="h-3 w-3 rounded-full" style={{ background: DISC_COLORS[i] }} /><h2 className="text-xl text-bright group-hover:text-cyan2">{d.label}</h2></div>
          <p className="mt-2 text-xs leading-relaxed text-mute">Rule: {d.rule}</p>
          <dl className="mt-3 grid grid-cols-3 gap-2 text-center"><div><dd className="mono text-lg text-bright">{fmt(st.byDiscipline[d.slug] ?? 0)}</dd><dt className="text-[11px] text-mute">in index</dt></div>
            <div><dd className="mono text-lg text-bright">{compact(last)}</dd><dt className="text-[11px] text-mute">global {y.at(-1)}</dt></div><div><dd className="mono text-lg text-bright">{first ? (last / first).toFixed(2) + "×" : "n/a"}</dd><dt className="text-[11px] text-mute">vs {y[0]}</dt></div></dl></Link>; })}</div>
      <div className="mt-8"><Callout title="Limits of the classification">Each paper has exactly one primary discipline, so interdisciplinary work is counted once, in the field of its main topic. The rule can place a paper somewhere a specialist would not: for example, a statistics method used mainly in psychology is classed under Mathematics because its OpenAlex topic sits in a statistics subfield. Field boundaries differ between databases, so numbers will not match other sources.</Callout></div>
      <SourceLine>Global counts: OpenAlex, retrieved {gl.retrieved}. Index counts: NeuroScope sample, roughly equal per field by design.</SourceLine>
    </Page></>);
}

function FieldPage({ slug }: { slug: string }) {
  const corpus = useCorpus();
  const s = useAsync(async () => {
    if (!corpus) return new Promise<never>(() => {}); const di = corpus.manifest.disciplines.findIndex(d => d.slug === slug); if (di < 0) throw new Error("Unknown discipline.");
    const [st, gl, gd, cl] = await Promise.all([loadStats(corpus), loadGlobal(corpus), loadGlobalDisc(corpus, slug), corpus.json<Cluster[]>("/data/map/clusters.json")]);
    const a = corpus.attrs; const ids: number[] = []; for (let i = 0; i < corpus.n; i++) if (a.disc[i] === di) ids.push(i);
    const top = ids.sort((x, y) => (a.cites[y] ?? 0) - (a.cites[x] ?? 0)).slice(0, 6); const recent = [...ids].sort((x, y) => a.year[y] - a.year[x] || (a.cites[y] ?? 0) - (a.cites[x] ?? 0)).slice(0, 4);
    const cards = await corpus.cards([...top, ...recent]);
    return { di, st, gl, gd, clusters: cl.filter(c => c.discipline === di).sort((x, y) => y.size - x.size), top: top.map(i => cards.get(i)!), recent: recent.map(i => cards.get(i)!) };
  }, [corpus, slug]);
  if (!corpus || s.status === "loading") return <Page><Loading /></Page>;
  if (s.status === "error") return <Page><ErrorBox message={s.error} /><Link className="btn mt-4" to="/fields">All fields</Link></Page>;
  const { di, st, gl, gd, clusters, top, recent } = s.data; const d = corpus.manifest.disciplines[di]; const years = gl.years;
  const ts = gd.topics.map(t => ({ ...t, recent: t.counts.slice(-3).reduce((a, b) => a + b, 0) / 3 })).sort((a, b) => b.recent - a.recent).slice(0, 12);
  const row = st.crossCitations[di] ?? []; const labels = corpus.manifest.disciplines.map(x => x.label);
  return (<>
    <PageHeader eyebrow="Field intelligence" title={d.label}><span className="text-mute">Classification rule: {d.rule}.</span></PageHeader>
    <Page>
      <section className="grid grid-cols-2 gap-3 md:grid-cols-4"><Stat label="In index" value={fmt(st.byDiscipline[slug] ?? 0)} /><Stat label={`Global ${years.at(-1)}`} value={compact(gl.yearly[slug]?.[String(years.at(-1))] ?? 0)} note="OpenAlex works" /><Stat label="Topic clusters" value={clusters.length} note="in the index" /><Stat label="Tracked topics" value={gd.topics.length} note="with yearly counts" /></section>
      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <section className="panel p-5"><h2 className="text-xl">Global output, {years[0]}–{years.at(-1)}</h2>
          <Chart ariaLabel={`Global works per year in ${d.label}`} height={260} option={{ grid: { top: 12 }, xAxis: axis({ type: "category", data: years.map(String) }), yAxis: axis({ type: "value", axisLabel: { color: "#8189ad", formatter: (v: number) => compact(v) } }), series: [{ type: "line", areaStyle: { opacity: 0.15 }, symbol: "none", lineStyle: { width: 2, color: DISC_COLORS[di] }, itemStyle: { color: DISC_COLORS[di] }, data: years.map(y => gl.yearly[slug]?.[String(y)] ?? 0) }] }} />
          <SourceLine>Source: OpenAlex, retrieved {gl.retrieved}. Global totals, not the index.</SourceLine></section>
        <section className="panel p-5"><h2 className="text-xl">Largest topics (recent yearly average)</h2>
          <Chart ariaLabel="Largest topics by recent yearly output" height={300} option={{ grid: { left: 230, right: 20, top: 6 }, tooltip: { trigger: "axis", axisPointer: { type: "shadow" } }, xAxis: axis({ type: "value", axisLabel: { color: "#8189ad", formatter: (v: number) => compact(v) } }), yAxis: axis({ type: "category", inverse: true, data: ts.map(t => t.name.length > 36 ? t.name.slice(0, 34) + "…" : t.name) }), series: [{ type: "bar", data: ts.map(t => Math.round(t.recent)), itemStyle: { color: DISC_COLORS[di] } }] }} />
          <p className="text-xs text-mute"><Link to={`/trends?field=${slug}`}>See which topics are growing or declining →</Link></p></section>
      </div>
      <section className="panel mt-5 p-5"><h2 className="text-xl">Themes found in the index</h2><p className="mt-1 text-sm text-mute">Groups of papers that use similar vocabulary (k-means on the LSA vectors). The listed words are the most distinctive terms for each group; the group name is not a curated label.</p>
        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">{clusters.slice(0, 12).map(c => <Link key={c.id} to={`/search?q=${encodeURIComponent(c.terms.slice(0, 3).join(" "))}&mode=semantic&disc=${di}`} className="rounded-xl border border-line p-3 hover:border-violet2 hover:no-underline"><div className="text-sm text-bright">{c.terms.slice(0, 4).join(" · ")}</div><div className="mt-1 text-xs text-mute">{c.size} papers · median year {c.medianYear} · {Math.round(c.recentShare * 100)}% from 2023 on</div></Link>)}</div></section>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section className="panel p-5"><h2 className="text-xl">Most active institutions (global)</h2><ol className="mt-3 flex flex-col gap-1.5 text-sm">{gd.institutions.slice(0, 10).map((i, k) => <li key={i.id} className="flex justify-between gap-3"><span className="text-silver">{k + 1}. {i.name}</span><span className="mono text-mute">{fmt(i.works)}</span></li>)}</ol><SourceLine>Source: OpenAlex works {years[0]}-{years.at(-1)} with an author affiliation. Counts reflect output volume, not quality.</SourceLine></section>
        <section className="panel p-5"><h2 className="text-xl">Citations to other fields (index)</h2><ol className="mt-3 flex flex-col gap-1.5 text-sm">{row.map((v, j) => ({ v, j })).filter(x => x.j !== di).sort((a, b) => b.v - a.v).slice(0, 8).map(x => <li key={x.j} className="flex justify-between gap-3"><span className="text-silver">{labels[x.j]}</span><span className="mono text-mute">{fmt(x.v)}</span></li>)}</ol><SourceLine>Source: NeuroScope index. Citation links from {d.label} works to works in each other field.</SourceLine></section>
      </div>
      <h2 className="mt-10 text-2xl">Most-cited in the index</h2><div className="mt-3 grid gap-3 md:grid-cols-2">{top.map(c => <PaperCard key={c.i} c={c} />)}</div>
      <h2 className="mt-8 text-2xl">Recent in the index</h2><div className="mt-3 grid gap-3 md:grid-cols-2">{recent.map(c => <PaperCard key={c.i} c={c} />)}</div>
    </Page></>);
}
