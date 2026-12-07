import { useMemo, useState } from "react";
import Chart, { axis } from "../components/Chart";
import CountrySearch from "../components/CountrySearch";
import { Callout, EmptyState, ErrorState, Loading, PageHeader, Section, SourceLine } from "../components/ui";
import { api, useAsync, useSources } from "../lib/data";
import { fmtNum, fmtP, fmtSigned } from "../lib/format";
import { annualMeans, anomalies, comparePeriods, filterRange, movingAverage, olsTrend, pettitt, toDecimal, yearOf, yearOverYear, type Point } from "../lib/shared/timeseries";
import { parseYearRange } from "../lib/shared/validation";

const GLOBAL = [
  { id: "gistemp_global", label: "Global temperature anomaly (NASA)" }, { id: "noaa_ocean", label: "Ocean surface temperature (NOAA)" },
  { id: "noaa_land", label: "Land surface temperature (NOAA)" }, { id: "co2_mlo", label: "CO₂ Mauna Loa" }, { id: "ch4_global", label: "Methane (global)" },
  { id: "n2o_global", label: "Nitrous oxide (global)" }, { id: "sea_ice_arctic", label: "Arctic sea ice (Sep)" }, { id: "sea_level", label: "Global sea level" },
  { id: "ocean_ph", label: "Ocean pH (ALOHA)" },
];
const COUNTRY = [
  { id: "temperature_anomaly", label: "Temperature anomaly" }, { id: "precipitation", label: "Precipitation" }, { id: "forest_share", label: "Forest cover" },
  { id: "tree_cover_loss", label: "Tree cover loss" }, { id: "burnt_area", label: "Burnt area" }, { id: "pm25", label: "PM2.5 exposure" },
  { id: "water_stress", label: "Water stress" }, { id: "co2_per_capita", label: "CO₂ per person" },
];

type Mode = "global" | "country";

