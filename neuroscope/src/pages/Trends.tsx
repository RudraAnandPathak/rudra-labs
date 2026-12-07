import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useCorpus } from "../lib/CorpusContext";
import { loadGlobal, loadGlobalDisc } from "../lib/stats";
import { useAsync } from "../lib/data";
import { DEFAULT_TREND, classifyTrend, connectionChange, fmtP, type TrendClass, type TrendResult } from "../lib/shared/trends";
import Chart, { axis } from "../components/Chart";
import { Callout, ErrorBox, Loading, Page, PageHeader, SourceLine, Tabs } from "../components/ui";
import { DISC_COLORS } from "../lib/colors";
import { compact, download, fmt } from "../lib/format";

const CLASSES: TrendClass[] = ["rapid growth", "growing", "stable", "declining", "too small to classify"];
const TONE: Record<string, string> = { "rapid growth": "#34d399", growing: "#86efac", stable: "#8189ad", declining: "#fb7185", "too small to classify": "#5a6290", "insufficient data": "#5a6290" };
type Row = TrendResult & { emerging: boolean };

export default function Trends() {
  const corpus = useCorpus(); const [sp, setSp] = useSearchParams();
  const slug = sp.get("field") ?? "physics"; const [filter, setFilter] = useState<TrendClass | "all" | "emerging">("all"); const [sel, setSel] = useState<string | null>(null);
  const [tab, setTab] = useState<"topics" | "keywords" | "links">("topics");
  const d = useAsync(async () => {
    if (!corpus) return new Promise<never>(() => {}); const [gl, disc] = await Promise.all([loadGlobal(corpus), loadGlobalDisc(corpus, slug)]);
    const years = gl.years; const totals = years.map(y => gl.yearly[slug]?.[String(y)] ?? 0);
    const rows: Row[] = disc.topics.map(t => { const r = classifyTrend(t.id, t.name, years, t.counts, totals, DEFAULT_TREND); return { ...r, emerging: r.label === "rapid growth" && r.ratio !== null && r.ratio >= 3 }; });
    return { gl, disc, rows, totals, years };
  }, [corpus, slug]);

  const shown = useMemo(() => { if (d.status !== "ready") return []; return d.data.rows.filter(r => filter === "all" ? true : filter === "emerging" ? r.emerging : r.label === filter).sort((a, b) => (b.shareRatio ?? 0) - (a.shareRatio ?? 0)); }, [d, filter]);
  if (!corpus) return <Page><Loading label="Loading" /></Page>;
  const m = corpus.manifest; const di = m.disciplines.findIndex(x => x.slug === slug);
  const disc = m.disciplines[di];
  const selected = d.status === "ready" ? d.data.rows.find(r => r.id === sel) ?? shown[0] : undefined;

  return (
    <>
      <PageHeader eyebrow="Scientific trend detection" title="What is growing, shrinking and holding steady">
        Computed from OpenAlex's global yearly counts for each topic, not from the NeuroScope sample. A topic's change is measured as its <i>share</i> of its discipline's output, so general growth in publishing is not mistaken for a trend.
      </PageHeader>
      <Page>
        <div className="flex flex-wrap items-center gap-3">
          <label className="text-sm text-mute">Discipline <select className="input !ml-2 !w-auto" value={slug} onChange={e => { setSp({ field: e.target.value }); setSel(null); }}>{m.disciplines.map(x => <option key={x.slug} value={x.slug}>{x.label}</option>)}</select></label>
          <Tabs label="Trend view" value={tab} onChange={setTab} tabs={[{ id: "topics", label: "Topics" }, { id: "keywords", label: "Rising keywords" }, { id: "links", label: "Field connections" }]} />
        </div>
        <div className="mt-4"><Callout title="What these labels mean" tone="warn">A rising publication count means more papers are being written on a topic. It does not mean a breakthrough, a consensus, or that the work is correct. "Emerging" here is a statistical description only: share up significantly and the yearly count at least tripled.</Callout></div>

        {d.status === "loading" && <Loading label="Running trend analysis" />}
        {d.status === "error" && <ErrorBox message={d.error} retry={d.reload} />}
        {d.status === "ready" && tab === "topics" && <>
          <section className="mt-6" aria-label="Trend summary"><div className="flex flex-wrap gap-2">
            {(["all", "emerging", ...CLASSES] as const).map(c => { const n = c === "all" ? d.data.rows.length : c === "emerging" ? d.data.rows.filter(r => r.emerging).length : d.data.rows.filter(r => r.label === c).length;
              return <button key={c} className={`chip ${filter === c ? "chip-on" : ""}`} aria-pressed={filter === c} onClick={() => setFilter(c)}>{c === "all" ? "All" : c} <span className="mono text-dim">{n}</span></button>; })}
            <button className="btn ml-auto" onClick={() => download(`neuroscope-trends-${slug}.csv`, ["topic,label,share_ratio,count_ratio,mann_kendall_p,recent_per_year", ...d.data.rows.map(r => `"${r.name.replace(/"/g, '""')}",${r.emerging ? "emerging" : r.label},${r.shareRatio?.toFixed(3) ?? ""},${r.ratio?.toFixed(3) ?? ""},${r.p.toFixed(4)},${Math.round(r.recent)}`)].join("\n"), "text/csv")}>Export CSV</button></div></section>
          <div className="mt-4 grid gap-5 lg:grid-cols-[1.1fr_1fr]">
            <section className="panel overflow-hidden"><div className="max-h-[640px] overflow-auto scroll-thin"><table className="data"><thead className="sticky top-0 bg-panel"><tr><th>Topic</th><th>Label</th><th>Share ×</th><th>Count ×</th><th>Recent / yr</th></tr></thead>
              <tbody>{shown.map(r => <tr key={r.id} className={`cursor-pointer hover:bg-panel2 ${selected?.id === r.id ? "bg-panel2" : ""}`} onClick={() => setSel(r.id)} tabIndex={0} onKeyDown={e => e.key === "Enter" && setSel(r.id)} aria-selected={selected?.id === r.id}>
                <td className="text-bright">{r.name}</td><td><span style={{ color: TONE[r.label] }}>{r.emerging ? "emerging" : r.label}</span></td><td className="mono">{r.shareRatio?.toFixed(2) ?? "n/a"}</td><td className="mono">{r.ratio?.toFixed(2) ?? "n/a"}</td><td className="mono">{compact(Math.round(r.recent))}</td></tr>)}
                {!shown.length && <tr><td colSpan={5} className="text-mute">No topics in this category.</td></tr>}</tbody></table></div></section>
            <section className="panel p-5 lg:sticky lg:top-20 lg:h-fit">{selected ? <>
              <h2 className="text-xl">{selected.name}</h2>
              <p className="mt-1 text-sm"><span style={{ color: TONE[selected.label] }}>{selected.emerging ? "emerging" : selected.label}</span> <span className="text-mute">· {selected.reason}</span></p>
              <Chart ariaLabel={`Yearly works and share of ${disc?.label} for ${selected.name}`} height={280} option={{ legend: { data: ["Works per year", `Share of ${disc?.label}`] }, grid: { top: 56, right: 56 }, xAxis: axis({ type: "category", data: d.data.years.map(String) }),
                yAxis: [axis({ type: "value", axisLabel: { color: "#8189ad", formatter: (v: number) => compact(v) } }), axis({ type: "value", splitLine: { show: false }, axisLabel: { color: "#22d3ee", formatter: (v: number) => (v * 100).toFixed(1) + "%" } })],
                series: [{ name: "Works per year", type: "bar", data: selected.counts, itemStyle: { color: "#5b3ee6" } }, { name: `Share of ${disc?.label}`, type: "line", yAxisIndex: 1, data: selected.shares, symbol: "circle", symbolSize: 5, lineStyle: { color: "#22d3ee", width: 2 }, itemStyle: { color: "#22d3ee" } }] }} />
              <dl className="mt-3 grid grid-cols-2 gap-2 text-xs text-mute"><dt>Theil–Sen slope of share</dt><dd className="mono text-silver">{selected.slopeSharePP.toFixed(3)} pp / yr</dd><dt>Mann–Kendall τ, p</dt><dd className="mono text-silver">{selected.tau.toFixed(2)}, {fmtP(selected.p)}</dd><dt>Compound growth (counts)</dt><dd className="mono text-silver">{selected.cagrCount === null ? "n/a" : (selected.cagrCount * 100).toFixed(1) + "% / yr"}</dd></dl>
              <p className="mt-3 text-xs"><Link to={`/search?q=${encodeURIComponent(selected.name)}`}>Search indexed papers on this topic</Link></p>
              <SourceLine>Source: OpenAlex works per topic per year, 2010–{d.data.years.at(-1)}, retrieved {d.data.gl.retrieved}. Topic labels come from OpenAlex's own classifier. Share is the topic's count divided by the discipline's total for the year, where a work can belong to several topics.</SourceLine></> : <p className="text-mute">Select a topic.</p>}</section>
          </div></>}

        {d.status === "ready" && tab === "keywords" && <section className="mt-6"><KeywordPanel data={d.data.disc.keywords} label={disc?.label ?? ""} retrieved={d.data.gl.retrieved} /></section>}
        {d.status === "ready" && tab === "links" && <section className="mt-6"><LinksPanel gl={d.data.gl} slug={slug} labels={m.disciplines.map(x => x.label)} slugs={m.disciplines.map(x => x.slug)} /></section>}
      </Page>
    </>
  );
}

function KeywordPanel({ data, label, retrieved }: { data: { id: string; name: string; early: number; late: number }[]; label: string; retrieved: string }) {
  const rows = data.filter(k => k.early + k.late >= 1000 && k.early > 0).map(k => ({ ...k, ratio: k.late / k.early })).sort((a, b) => b.ratio - a.ratio);
  return (<div className="panel p-5"><h2 className="text-xl">Keywords with rising use in {label}</h2>
    <p className="mt-1 text-sm text-mute">Number of OpenAlex works in this discipline carrying each keyword: 2016–2020 compared with 2021–2025 (both five-year periods). Rising use is a volume change only.</p>
    <Chart ariaLabel="Bar chart of keyword growth ratios" height={Math.max(260, Math.min(rows.length, 15) * 26 + 40)} option={{ grid: { left: 220, right: 30, top: 10 }, tooltip: { trigger: "axis", axisPointer: { type: "shadow" } }, xAxis: axis({ type: "value", name: "late ÷ early", nameTextStyle: { color: "#8189ad" } }), yAxis: axis({ type: "category", inverse: true, data: rows.slice(0, 15).map(r => r.name) }), series: [{ type: "bar", data: rows.slice(0, 15).map(r => +r.ratio.toFixed(2)), itemStyle: { color: "#22d3ee" } }] }} />
    <div className="mt-3 overflow-auto"><table className="data"><thead><tr><th>Keyword</th><th>2016–2020</th><th>2021–2025</th><th>Ratio</th></tr></thead><tbody>{rows.slice(0, 30).map(r => <tr key={r.id}><td className="text-bright"><Link to={`/search?q=${encodeURIComponent(r.name)}`}>{r.name}</Link></td><td className="mono">{fmt(r.early)}</td><td className="mono">{fmt(r.late)}</td><td className="mono">{r.ratio.toFixed(2)}×</td></tr>)}</tbody></table></div>
    <SourceLine>Source: OpenAlex keyword counts within the discipline, retrieved {retrieved}. Only keywords with at least 1,000 works across both periods are listed; keywords come from OpenAlex's own assignment.</SourceLine></div>);
}

function LinksPanel({ gl, slug, labels, slugs }: { gl: Awaited<ReturnType<typeof loadGlobal>>; slug: string; labels: string[]; slugs: string[] }) {
  const rows = slugs.filter(s => s !== slug).map(s => { const key = `${slug}>${s}`; const c = gl.pairs[key]; if (!c) return null; const r = connectionChange(c, gl.yearly[slug] ?? {}, [2010, 2014], [2021, 2025]); return { s, label: labels[slugs.indexOf(s)], ...r }; }).filter(Boolean) as { s: string; label: string; earlyShare: number; lateShare: number; ratio: number | null; ppChange: number }[];
  rows.sort((a, b) => b.ppChange - a.ppChange); const me = labels[slugs.indexOf(slug)];
  return (<div className="panel p-5"><h2 className="text-xl">How {me} is connecting to other fields</h2>
    <p className="mt-1 text-sm text-mute">Share of {me} works (primary topic in {me}) that also carry a topic from another discipline, 2010–2014 compared with 2021–2025.</p>
    <Chart ariaLabel="Bar chart of change in cross-discipline share" height={Math.max(260, rows.length * 30 + 50)} option={{ grid: { left: 190, right: 30, top: 10 }, tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, formatter: (p: { name: string; value: number }[]) => `${p[0].name}: ${p[0].value > 0 ? "+" : ""}${p[0].value} percentage points` }, xAxis: axis({ type: "value", name: "percentage-point change", nameTextStyle: { color: "#8189ad" } }), yAxis: axis({ type: "category", inverse: true, data: rows.map(r => r.label) }), series: [{ type: "bar", data: rows.map(r => ({ value: +r.ppChange.toFixed(2), itemStyle: { color: r.ppChange >= 0 ? DISC_COLORS[slugs.indexOf(r.s)] : "#fb7185" } })) }] }} />
    <table className="data mt-3"><thead><tr><th>Connected field</th><th>2010–14 share</th><th>2021–25 share</th><th>Change</th></tr></thead><tbody>{rows.map(r => <tr key={r.s}><td className="text-bright">{r.label}</td><td className="mono">{(r.earlyShare * 100).toFixed(2)}%</td><td className="mono">{(r.lateShare * 100).toFixed(2)}%</td><td className="mono">{r.ppChange >= 0 ? "+" : ""}{r.ppChange.toFixed(2)} pp</td></tr>)}</tbody></table>
    <SourceLine>Source: OpenAlex counts of works whose primary topic is in {me} and that carry any topic in the other discipline, retrieved {gl.retrieved}. Shared labels show topical overlap; they are not evidence of collaboration or of one field influencing another.</SourceLine></div>);
}
