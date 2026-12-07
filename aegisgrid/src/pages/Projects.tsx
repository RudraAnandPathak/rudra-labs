import { lazy, Suspense, useMemo, useState } from "react";
import Chart, { axis } from "../components/Chart";
import { Callout, DeliveryBadge, EmptyState, ErrorState, Legend, Loading, PageHeader, Section, Segmented, Select, SourceLine } from "../components/ui";
import { api, download, getJson, useAsync, useCatalogMap } from "../lib/data";
import { CATEGORY_META, RAMPS, fmt, fmtDate } from "../lib/format";
import { makeStops } from "../lib/colors";
import { toCsv } from "../lib/shared/stats";
import type { Project } from "../lib/shared/types";

const MapView = lazy(() => import("../components/MapView"));
const CATS = ["energy", "transport", "water", "digital", "urban"] as const;
const STATUS_COLOR: Record<string, string> = { Pipeline: "#a48bff", Active: "#3ccf91", Closed: "#8592a6", Unknown: "#5d6779" };
const STATUS_HELP: Record<string, string> = { Pipeline: "Proposed – not yet approved by the World Bank Board", Active: "Approved and under implementation", Closed: "Financing closed", Unknown: "Status not published" };
const PAGE = 25;

interface LiveResult { query: string; total: number; retrieved_at: string; projects: { id: string; name: string; country: string | null; status: string | null; approved: string | null; commitment_usd: number | null; url: string }[] }

