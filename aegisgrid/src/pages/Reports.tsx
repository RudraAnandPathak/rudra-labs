import { createRef, useMemo, useRef, useState, type RefObject } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import Chart, { axis, type ChartHandle } from "../components/Chart";
import CountryPicker from "../components/CountryPicker";
import { Callout, EmptyState, ErrorState, Loading, PageHeader } from "../components/ui";
import { api, download, useAsync } from "../lib/data";
import { CATEGORY_META, fmt, fmtDate } from "../lib/format";
import { PROFILE_GROUPS, PROFILE_IDS, indexBy } from "../lib/profile";
import { buildReport, reportDigest, reportRows, type Report } from "../lib/report";
import { toCsv } from "../lib/shared/stats";
import { REPORT_KEY } from "../lib/report";

const COLORS = ["#3d8bff", "#ffb020", "#3ccf91", "#a48bff", "#ff6b5e", "#2fc4d6"];


export default function Reports() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const data = useAsync(() => Promise.all([api.countries(), api.indicators(PROFILE_IDS)]));
  const init = (params.get("c") ?? "IND,BRA,NGA").split(",").filter(s => /^[A-Z]{3}$/.test(s)).slice(0, 6);
  const [countries, setCountries] = useState<string[]>(init);
  const [cats, setCats] = useState<string[]>(["energy", "water", "digital"]);
  const [picked, setPicked] = useState<string[]>(["elec_access", "renewables_share_elec", "water_basic", "sanitation_basic", "internet_users"]);
  const [start, setStart] = useState(2010);
  const [end, setEnd] = useState(2024);
  const [title, setTitle] = useState("");
  const [report, setReport] = useState<Report | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const refs = useRef<Record<string, RefObject<ChartHandle | null>>>({});

  const cs = data.status === "ready" ? data.data[0] : null;
  const byId = useMemo(() => (data.status === "ready" ? indexBy(data.data[1]) : {}), [data]);
  const name = (iso: string) => cs?.countries.find(c => c.iso3 === iso)?.name ?? iso;
  const visibleIds = PROFILE_GROUPS.filter(g => cats.includes(g.category)).flatMap(g => g.ids);
  const chosen = picked.filter(id => visibleIds.includes(id));

  const generate = () => {
    try { setErr(null); setReport(buildReport({ countries, indicators: chosen, start, end, title: title.slice(0, 120) }, byId, name)); }
    catch (e) { setErr((e as Error).message); setReport(null); }
  };

  const exportPdf = async () => {
    if (!report) return;
    setBusy(true);
    try {
      const { reportPdf } = await import("../lib/pdf");
      const charts = Object.fromEntries(report.indicators.map(i => [i.id, refs.current[i.id]?.current?.toJpeg("#0e131c") ?? null]));
      reportPdf(report, name, charts).save(`aegisgrid_report_${report.spec.countries.join("-")}_${report.spec.start}-${report.spec.end}.pdf`);
    } catch (e) { setErr(`PDF export failed: ${(e as Error).message}`); }
    finally { setBusy(false); }
  };

  const askAssistant = () => {
    if (!report) return;
    try { sessionStorage.setItem(REPORT_KEY, JSON.stringify({ title: report.title, text: reportDigest(report, name).slice(0, 6000) })); } catch { /* storage unavailable */ }
    navigate("/assistant?report=1");
  };

  if (data.status === "loading") return <Loading />;
  if (data.status === "error") return <ErrorState message={data.error} onRetry={data.reload} />;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader kicker="Module 11 · Report Studio" title="Report Studio">
        Choose countries, categories, indicators and a period. AegisGrid builds a report with a summary, charts, comparison tables, data-derived observations, sources with collection dates, methodology and limitations, ready to export as PDF or CSV.
      </PageHeader>

      <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
        <aside className="panel panel-pad flex flex-col gap-5 self-start" aria-label="Report settings">
          <div>
            <label htmlFor="rt" className="label mb-1 block">Report title (optional)</label>
            <input id="rt" className="field" maxLength={120} value={title} placeholder="Infrastructure report: …" onChange={e => setTitle(e.target.value)} />
          </div>
          {cs && <CountryPicker countries={cs.countries} value={countries} onChange={setCountries} max={6} label="Countries" />}
          <fieldset>
            <legend className="label mb-2">Categories</legend>
            <div className="flex flex-wrap gap-1.5">{PROFILE_GROUPS.map(g => <button key={g.category} className={`chip ${cats.includes(g.category) ? "chip-on" : ""}`} aria-pressed={cats.includes(g.category)} onClick={() => setCats(c => (c.includes(g.category) ? c.filter(x => x !== g.category) : [...c, g.category]))}>{g.label}</button>)}</div>
          </fieldset>
          <fieldset>
            <legend className="label mb-2">Indicators ({chosen.length})</legend>
            {visibleIds.length === 0 && <p className="text-xs text-fog">Choose a category.</p>}
            <div className="flex max-h-64 flex-col gap-1 overflow-y-auto pr-1">
              {PROFILE_GROUPS.filter(g => cats.includes(g.category)).map(g => (
                <div key={g.category}>
                  <div className="mb-0.5 mt-2 text-[10px] uppercase tracking-wider" style={{ color: CATEGORY_META[g.category]?.color ?? "#c3ccd9" }}>{g.label}</div>
                  {g.ids.filter(id => byId[id]).map(id => (
                    <label key={id} className="flex cursor-pointer items-center gap-2 py-0.5 text-sm text-steel">
                      <input type="checkbox" className="accent-[#3d8bff]" checked={picked.includes(id)} onChange={() => setPicked(p => (p.includes(id) ? p.filter(x => x !== id) : [...p, id]))} />{byId[id].title}
                    </label>
                  ))}
                </div>
              ))}
            </div>
          </fieldset>
          <div className="flex gap-3">
            <label className="flex-1 text-sm text-steel">From<input type="number" className="field mt-1" min={1990} max={2025} value={start} onChange={e => setStart(Math.max(1990, Math.min(2025, Number(e.target.value) || 1990)))} /></label>
            <label className="flex-1 text-sm text-steel">To<input type="number" className="field mt-1" min={1990} max={2025} value={end} onChange={e => setEnd(Math.max(1990, Math.min(2025, Number(e.target.value) || 2025)))} /></label>
          </div>
          <button className="btn-primary justify-center" onClick={generate}>Generate preview</button>
          {err && <p role="alert" className="text-sm text-bad">{err}</p>}
        </aside>

        <div className="min-w-0">
          {!report ? <EmptyState title="No report yet">Choose your settings and generate a preview.</EmptyState> : (
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap gap-2">
                <button className="btn-amber" onClick={exportPdf} disabled={busy}>{busy ? "Preparing PDF…" : "Export PDF"}</button>
                <button className="btn" onClick={() => download(`aegisgrid_report_${report.spec.countries.join("-")}.csv`, toCsv(reportRows(report, name)))}>Export CSV</button>
                <button className="btn" onClick={askAssistant}>Ask the assistant about this report</button>
              </div>
              <article className="panel panel-pad flex flex-col gap-6" aria-label="Report preview">
                <header className="border-b border-rule pb-4">
                  <div className="kicker">AegisGrid report · {fmtDate(report.generated)}</div>
                  <h2 className="wide mt-2 text-2xl font-semibold">{report.title}</h2>
                  <p className="mt-1 text-xs text-fog">Period {report.spec.start}–{report.spec.end}</p>
                </header>
                <section><h3 className="label mb-2">Summary</h3>{report.summary.map(s => <p key={s} className="text-sm leading-relaxed text-steel">{s}</p>)}</section>
                {report.indicators.map(i => {
                  refs.current[i.id] ??= createRef<ChartHandle>();
                  const option = {
                    legend: { top: 0, left: 0, type: "scroll" }, grid: { top: 36, left: 56 },
                    tooltip: { trigger: "axis", valueFormatter: (v: number) => `${fmt(v, 2)} ${i.unit}` },
                    xAxis: axis({ type: "value", min: report.spec.start, max: report.spec.end, axisLabel: { ...axis().axisLabel, formatter: String } }),
                    yAxis: axis({ type: "value", name: i.unit, scale: true }),
                    series: report.spec.countries.map((iso, k) => ({ name: name(iso), type: "line", showSymbol: true, symbolSize: 4, color: COLORS[k], animation: false,
                      data: (byId[i.id].data[iso] ?? []).filter(([y]) => y >= report.spec.start && y <= report.spec.end) })),
                  };
                  return (
                    <section key={i.id} className="border-t border-rule pt-5">
                      <h3 className="text-lg font-semibold">{i.title}</h3>
                      <p className="text-xs text-fog">{i.unit} · <a className="link" href={i.url} target="_blank" rel="noopener noreferrer">{i.provider}</a> · collected {fmtDate(i.collected)}</p>
                      <div className="mt-3"><Chart ref={refs.current[i.id]} option={option} height={260} ariaLabel={`${i.title} for the report countries`} /></div>
                      <div className="mt-3 overflow-x-auto">
                        <table className="w-full min-w-[480px] text-sm">
                          <thead><tr><th className="th">Country</th><th className="th text-right">First in period</th><th className="th text-right">Latest in period</th><th className="th text-right">Change</th></tr></thead>
                          <tbody>{report.spec.countries.map(iso => { const c = i.cells[iso]; return (
                            <tr key={iso}><td className="td text-steel">{name(iso)}</td><td className="td num text-right text-fog">{c.start ? `${fmt(c.start[1])} (${c.start[0]})` : "no data"}</td><td className="td num text-right">{c.end ? `${fmt(c.end[1])} (${c.end[0]})` : "no data"}</td><td className="td num text-right">{c.change === null ? "—" : `${c.change >= 0 ? "+" : "−"}${fmt(Math.abs(c.change))}`}</td></tr>); })}</tbody>
                        </table>
                      </div>
                      <div className="mt-3"><div className="label mb-1">Observations (computed from the data)</div><ul className="list-disc pl-5 text-sm text-steel">{i.observations.map(o => <li key={o}>{o}</li>)}</ul></div>
                    </section>
                  );
                })}
                <section className="border-t border-rule pt-5"><h3 className="label mb-2">Sources</h3><ul className="text-xs text-steel">{report.sources.map(s => <li key={s.url} className="py-0.5">{s.provider} – {s.title}. <a className="link" href={s.url} target="_blank" rel="noopener noreferrer">{s.url}</a> (collected {fmtDate(s.collected)})</li>)}</ul></section>
                <section><h3 className="label mb-2">Methodology</h3><ul className="list-disc pl-5 text-xs text-steel">{report.methodology.map(m => <li key={m}>{m}</li>)}</ul></section>
                <section><h3 className="label mb-2">Limitations</h3><ul className="list-disc pl-5 text-xs text-steel">{report.limitations.map(m => <li key={m}>{m}</li>)}</ul></section>
              </article>
              <Callout title="Privacy">Reports are generated entirely in your browser. Nothing you select is sent to or stored on a server.</Callout>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