export default function History() {
  const [mode, setMode] = useState<Mode>("global");
  const [gid, setGid] = useState("gistemp_global");
  const [cid, setCid] = useState("temperature_anomaly");
  const [iso, setIso] = useState("IND");
  const countries = useAsync(() => api.countries());
  const sources = useSources();
  const data = useAsync(async () => {
    if (mode === "global") {
      const s = await api.series(gid);
      const annual = typeof s.points[0][0] === "string" ? annualMeans(s.points as Point[], gid === "sea_level" ? 4 : gid === "ocean_ph" ? 3 : 12) : (s.points as Point[]);
      return { title: s.title, unit: s.unit, source: s.source, points: annual, baseline: s.baseline, note: typeof s.points[0][0] === "string" ? "Sub-annual data averaged to calendar years; incomplete years excluded." : "" };
    }
    const ind = await api.indicator(cid);
    return { title: ind.title, unit: ind.unit, source: ind.source, points: (ind.data[iso] ?? []) as Point[], baseline: ind.baseline, note: "" };
  }, [mode, gid, cid, iso]);

  const bounds: [number, number] = data.status === "ready" && data.data.points.length ? [yearOf(data.data.points[0][0]), yearOf(data.data.points[data.data.points.length - 1][0])] : [1900, 2025];
  const [range, setRange] = useState<[number, number] | null>(null);
  const [win, setWin] = useState(5);
  const [base, setBase] = useState<[number, number] | null>(null);
  const [view, setView] = useState<"values" | "anomaly" | "yoy">("values");
  const [pa, setPa] = useState<[number, number] | null>(null);
  const [pb, setPb] = useState<[number, number] | null>(null);

  const r = range && range[0] >= bounds[0] && range[1] <= bounds[1] ? range : bounds;
  const b = base ?? [Math.max(bounds[0], 1991), Math.min(bounds[1], 2020)];
  const span = bounds[1] - bounds[0];
  const A = pa ?? [bounds[0], bounds[0] + Math.max(Math.floor(span / 3), 2)];
  const B = pb ?? [bounds[1] - Math.max(Math.floor(span / 3), 2), bounds[1]];

  const analysis = useMemo(() => {
    if (data.status !== "ready") return null;
    const pts = data.data.points;
    if (pts.length < 3) return { error: "Not enough observations for this selection." };
    let err: string | null = null;
    try { parseYearRange(r[0], r[1], bounds); } catch (e) { err = (e as Error).message; }
    const sel = filterRange(pts, r[0], r[1]);
    if (sel.length < 3) return { error: err ?? "The selected period has fewer than three observations." };
    let shown: Point[] = sel, baseErr: string | null = null;
    if (view === "anomaly") { try { shown = anomalies(sel, b[0], b[1]); } catch (e) { baseErr = (e as Error).message; } }
    if (view === "yoy") shown = yearOverYear(sel);
    const ma = movingAverage(shown.map(p => p[1]), win);
    let trend = null; try { trend = olsTrend(sel.map(p => toDecimal(p[0])), sel.map(p => p[1])); } catch { trend = null; }
    let comp = null, compErr = null; try { comp = comparePeriods(pts, A, B); } catch (e) { compErr = (e as Error).message; }
    const cp = pettitt(sel);
    return { sel, shown, ma, trend, comp, compErr, cp, err, baseErr };
  }, [data, r[0], r[1], view, b[0], b[1], win, A[0], A[1], B[0], B[1]]); // eslint-disable-line react-hooks/exhaustive-deps

  const reset = () => { setRange(null); setBase(null); setPa(null); setPb(null); };
  const yearInput = (val: number, set: (v: number) => void, label: string) => (
    <input type="number" aria-label={label} className="field w-24 py-1 font-mono" value={val} onChange={e => set(Number(e.target.value))} />
  );

  return (
    <div>
      <PageHeader eyebrow="Module 10 · Historical Analysis" title={<>Interrogate the <span className="italic text-lime">record</span></>}
        intro="Choose any global series or country indicator and analyse it: select a period, smooth it, express it as anomalies from a baseline, examine year-over-year change, fit a trend with confidence intervals, compare two periods and test for an abrupt shift." />
      <Section kicker="1 · Dataset" title="Choose what to analyse">
        <div className="card card-pad space-y-4">
          <div className="flex flex-wrap gap-2">
            <button className={`chip ${mode === "global" ? "chip-on" : ""}`} onClick={() => { setMode("global"); reset(); }}>Global series</button>
            <button className={`chip ${mode === "country" ? "chip-on" : ""}`} onClick={() => { setMode("country"); reset(); }}>Country indicator</button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(mode === "global" ? GLOBAL : COUNTRY).map(o => (
              <button key={o.id} className={`chip ${(mode === "global" ? gid : cid) === o.id ? "chip-on" : ""}`} onClick={() => { mode === "global" ? setGid(o.id) : setCid(o.id); reset(); }}>{o.label}</button>
            ))}
          </div>
          {mode === "country" && countries.status === "ready" && (
            <div className="flex items-center gap-3"><CountrySearch className="w-64" countries={countries.data} onSelect={c => { setIso(c.iso3); reset(); }} placeholder="Choose a country…" />
              <span className="text-sm text-ink-2">Selected: {countries.data.find(c => c.iso3 === iso)?.name}</span></div>
          )}
        </div>
      </Section>
      {data.status === "loading" && <Loading />}
      {data.status === "error" && <div className="mx-auto max-w-7xl px-4"><ErrorState message={data.error} onRetry={data.reload} /></div>}
      {data.status === "ready" && data.data.points.length === 0 && <div className="mx-auto max-w-7xl px-4"><EmptyState title="No data for this country and indicator">Try another country or indicator. Some sources do not cover small states or territories.</EmptyState></div>}
      {data.status === "ready" && data.data.points.length > 0 && analysis && (
        <>
          <Section kicker="2 · Settings" title={data.data.title}>
            <div className="card card-pad grid gap-4 text-xs text-mute md:grid-cols-2 xl:grid-cols-4">
              <div><p className="mb-1 uppercase tracking-wider">Period ({bounds[0]}–{bounds[1]})</p><div className="flex items-center gap-2">{yearInput(r[0], v => setRange([v, r[1]]), "Start year")} – {yearInput(r[1], v => setRange([r[0], v]), "End year")}</div></div>
              <div><p className="mb-1 uppercase tracking-wider">Display</p>
                <select className="field py-1" value={view} onChange={e => setView(e.target.value as typeof view)}><option value="values">Values</option><option value="anomaly">Anomalies from baseline</option><option value="yoy">Year-over-year change</option></select></div>
              <div><p className="mb-1 uppercase tracking-wider">Baseline for anomalies</p><div className="flex items-center gap-2">{yearInput(b[0], v => setBase([v, b[1]]), "Baseline start")} – {yearInput(b[1], v => setBase([b[0], v]), "Baseline end")}</div></div>
              <div><p className="mb-1 uppercase tracking-wider">Moving average: {win} yr</p><input type="range" min={1} max={21} step={2} value={win} onChange={e => setWin(Number(e.target.value))} className="w-full accent-[#b5df63]" aria-label="Moving average window" /></div>
            </div>
            {analysis.err && <p className="mt-2 text-sm text-warn">{analysis.err} Showing the full available period.</p>}
            {"error" in analysis && <p className="mt-2 text-sm text-warn">{analysis.error}</p>}
            {"baseErr" in analysis && analysis.baseErr && <p className="mt-2 text-sm text-warn">{analysis.baseErr} Values are shown instead of anomalies.</p>}
          </Section>
          {"shown" in analysis && analysis.shown && (
            <Section kicker="3 · Results" title="Series, trend and change detection">
              <div className="card card-pad">
                <Chart height={340} ariaLabel={`${data.data.title} analysis chart`} option={{
                  legend: { show: true }, grid: { left: 56, right: 16, top: 34, bottom: 30 },
                  tooltip: { trigger: "axis", valueFormatter: (v: number) => (v === null || v === undefined ? "—" : `${fmtNum(v, 3)} ${data.data.unit}`) },
                  xAxis: axis({ type: "category", data: analysis.shown.map(p => yearOf(p[0])) }),
                  yAxis: axis({ type: "value", scale: true, name: view === "yoy" ? `Δ ${data.data.unit}` : data.data.unit, nameTextStyle: { color: "#82958b", fontSize: 10 } }),
                  dataZoom: [{ type: "inside" }],
                  series: [
                    { name: view === "values" ? "Annual value" : view === "anomaly" ? `Anomaly vs ${b[0]}–${b[1]}` : "Year-over-year change", type: view === "values" ? "line" : "bar", data: analysis.shown.map(p => p[1]), showSymbol: false, itemStyle: { color: "#5fd0d6" }, lineStyle: { color: "#5fd0d6", width: 1.5 } },
                    ...(win > 1 ? [{ name: `${win}-year moving average`, type: "line", data: analysis.ma, showSymbol: false, lineStyle: { color: "#e7efe9", width: 2.5 } }] : []),
                    ...(view === "values" && analysis.trend ? [{ name: "OLS trend", type: "line", data: analysis.shown.map(p => analysis.trend!.intercept + analysis.trend!.slope * toDecimal(p[0])), showSymbol: false, lineStyle: { type: "dashed", color: "#e6b450" } }] : []),
                  ],
                }} />
                <div className="mt-4 grid gap-3 md:grid-cols-3">
                  <Result title="Linear trend">
                    {analysis.trend ? <>
                      <p className="num text-xl text-ink">{fmtSigned(analysis.trend.slope * 10, 3)} <span className="text-xs text-mute">{data.data.unit} / decade</span></p>
                      <p>95% CI {fmtSigned(analysis.trend.ci95[0] * 10, 3)} to {fmtSigned(analysis.trend.ci95[1] * 10, 3)} · {fmtP(analysis.trend.pValue)} · R² {analysis.trend.r2.toFixed(2)}</p>
                      <p>n = {analysis.trend.n}, effective n = {analysis.trend.nEff.toFixed(1)} (lag-1 autocorrelation {analysis.trend.lag1.toFixed(2)})</p>
                    </> : <p>Not computable.</p>}
                  </Result>
                  <Result title="Period comparison (Welch t-test)">
                    <div className="mb-2 flex flex-wrap items-center gap-1">A {yearInput(A[0], v => setPa([v, A[1]]), "Period A start")}–{yearInput(A[1], v => setPa([A[0], v]), "Period A end")}</div>
                    <div className="mb-2 flex flex-wrap items-center gap-1">B {yearInput(B[0], v => setPb([v, B[1]]), "Period B start")}–{yearInput(B[1], v => setPb([B[0], v]), "Period B end")}</div>
                    {analysis.comp ? <p className="text-ink-2">Mean A {fmtNum(analysis.comp.a.mean, 3)} (n={analysis.comp.a.n}) → B {fmtNum(analysis.comp.b.mean, 3)} (n={analysis.comp.b.n}); difference <span className="num text-ink">{fmtSigned(analysis.comp.difference, 3)}</span>, {fmtP(analysis.comp.pValue)}</p> : <p className="text-warn">{analysis.compErr}</p>}
                  </Result>
                  <Result title="Change-point (Pettitt test)">
                    {analysis.cp ? <>
                      <p className="num text-xl text-ink">{yearOf(analysis.cp.time)}</p>
                      <p>Most likely shift after {yearOf(analysis.cp.time)}: mean {fmtNum(analysis.cp.before, 3)} → {fmtNum(analysis.cp.after, 3)} · {fmtP(analysis.cp.pValue)}</p>
                      <p>{analysis.cp.pValue < 0.05 ? "Significant at 5 %. A shift can also reflect a smooth trend or a change in measurement method." : "No significant single shift detected."}</p>
                    </> : <p>Needs at least 8 observations.</p>}
                  </Result>
                </div>
                <p className="mt-3 text-xs text-mute">Analysed period: {analysis.sel.length ? `${yearOf(analysis.sel[0][0])}–${yearOf(analysis.sel[analysis.sel.length - 1][0])}` : "—"}, {analysis.sel.length} observations. {data.data.note}</p>
                <SourceLine source={sources.status === "ready" ? sources.data.get(data.data.source) : undefined} />
              </div>
              <div className="mt-4"><Callout title="Statistical caveats">Trends use ordinary least squares with an effective sample size adjusted for lag-1 autocorrelation; this is a standard but simple correction. The Welch test assumes independent observations, which climate series rarely are, so its p-value is optimistic. Statistical association between periods or with other indicators does not establish cause.</Callout></div>
            </Section>
          )}
        </>
      )}
    </div>
  );
}

function Result({ title, children }: { title: string; children: React.ReactNode }) {
  return <div className="rounded-xl border border-line bg-charcoal/50 p-4 text-xs text-mute"><p className="mb-2 text-[10px] uppercase tracking-wider text-lime-dim">{title}</p><div className="space-y-1">{children}</div></div>;
}