export default function Projects() {
  const data = useAsync(() => api.projects());
  const catalog = useCatalogMap();
  const [cat, setCat] = useState<string>("all");
  const [status, setStatus] = useState<string>("all");
  const [region, setRegion] = useState<string>("all");
  const [iso, setIso] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [from, setFrom] = useState(2015);
  const [metric, setMetric] = useState<"count" | "usd">("count");
  const [page, setPage] = useState(0);
  const [sort, setSort] = useState<"approved" | "commitment">("approved");

  const all = data.status === "ready" ? data.data.projects : [];
  const regions = useMemo(() => [...new Set(all.map(p => p.region).filter(Boolean))].sort() as string[], [all]);

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    return all.filter(p => (cat === "all" || p.category === cat) && (status === "all" || p.status === status) && (region === "all" || p.region === region)
      && (!iso || p.iso3 === iso) && (p.status === "Pipeline" || !p.approved || Number(p.approved.slice(0, 4)) >= from)
      && (!t || p.name.toLowerCase().includes(t) || (p.country ?? "").toLowerCase().includes(t) || p.id.toLowerCase() === t));
  }, [all, cat, status, region, iso, q, from]);

  const sorted = useMemo(() => [...filtered].sort((a, b) => sort === "commitment" ? (b.commitment_usd ?? 0) - (a.commitment_usd ?? 0) : (b.approved ?? "9999").localeCompare(a.approved ?? "9999")), [filtered, sort]);

  const summary = useMemo(() => {
    const by = (k: (p: Project) => string) => { const m = new Map<string, { n: number; usd: number }>(); for (const p of filtered) { const e = m.get(k(p)) ?? { n: 0, usd: 0 }; e.n++; e.usd += p.commitment_usd ?? 0; m.set(k(p), e); } return m; };
    return { cat: by(p => p.category), status: by(p => p.status), usd: filtered.reduce((s, p) => s + (p.commitment_usd ?? 0), 0), countries: new Set(filtered.map(p => p.iso3).filter(Boolean)).size };
  }, [filtered]);

  const choro = useMemo(() => {
    const m: Record<string, number> = {};
    for (const p of filtered) if (p.iso3) m[p.iso3] = (m[p.iso3] ?? 0) + (metric === "count" ? 1 : (p.commitment_usd ?? 0) / 1e6);
    const vals = Object.values(m);
    return vals.length ? { values: m, stops: makeStops(vals, RAMPS.amber), opacity: 0.8 } : null;
  }, [filtered, metric]);

  const byYear = useMemo(() => {
    const years = Array.from({ length: 2025 - Math.max(from, 2015) + 1 }, (_, i) => Math.max(from, 2015) + i);
    return {
      legend: { top: 0, left: 0 }, grid: { top: 40, left: 56 },
      tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, valueFormatter: (v: number) => (metric === "count" ? `${v} projects` : `US$ ${fmt(v)} M`) },
      xAxis: axis({ type: "category", data: years.map(String) }),
      yAxis: axis({ type: "value", name: metric === "count" ? "Projects approved" : "Commitments (US$ M)" }),
      series: CATS.map(c => ({ name: CATEGORY_META[c].label, type: "bar", stack: "y", color: CATEGORY_META[c].color, barWidth: "55%",
        data: years.map(y => filtered.filter(p => p.category === c && p.approved?.startsWith(String(y))).reduce((s, p) => s + (metric === "count" ? 1 : (p.commitment_usd ?? 0) / 1e6), 0)) })),
    };
  }, [filtered, metric, from]);

  const exportCsv = () => download("aegisgrid_projects.csv", toCsv([
    ["project_id", "name", "country", "iso3", "region", "category", "classified_by", "status", "approved", "closing", "commitment_usd", "instrument", "implementing_agency", "url"],
    ...sorted.map(p => [p.id, p.name, p.country, p.iso3, p.region, p.category, p.classified_by, p.status, p.approved, p.closing, p.commitment_usd, p.instrument, p.agency, p.url]),
  ]));

  if (data.status === "loading") return <Loading />;
  if (data.status === "error") return <ErrorState message={data.error} onRetry={data.reload} />;
  const src = catalog.status === "ready" ? catalog.data.get("wb_projects") : undefined;
  const pageRows = sorted.slice(page * PAGE, page * PAGE + PAGE);
  const cname = iso ? all.find(p => p.iso3 === iso)?.country : null;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader kicker="Module 06 · Infrastructure Development Tracker" title="Infrastructure development tracker" actions={<DeliveryBadge delivery="snapshot" />}>
        {all.length.toLocaleString("en-US")} World Bank-financed infrastructure projects approved since 2015, plus the current pipeline, from the World Bank Projects & Operations API. Status shows whether a project is proposed, approved or closed.
      </PageHeader>

      <Callout tone="warn" title="What this tracker covers">
        Only World Bank (IBRD/IDA) financing. Other development banks, national budgets and private investment are not included. Commitments are World Bank financing, not total project cost. The API returned no approvals after {fmtDate("2024-12-19")}, so 2025 approvals are missing. Projects are located by country, not by site.
      </Callout>

      <div className="panel panel-pad grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <div className="lg:col-span-2">
          <label htmlFor="pq" className="label mb-1 block">Search</label>
          <input id="pq" className="field" placeholder="Project, country or P-number" value={q} onChange={e => { setQ(e.target.value.slice(0, 80)); setPage(0); }} />
        </div>
        <Select label="Sector" value={cat} onChange={v => { setCat(v); setPage(0); }}><option value="all">All sectors</option>{CATS.map(c => <option key={c} value={c}>{CATEGORY_META[c].label}</option>)}</Select>
        <Select label="Status" value={status} onChange={v => { setStatus(v); setPage(0); }}><option value="all">All statuses</option>{Object.keys(STATUS_COLOR).map(s => <option key={s} value={s}>{s}</option>)}</Select>
        <Select label="Region" value={region} onChange={v => { setRegion(v); setPage(0); }}><option value="all">All regions</option>{regions.map(r => <option key={r} value={r}>{r}</option>)}</Select>
        <Select label="Approved from" value={String(from)} onChange={v => { setFrom(Number(v)); setPage(0); }}>{Array.from({ length: 10 }, (_, i) => 2015 + i).map(y => <option key={y} value={y}>{y}</option>)}</Select>
        {iso && <div className="flex items-end lg:col-span-6"><button className="chip chip-on" onClick={() => setIso(null)}>Country: {cname} ×</button></div>}
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[["Projects", filtered.length.toLocaleString("en-US")], ["Countries", String(summary.countries)], ["WB commitments", `US$ ${fmt(summary.usd)}`],
          ["Pipeline (proposed)", String(summary.status.get("Pipeline")?.n ?? 0)]].map(([l, v]) => (
          <div key={l} className="panel p-4"><div className="label">{l}</div><div className="num mt-1 text-2xl">{v}</div></div>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.2fr_1fr]">
        <Section title="Where projects are" kicker="Country-level" aside={<Segmented label="Map metric" value={metric} onChange={setMetric} options={[{ value: "count", label: "Count" }, { value: "usd", label: "US$" }]} />}>
          <div className="relative h-[360px] overflow-hidden rounded-md border border-rule">
            <Suspense fallback={<Loading label="Loading map" />}>
              <MapView className="absolute inset-0" ariaLabel="Map of World Bank infrastructure projects by country" choropleth={choro} selectedIso={iso} onCountryClick={i => { setIso(c => (c === i ? null : i)); setPage(0); }} />
            </Suspense>
            {choro && <div className="pointer-events-none absolute bottom-3 left-3"><Legend stops={choro.stops} unit={metric === "count" ? "Projects (filtered)" : "WB commitments, US$ M"} missing={false} /></div>}
          </div>
          <p className="mt-2 text-xs text-fog">Click a country to filter. {all.filter(p => !p.iso3).length} multi-country or regional projects have no single country and are not mapped.</p>
        </Section>
        <Section title="Approvals by year and sector" kicker="Board approval date">
          <Chart option={byYear} height={330} ariaLabel="Infrastructure project approvals by year and sector" />
          <div className="mt-3 flex flex-wrap gap-3 text-xs">
            {Object.entries(STATUS_COLOR).map(([s, c]) => <span key={s} title={STATUS_HELP[s]} className="flex items-center gap-1.5 text-fog"><span className="h-2 w-2 rounded-full" style={{ background: c }} />{s}: <span className="num text-steel">{summary.status.get(s)?.n ?? 0}</span></span>)}
          </div>
          <p className="mt-2 text-[11px] text-fog">Pipeline projects have no approval date and are not in this chart.</p>
        </Section>
      </div>

      <Section title={`Projects (${sorted.length.toLocaleString("en-US")})`} kicker="Filtered list" aside={<div className="flex gap-2"><Segmented label="Sort" value={sort} onChange={setSort} options={[{ value: "approved", label: "Newest" }, { value: "commitment", label: "Largest" }]} /><button className="chip" onClick={exportCsv}>CSV</button></div>}>
        {sorted.length === 0 ? <EmptyState title="No projects match these filters" /> : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <thead><tr><th className="th">Project</th><th className="th">Country</th><th className="th">Sector</th><th className="th">Status</th><th className="th">Approved</th><th className="th text-right">WB commitment</th></tr></thead>
                <tbody>{pageRows.map(p => (
                  <tr key={p.id}>
                    <td className="td max-w-[360px]"><a className="link" href={p.url} target="_blank" rel="noopener noreferrer">{p.name}</a><div className="num text-[10px] text-fog">{p.id}{p.classified_by.startsWith("project-name") && " · sector inferred from name"}</div></td>
                    <td className="td text-steel">{p.country ?? "Multi-country"}</td>
                    <td className="td"><span style={{ color: CATEGORY_META[p.category].color }}>{CATEGORY_META[p.category].label}</span></td>
                    <td className="td"><span className="inline-flex items-center gap-1.5" title={STATUS_HELP[p.status]}><span className="h-1.5 w-1.5 rounded-full" style={{ background: STATUS_COLOR[p.status] }} />{p.status}</span></td>
                    <td className="td num text-fog">{p.approved ?? "—"}</td>
                    <td className="td num text-right">{p.commitment_usd ? `US$ ${fmt(p.commitment_usd)}` : "—"}</td>
                  </tr>))}</tbody>
              </table>
            </div>
            <div className="mt-3 flex items-center justify-between text-xs text-fog">
              <span>Rows {page * PAGE + 1}–{Math.min((page + 1) * PAGE, sorted.length)} of {sorted.length}</span>
              <div className="flex gap-2"><button className="btn px-2.5 py-1" disabled={page === 0} onClick={() => setPage(p => p - 1)}>Previous</button><button className="btn px-2.5 py-1" disabled={(page + 1) * PAGE >= sorted.length} onClick={() => setPage(p => p + 1)}>Next</button></div>
            </div>
          </>
        )}
        <SourceLine sources={[src]} extra={`Sector from World Bank sector codes where published (${all.filter(p => !p.classified_by.startsWith("project-name")).length}), otherwise inferred from the project name (${all.filter(p => p.classified_by.startsWith("project-name")).length}).`} />
      </Section>

      <LiveSearch />
    </div>
  );
}

