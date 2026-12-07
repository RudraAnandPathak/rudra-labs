import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Chart, { axis } from "../components/Chart";
import CountryPicker from "../components/CountryPicker";
import { ErrorState, Loading, PageHeader, Section, Segmented, Select, SourceLine } from "../components/ui";
import { api, download, useAsync } from "../lib/data";
import { CATEGORY_META, fmt, fmtP, fmtSigned } from "../lib/format";
import { cagr, pctChange, toCsv } from "../lib/shared/stats";
import { comparePeriods, movingAverage, olsTrend, pettitt } from "../lib/shared/timeseries";
import type { Series } from "../lib/shared/types";

const COLORS = ["#3d8bff", "#ffb020", "#3ccf91", "#a48bff", "#ff6b5e", "#2fc4d6", "#f2f5fa"];

/** Verified, sourced annotations only. Each is shown for the categories it is relevant to. */
export const ANNOTATIONS = [
  { year: 2011, short: "Fukushima", label: "Fukushima Daiichi accident (11 Mar 2011)", categories: ["energy"], source: "IAEA", url: "https://www.iaea.org/topics/response/fukushima-daiichi-nuclear-accident" },
  { year: 2015, short: "SDGs adopted", label: "2030 Agenda & SDGs adopted (25–27 Sep 2015)", categories: ["energy", "water", "digital", "urban"], source: "United Nations", url: "https://sdgs.un.org/2030agenda" },
  { year: 2020, short: "COVID-19 pandemic", label: "WHO characterises COVID-19 as a pandemic (11 Mar 2020)", categories: ["transport", "energy", "digital"], source: "WHO", url: "https://www.who.int/director-general/speeches/detail/who-director-general-s-opening-remarks-at-the-media-briefing-on-covid-19---11-march-2020" },
];

type Mode = "value" | "index" | "yoy";

