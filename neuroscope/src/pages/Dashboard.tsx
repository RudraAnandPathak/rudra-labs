import { Link } from "react-router-dom";
import { useCorpus } from "../lib/CorpusContext";
import { loadGlobal, loadStats } from "../lib/stats";
import { useAsync } from "../lib/data";
import Chart, { axis } from "../components/Chart";
import { Callout, ErrorBox, Loading, Page, PageHeader, PaperCard, SourceLine, Stat } from "../components/ui";
import { DISC_COLORS } from "../lib/colors";
import { compact, fmt, pct } from "../lib/format";
import type { Card } from "../lib/shared/types";

export default function Dashboard() {
  const corpus = useCorpus();
  const s = useAsync(async () => {
    if (!corpus) return null; const [st, gl] = await Promise.all([loadStats(corpus), loadGlobal(corpus)]);
    const top = [...(await corpus.cards(st.topCited)).values()].sort((a, b) => (b.c ?? 0) - (a.c ?? 0)).slice(0, 6);
    return { st, gl, top };
  }, [corpus]);
  if (!corpus || s.status === "loading") return <Page><Loading label="Loading dashboard" /></Page>;
  if (s.status === "error" || !s.data) return <Page><ErrorBox message={s.status === "error" ? s.error : "No data"} retry={s.status === "error" ? s.reload : undefined} /></Page>;
  const { st, gl, top } = s.data; const m = corpus.manifest; const labels = m.disciplines.map(d => d.label);
  const years = Array.from({ length: 2026 - 1990 }, (_, i) => 1990 + i);
  const byYear = m.disciplines.map((d, i) => ({ name: d.label, type: "bar", stack: "t", itemStyle: { color: DISC_COLORS[i] }, data: years.map(y => st.byYear[d.slug]?.[String(y)] ?? 0), barCategoryGap: "10%" }));
  const g0 = gl.years;
  const glob = m.disciplines.map((d, i) => ({ name: d.label, type: "line", smooth: false, symbol: "none", lineStyle: { width: 2, color: DISC_COLORS[i] }, itemStyle: { color: DISC_COLORS[i] }, data: g0.map(y => gl.yearly[d.slug]?.[String(y)] ?? null) }));
  const cc = st.crossCitations; const heat: [number, number, number][] = []; cc.forEach((row, a) => row.forEach((v, b) => heat.push([b, a, v])));
  const comp = Object.entries(st.completeness).filter(([k]) => ["doi", "abstract", "authors", "institutions", "venue", "keywords", "topics", "licence"].includes(k));

  return (
    <>
      <PageHeader eyebrow="Global research dashboard" title="What is in the index, and what is not">
        Every figure on this page is either a count from NeuroScope's own index or a count from OpenAlex's global database. They are labelled separately and are never mixed.
      </PageHeader>
      <Page>
        <section aria-label="Index totals" className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
          <Stat label="Works indexed" value={fmt(st.works)} /><Stat label="Disciplines" value={m.disciplines.length} /><Stat label="Citation links" value={fmt(st.graph.internalEdges)} note="between indexed works" />
          <Stat label="Authors" value={compact(m.counts.authors)} /><Stat label="Institutions" value={compact(m.counts.institutions)} /><Stat label="Data retrieved" value={<span className="text-2xl">{m.retrieved}</span>} note="date of retrieval" />
        </section>
        <div className="mt-4"><Callout title="Read this first" tone="warn">The index is a stratified sample: for each chosen topic it holds highly cited, recent and other open-access English works with abstracts. Counts of papers per year or per field here describe the sample, not the world. For real global volumes see the OpenAlex chart below and the Trends page.</Callout></div>

        <div className="mt-8 grid gap-5 lg:grid-cols-2">
          <section className="panel p-5"><h2 className="text-xl">Index composition by discipline</h2>
            <Chart ariaLabel="Bar chart of indexed works per discipline" height={340} option={{ grid: { left: 150, right: 20, top: 10, bottom: 24 }, tooltip: { trigger: "axis", axisPointer: { type: "shadow" } }, xAxis: axis({ type: "value" }), yAxis: axis({ type: "category", data: labels, inverse: true }), series: [{ type: "bar", data: m.disciplines.map((d, i) => ({ value: st.byDiscipline[d.slug] ?? 0, itemStyle: { color: DISC_COLORS[i] } })) }] }} />
            <SourceLine>Source: NeuroScope index, built {m.retrieved}. Roughly equal per-discipline sampling by design, so bar lengths do not show how large each field is.</SourceLine></section>
          <section className="panel p-5"><h2 className="text-xl">Where records come from</h2>
            <div className="mt-4 flex flex-col gap-4">{Object.entries(st.bySource).map(([k, v]) => <div key={k}><div className="flex justify-between text-sm"><span className="text-silver">{{ openalex: "OpenAlex", arxiv: "arXiv", europepmc: "Europe PMC" }[k] ?? k}</span><span className="mono text-mute">{fmt(v)} · {pct(v / st.works, 1)}</span></div><div className="mt-1 h-2 rounded bg-line"><div className="h-2 rounded bg-violet" style={{ width: pct(v / st.works) }} /></div></div>)}</div>
            <div className="mt-5 grid grid-cols-3 gap-3 text-center">{Object.entries(st.byType).map(([k, v]) => <div key={k} className="rounded-lg border border-line p-3"><div className="mono text-xl text-bright">{fmt(v)}</div><div className="text-xs capitalize text-mute">{k}</div></div>)}</div>
            <SourceLine>Source: NeuroScope index. Records found in more than one source were merged and attributed to the highest-priority provider (OpenAlex, then Europe PMC, then arXiv).</SourceLine></section>
        </div>

        <section className="panel mt-5 p-5"><h2 className="text-xl">Indexed works by publication year</h2>
          <Chart ariaLabel="Stacked bar chart of indexed works by publication year and discipline" height={320} option={{ legend: { type: "scroll", data: labels }, tooltip: { trigger: "axis", axisPointer: { type: "shadow" } }, grid: { top: 60 }, xAxis: axis({ type: "category", data: years.map(String) }), yAxis: axis({ type: "value" }), series: byYear }} />
          <SourceLine>Source: NeuroScope index. This shows the composition of the sample, which over-represents highly cited older papers and recent papers by design. It is not a trend in publishing volume.</SourceLine></section>

        <section className="panel mt-5 p-5"><h2 className="text-xl">Global publication volume by discipline, 2010–2025</h2>
          <Chart ariaLabel="Line chart of global OpenAlex works per year by discipline" height={340} option={{ legend: { type: "scroll", data: labels }, grid: { top: 60 }, xAxis: axis({ type: "category", data: g0.map(String) }), yAxis: axis({ type: "value", axisLabel: { color: "#8189ad", formatter: (v: number) => compact(v) } }), series: glob }} />
          <SourceLine>Source: OpenAlex group-by counts (works of types {gl.workTypes.replace(/\|/g, ", ")}), retrieved {gl.retrieved}. These are global totals from OpenAlex, not the NeuroScope index. Disciplines are defined by the rules on the Methodology page and can overlap with how other databases draw field boundaries. A rise in volume reflects more publications and broader indexing, not necessarily more discovery.</SourceLine></section>

        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <section className="panel p-5"><h2 className="text-xl">Most represented institutions</h2>
            <Chart ariaLabel="Bar chart of institutions with most indexed works" height={420} option={{ grid: { left: 210, right: 20, top: 10, bottom: 24 }, tooltip: { trigger: "axis", axisPointer: { type: "shadow" } }, xAxis: axis({ type: "value" }), yAxis: axis({ type: "category", inverse: true, data: st.topInstitutions.slice(0, 15).map(i => i.name.length > 32 ? i.name.slice(0, 30) + "…" : i.name) }), series: [{ type: "bar", itemStyle: { color: "#22d3ee" }, data: st.topInstitutions.slice(0, 15).map(i => i.works) }] }} />
            <SourceLine>Source: NeuroScope index (works with an institution recorded: {pct(st.completeness.institutions, 0)}). Reflects the sample and provider affiliation data, not institutional quality.</SourceLine></section>
          <section className="panel p-5"><h2 className="text-xl">Citations between disciplines (in index)</h2>
            <Chart ariaLabel="Heatmap of citations from each discipline (rows) to each discipline (columns) within the index" height={420} option={{ tooltip: { trigger: "item", formatter: (p: { value: number[] }) => `${labels[p.value[1]]} → ${labels[p.value[0]]}: ${fmt(p.value[2])}` }, grid: { left: 130, right: 14, top: 8, bottom: 110 }, xAxis: axis({ type: "category", data: labels, axisLabel: { rotate: 45, color: "#8189ad", fontSize: 10 }, splitLine: { show: false } }), yAxis: axis({ type: "category", data: labels, inverse: true, axisLabel: { color: "#8189ad", fontSize: 10 }, splitLine: { show: false } }), visualMap: { min: 0, max: Math.max(...heat.filter(h => h[0] !== h[1]).map(h => h[2]), 1), show: false, inRange: { color: ["#0d1128", "#5b3ee6", "#22d3ee"] } }, series: [{ type: "heatmap", data: heat.map(h => ({ value: h, itemStyle: h[0] === h[1] ? { color: "#1a2050" } : undefined })), itemStyle: { borderColor: "#050712", borderWidth: 1 } }] }} />
            <SourceLine>Source: NeuroScope index. Rows cite columns; the diagonal (same field) is dimmed so cross-field links are visible. Only links between indexed works are counted.</SourceLine></section>
        </div>

        <section className="panel mt-5 p-5"><h2 className="text-xl">How complete is the data?</h2>
          <div className="mt-4 grid gap-x-8 gap-y-3 md:grid-cols-2">{comp.map(([k, v]) => <div key={k}><div className="flex justify-between text-sm"><span className="capitalize text-silver">{k === "doi" ? "DOI" : k}</span><span className="mono text-mute">{pct(v, 1)}</span></div><div className="mt-1 h-2 rounded bg-line"><div className="h-2 rounded bg-cyan" style={{ width: pct(v) }} /></div></div>)}</div>
          <p className="mt-3 text-xs text-dim">Provider-reported citation counts exist for {pct(st.citationCoverage.citedByCount, 0)} of works; {pct(st.citationCoverage.referenceList, 0)} have a reference list; {pct(st.citationCoverage.linkedReferences, 0)} link to at least one other indexed work. Details and verification checks are on the <Link to="/observatory">Data Observatory</Link>.</p></section>

        <h2 className="mt-10 text-2xl">Most-cited works in the index</h2>
        <p className="mt-1 text-sm text-mute">Highly cited means widely noticed. It does not mean correct, and older papers have had longer to accumulate citations.</p>
        <div className="mt-4 grid gap-3 md:grid-cols-2">{top.map((c: Card) => <PaperCard key={c.i} c={c} />)}</div>
      </Page>
    </>
  );
}