function LiveSearch() {
  const [q, setQ] = useState("");
  const [state, setState] = useState<{ s: "idle" } | { s: "loading" } | { s: "error"; e: string } | { s: "ok"; d: LiveResult }>({ s: "idle" });
  const run = async () => {
    const t = q.trim();
    if (t.length < 3) { setState({ s: "error", e: "Enter at least 3 characters." }); return; }
    setState({ s: "loading" });
    try { setState({ s: "ok", d: await getJson<LiveResult>(`/api/live/projects?q=${encodeURIComponent(t)}`, { live: true }) }); }
    catch (e) { setState({ s: "error", e: (e as Error).message }); }
  };
  return (
    <Section title="Search the World Bank API directly" kicker="Cached API · all sectors" aside={<DeliveryBadge delivery="cached_api" />}>
      <p className="mb-3 text-sm text-fog">Queries the World Bank project search through AegisGrid's server (results cached for 6 hours). Results are not filtered to infrastructure and may include projects newer than the snapshot above.</p>
      <form className="flex max-w-xl gap-2" onSubmit={e => { e.preventDefault(); run(); }}>
        <label htmlFor="lq" className="sr-only">Search term</label>
        <input id="lq" className="field" placeholder="e.g. hydropower Nepal" value={q} onChange={e => setQ(e.target.value.slice(0, 80))} />
        <button className="btn-primary" type="submit" disabled={state.s === "loading"}>Search</button>
      </form>
      <div className="mt-4" aria-live="polite">
        {state.s === "loading" && <Loading label="Querying World Bank" />}
        {state.s === "error" && <ErrorState message={state.e} />}
        {state.s === "ok" && (state.d.projects.length === 0 ? <EmptyState title="No projects found" /> : (
          <div className="overflow-x-auto">
            <p className="mb-2 text-xs text-fog">{state.d.total.toLocaleString("en-US")} matches; showing {state.d.projects.length}. Retrieved {fmtDate(state.d.retrieved_at)}.</p>
            <table className="w-full min-w-[640px] text-sm">
              <thead><tr><th className="th">Project</th><th className="th">Country</th><th className="th">Status</th><th className="th">Approved</th><th className="th text-right">Commitment</th></tr></thead>
              <tbody>{state.d.projects.map(p => (
                <tr key={p.id}><td className="td"><a className="link" href={p.url} target="_blank" rel="noopener noreferrer">{p.name}</a></td><td className="td text-steel">{p.country ?? "—"}</td><td className="td">{p.status ?? "—"}</td><td className="td num text-fog">{p.approved ?? "—"}</td><td className="td num text-right">{p.commitment_usd ? `US$ ${fmt(p.commitment_usd)}` : "—"}</td></tr>
              ))}</tbody>
            </table>
          </div>
        ))}
      </div>
    </Section>
  );
}