export default function History() {
  const [params] = useSearchParams();
  const index = useAsync(() => Promise.all([api.indicatorIndex(), api.countries()]));
  const [indId, setIndId] = useState(params.get("ind") ?? "elec_access");
  const initial = (params.get("c") ?? "WLD,IND,KEN").split(",").filter(s => /^[A-Z]{3}$/.test(s)).slice(0, 7);
  const [sel, setSel] = useState<string[]>(initial);
  const [range, setRange] = useState<[number, number]>([1990, 2025]);
  const [mode, setMode] = useState<Mode>("value");
  const [ma, setMa] = useState(1);
  const [notes, setNotes] = useState(true);
  const ind = useAsync(() => api.indicator(indId), [indId]);

  const idx = index.status === "ready" ? index.data[1] : null;
  const groupNames = useMemo(() => new Map(idx?.groups.map(g => [g.code, g.name.trim()]) ?? []), [idx]);
  const name = (c: string) => groupNames.get(c) ?? idx?.countries.find(x => x.iso3 === c)?.name ?? c;
  const pickable = useMemo(() => idx ? [...idx.groups.filter(g => !["HIC", "LIC", "LMC", "UMC"].includes(g.code)).map(g => ({ iso3: g.code, iso2: "", name: `${g.name.trim()} (aggregate)`, region: "", income: "", capital: null, lon: null, lat: null, in_map: false })), ...idx.countries] : [], [idx]);

  const series = useMemo(() => {
    if (ind.status !== "ready") return [];
    const d = ind.data;
    return sel.map(c => {
      const raw: Series = (d.data[c] ?? d.groups[c] ?? []).filter(([y]) => y >= range[0] && y <= range[1]);
      let vals: Series = raw;
      if (mode === "index" && raw.length) { const b = raw[0][1]; vals = b === 0 ? [] : raw.map(([y, v]) => [y, (v / b) * 100]); }
      if (mode === "yoy") vals = raw.slice(1).flatMap(([y, v], i) => (y - raw[i][0] === 1 && raw[i][1] !== 0 ? [[y, ((v - raw[i][1]) / Math.abs(raw[i][1])) * 100] as [number, number]] : []));
      const smooth = ma > 1 ? movingAverage(vals.map(v => v[1]), ma) : null;
      let trend = null, cp = null;
      try { if (raw.length >= 5) trend = olsTrend(raw.map(r => r[0]), raw.map(r => r[1])); } catch { /* constant series */ }
      cp = pettitt(raw);
      const first = raw[0], last = raw[raw.length - 1];
      return { c, raw, vals, smooth, trend, cp, first, last, pct: first && last ? pctChange(first[1], last[1]) : null, cagr: first && last ? cagr(first[1], last[1], last[0] - first[0]) : null };
    });
  }, [ind, sel, range, mode, ma]);

  const option = useMemo(() => {
    if (ind.status !== "ready") return null;
    const d = ind.data;
    const unit = mode === "value" ? d.unit : mode === "index" ? `Index (first year = 100)` : "% change on previous year";
    const ann = notes ? ANNOTATIONS.filter(a => a.categories.includes(d.category) && a.year >= range[0] && a.year <= range[1]) : [];
    return {
      legend: { type: "scroll", top: 0, left: 0, right: 0 }, grid: { top: 44, left: 60, right: 24, bottom: 60 },
      tooltip: { trigger: "axis", valueFormatter: (v: number) => (v === null || v === undefined ? "—" : fmt(v, 2)) },
      xAxis: axis({ type: "value", min: range[0], max: range[1], axisLabel: { ...axis().axisLabel, formatter: String } }),
      yAxis: axis({ type: "value", name: unit, scale: mode !== "yoy" }),
      dataZoom: [{ type: "inside" }, { type: "slider", height: 18, bottom: 8, borderColor: "#2b384b", fillerColor: "rgba(61,139,255,0.15)", textStyle: { color: "#8592a6" } }],
      series: series.flatMap((s, i) => {
        const out: Record<string, unknown>[] = [{ name: name(s.c), type: "line", showSymbol: s.vals.length < 20, symbolSize: 4, color: COLORS[i], lineStyle: { width: ma > 1 ? 1 : 2, opacity: ma > 1 ? 0.45 : 1 }, data: s.vals,
          ...(i === 0 && ann.length ? { markLine: { symbol: "none", silent: true, label: { color: "#8592a6", fontSize: 10, formatter: (p: { data: { name: string } }) => p.data.name, position: "end" }, lineStyle: { color: "#ffb020", type: "dotted", opacity: 0.6 }, data: ann.map(a => ({ xAxis: a.year, name: a.short })) } } : {}) }];
        if (s.smooth) out.push({ name: `${name(s.c)} (${ma}-yr avg)`, type: "line", showSymbol: false, color: COLORS[i], lineStyle: { width: 2.2 }, data: s.vals.map((v, j) => [v[0], s.smooth![j]]) });
        return out;
      }),
    };
  }, [ind, series, mode, ma, notes, range]); // eslint-disable-line react-hooks/exhaustive-deps

  if (index.status === "loading") return <Loading />;
  if (index.status === "error") return <ErrorState message={index.error} onRetry={index.reload} />;
  const list = index.data[0];
  const cats = [...new Set(list.map(i => i.category))];

  const exportCsv = () => {
    if (ind.status !== "ready") return;
    const years = [...new Set(series.flatMap(s => s.raw.map(r => r[0])))].sort((a, b) => a - b);
    download(`aegisgrid_history_${indId}.csv`, toCsv([
      ["# " + ind.data.title, ind.data.unit, ind.data.provider, ind.data.origin_url, `collected ${ind.data.collected_at}`],
      ["year", ...sel.map(c => `${c} (${name(c)})`)],
      ...years.map(y => [y, ...series.map(s => s.raw.find(r => r[0] === y)?.[1] ?? "")]),
    ]));
  };

  const d = ind.status === "ready" ? ind.data : null;
  const lead = series[0];
  let cmp = null;
  try { if (lead && lead.raw.length >= 8) { const mid = Math.floor((lead.raw[0][0] + lead.raw[lead.raw.length - 1][0]) / 2); cmp = comparePeriods(lead.raw, [lead.raw[0][0], mid], [mid + 1, lead.raw[lead.raw.length - 1][0]]); } } catch { cmp = null; }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader kicker="Module 10 · Historical Explorer" title="Historical Explorer">
        Long-run series for any indicator, country or published aggregate. Re-base to an index, show year-on-year change, smooth with a moving average and test for trends and change points. Only sourced events are annotated.
      </PageHeader>

      <div className="panel panel-pad grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Select label="Indicator" value={indId} onChange={setIndId} className="xl:col-span-2">
          {cats.map(c => <optgroup key={c} label={CATEGORY_META[c]?.label ?? c}>{list.filter(i => i.category === c).map(i => <option key={i.id} value={i.id}>{i.title}</option>)}</optgroup>)}
        </Select>
        <div className="xl:col-span-2"><CountryPicker countries={pickable} value={sel} onChange={setSel} max={7} label="Countries & aggregates" /></div>
        <div className="flex gap-3">
          <label className="flex-1 text-sm text-steel">From<input type="number" className="field mt-1" min={1960} max={range[1] - 2} value={range[0]} onChange={e => { const v = Number(e.target.value); if (v >= 1960 && v < range[1] - 1) setRange([v, range[1]]); }} /></label>
          <label className="flex-1 text-sm text-steel">To<input type="number" className="field mt-1" min={range[0] + 2} max={2025} value={range[1]} onChange={e => { const v = Number(e.target.value); if (v <= 2025 && v > range[0] + 1) setRange([range[0], v]); }} /></label>
        </div>
        <div><div className="label mb-1">Show</div><Segmented label="Display mode" value={mode} onChange={setMode} options={[{ value: "value", label: "Values" }, { value: "index", label: "Index" }, { value: "yoy", label: "YoY %" }]} /></div>
        <div><div className="label mb-1">Moving average</div><Segmented label="Moving average window" value={String(ma) as "1" | "3" | "5"} onChange={v => setMa(Number(v))} options={[{ value: "1", label: "Off" }, { value: "3", label: "3 yr" }, { value: "5", label: "5 yr" }]} /></div>
        <label className="flex items-center gap-2 self-end text-sm text-steel"><input type="checkbox" checked={notes} onChange={e => setNotes(e.target.checked)} className="accent-[#3d8bff]" /> Sourced event annotations</label>
      </div>

      {ind.status === "loading" && <Loading />}
      {ind.status === "error" && <ErrorState message={ind.error} onRetry={ind.reload} />}
      {d && option && (
        <Section title={d.title} kicker={`${d.unit} · ${d.provider}`} aside={<button className="chip" onClick={exportCsv}>CSV</button>}>
          <Chart option={option} height={420} ariaLabel={`${d.title} over time`} />
          {series.some(s => !s.raw.length) && <p className="mt-2 text-xs text-amber">No data in this range for {series.filter(s => !s.raw.length).map(s => name(s.c)).join(", ")}.</p>}
          {mode === "yoy" && <p className="mt-2 text-xs text-fog">Year-on-year change is only computed between consecutive reported years.</p>}
          <SourceLine sources={[{ name: d.title, provider: d.provider, origin_url: d.origin_url, collected_at: d.collected_at, delivery: "snapshot" }]} />
          {notes && ANNOTATIONS.some(a => a.categories.includes(d.category)) && (
            <ul className="mt-2 text-[11px] text-fog">{ANNOTATIONS.filter(a => a.categories.includes(d.category)).map(a => <li key={a.year}>{a.year}: {a.label} – <a className="link" href={a.url} target="_blank" rel="noopener noreferrer">{a.source}</a>. Shown for context; no effect is implied.</li>)}</ul>
          )}
        </Section>
      )}

      {d && (
        <Section title="Change and trend statistics" kicker={`Over ${range[0]}–${range[1]}, on reported values`}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead><tr><th className="th">Series</th><th className="th text-right">First</th><th className="th text-right">Latest</th><th className="th text-right">Change</th><th className="th text-right">% change</th><th className="th text-right">CAGR</th><th className="th text-right">Trend / decade</th><th className="th">Change point (Pettitt)</th></tr></thead>
              <tbody>{series.map((s, i) => (
                <tr key={s.c}>
                  <td className="td"><span className="mr-2 inline-block h-2 w-2 rounded-full" style={{ background: COLORS[i] }} />{name(s.c)}</td>
                  <td className="td num text-right text-fog">{s.first ? `${fmt(s.first[1])} (${s.first[0]})` : "—"}</td>
                  <td className="td num text-right">{s.last ? `${fmt(s.last[1])} (${s.last[0]})` : "—"}</td>
                  <td className="td num text-right">{s.first && s.last ? fmtSigned(s.last[1] - s.first[1]) : "—"}</td>
                  <td className="td num text-right">{s.pct === null ? "—" : `${fmtSigned(s.pct)}%`}</td>
                  <td className="td num text-right text-fog">{s.cagr === null ? "—" : `${fmtSigned(s.cagr, 2)}%/yr`}</td>
                  <td className="td num text-right">{s.trend ? <>{fmtSigned(s.trend.slope * 10, 2)} <span className="text-[10px] text-fog">{fmtP(s.trend.pValue)}</span></> : "—"}</td>
                  <td className="td text-xs text-fog">{s.cp && s.cp.pValue < 0.05 ? `after ${s.cp.time}: mean ${fmt(s.cp.before)} → ${fmt(s.cp.after)} (${fmtP(s.cp.pValue)})` : s.raw.length < 8 ? "too few points" : "none significant"}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          {cmp && lead && <p className="mt-3 text-sm text-steel">{name(lead.c)}: mean {fmt(cmp.a.mean)} in {cmp.a.start}–{cmp.a.end} vs {fmt(cmp.b.mean)} in {cmp.b.start}–{cmp.b.end} (difference {fmtSigned(cmp.difference)}, Welch {fmtP(cmp.pValue)}).</p>}
          <p className="mt-2 text-[11px] text-fog">Trend: least-squares slope with standard errors adjusted for lag-1 autocorrelation. Welch and Pettitt tests assume independent observations, which annual infrastructure series often violate – treat p-values as indicative. CAGR uses the first and latest reported values.</p>
        </Section>
      )}
    </div>
  );
}
