import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Chart, { axis } from "./Chart";
import CountryPicker from "./CountryPicker";
import { EmptyState, ErrorState, InfoTip, Legend, Loading, SourceLine } from "./ui";
import { api, download, useAsync, useCatalogMap } from "../lib/data";
import { CATEGORY_META, RAMPS, fmt } from "../lib/format";
import { makeStops } from "../lib/colors";
import { latestAtOrBefore, toCsv } from "../lib/shared/stats";
import type { Country } from "../lib/shared/types";

const MapView = lazy(() => import("./MapView"));

export interface IndicatorChoice { id: string; label: string; ramp?: keyof typeof RAMPS; note?: string }
const LINE_COLORS = ["#3d8bff", "#ffb020", "#3ccf91", "#a48bff", "#ff6b5e", "#2fc4d6"];
const MAX_AGE = 5;

/**
 * Choropleth + ranking + country trend explorer used by the Energy, Transport, Water and Digital modules.
 * The map shows each country's latest value at or before the selected year, no more than MAX_AGE years older.
 */
export default function IndicatorExplorer({ choices, initialCountries = ["IND", "BRA", "NGA"], title }: { choices: IndicatorChoice[]; initialCountries?: string[]; title: string }) {
  const [sel, setSel] = useState(choices[0].id);
  const choice = choices.find(c => c.id === sel)!;
  const ind = useAsync(() => api.indicator(sel), [sel]);
  const countries = useAsync(() => api.countries());
  const catalog = useCatalogMap();
  const [year, setYear] = useState<number | null>(null);
  const [picked, setPicked] = useState<string[]>(initialCountries);
  const [selectedIso, setSelectedIso] = useState<string | null>(null);

  useEffect(() => { if (ind.status === "ready" && ind.data.years) setYear(ind.data.years[1]); }, [ind.status, sel]); // eslint-disable-line react-hooks/exhaustive-deps

  const data = ind.status === "ready" ? ind.data : null;
  const cmap = useMemo(() => new Map<string, Country>((countries.status === "ready" ? countries.data.countries : []).map(c => [c.iso3, c])), [countries]);

  const snapshot = useMemo(() => {
    if (!data || year === null) return [] as { iso: string; v: number; y: number }[];
    const out: { iso: string; v: number; y: number }[] = [];
    for (const [iso, s] of Object.entries(data.data)) {
      if (!cmap.has(iso)) continue;
      const p = latestAtOrBefore(s, year, MAX_AGE);
      if (p) out.push({ iso, v: p[1], y: p[0] });
    }
    return out.sort((a, b) => (data.higher_is === "worse" ? a.v - b.v : b.v - a.v));
  }, [data, year, cmap]);

  const choro = useMemo(() => {
    if (!snapshot.length) return null;
    const values = Object.fromEntries(snapshot.map(r => [r.iso, r.v]));
    return { values, stops: makeStops(snapshot.map(r => r.v), RAMPS[choice.ramp ?? "volt"]) };
  }, [snapshot, choice]);

  const exactYear = snapshot.filter(r => r.y === year).length;

  const chartOption = useMemo(() => {
    if (!data) return null;
    const series = picked.filter(iso => data.data[iso]?.length).map((iso, i) => ({
      name: cmap.get(iso)?.name ?? iso, type: "line", showSymbol: false, smooth: false, lineStyle: { width: 2 }, color: LINE_COLORS[i % LINE_COLORS.length],
      data: data.data[iso].map(([y, v]) => [y, v]),
    }));
    if (data.groups.WLD?.length) series.push({ name: "World (published aggregate)", type: "line", showSymbol: false, smooth: false, lineStyle: { width: 1.5, type: "dashed" } as never, color: "#8592a6", data: data.groups.WLD.map(([y, v]) => [y, v]) });
    return {
      legend: { type: "scroll", top: 0, left: 0, right: 0 }, grid: { top: 40, left: 56 },
      tooltip: { trigger: "axis", valueFormatter: (v: number) => `${fmt(v, 2)} ${data.unit}` },
      xAxis: axis({ type: "value", min: "dataMin", max: "dataMax", axisLabel: { ...axis().axisLabel, formatter: (v: number) => String(v) } }),
      yAxis: axis({ type: "value", name: data.unit, scale: true }),
      series,
    };
  }, [data, picked, cmap]);

  if (ind.status === "error") return <ErrorState message={ind.error} onRetry={ind.reload} />;
  const src = catalog.status === "ready" && data ? catalog.data.get(data.source_id) : undefined;
  const yrs = data?.years;
  const missingPicked = data ? picked.filter(iso => !data.data[iso]?.length) : [];

  const exportCsv = () => {
    if (!data || year === null) return;
    const rows = [["iso3", "country", "indicator", "unit", "value", "value_year", "selected_year", "source", "source_url"],
      ...snapshot.map(r => [r.iso, cmap.get(r.iso)?.name ?? r.iso, data.title, data.unit, r.v, r.y, year, data.provider, data.origin_url])];
    download(`aegisgrid_${data.id}_${year}.csv`, toCsv(rows));
  };

  return (
    <section className="panel overflow-hidden" aria-label={title}>
      <div className="flex flex-col gap-3 border-b border-rule p-4 md:px-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
          <span className="label" style={{ color: data ? CATEGORY_META[data.category]?.color : undefined }}>{data ? CATEGORY_META[data.category]?.label : ""} indicators</span>
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Indicator">
          {choices.map(c => <button key={c.id} className={`chip ${c.id === sel ? "chip-on" : ""}`} aria-pressed={c.id === sel} onClick={() => setSel(c.id)}>{c.label}</button>)}
        </div>
      </div>

      {!data || year === null ? <div className="p-5"><Loading /></div> : (
        <div className="grid lg:grid-cols-[1fr_340px]">
          <div className="min-w-0 border-rule lg:border-r">
            <div className="flex flex-wrap items-end justify-between gap-3 p-4 md:px-5">
              <div className="min-w-0">
                <div className="font-medium">{data.title} <InfoTip text={`${data.description} ${data.limitations.join(" ")}`} /></div>
                <div className="text-xs text-fog">{data.unit} · {data.code} · {data.provider}</div>
                {choice.note && <div className="mt-1 text-xs text-amber">{choice.note}</div>}
              </div>
              {yrs && (
                <div className="flex items-center gap-3">
                  <label htmlFor={`yr-${data.id}`} className="label">Year</label>
                  <input id={`yr-${data.id}`} type="range" min={yrs[0]} max={yrs[1]} value={year} onChange={e => setYear(Number(e.target.value))} className="w-40 accent-[#3d8bff]" />
                  <span className="num w-12 text-right text-lg text-amber">{year}</span>
                </div>
              )}
            </div>
            <div className="relative h-[380px] border-y border-rule md:h-[440px]">
              <Suspense fallback={<div className="p-5"><Loading label="Loading map" /></div>}>
                <MapView className="absolute inset-0" ariaLabel={`Map of ${data.title} by country`} choropleth={choro} selectedIso={selectedIso}
                  onCountryClick={iso => { setSelectedIso(iso); if (data.data[iso] && !picked.includes(iso)) setPicked(p => [...p.slice(-4), iso]); }} />
              </Suspense>
              {choro && <div className="pointer-events-none absolute bottom-3 left-3"><Legend stops={choro.stops} unit={data.unit} /></div>}
            </div>
            <div className="px-4 py-2 text-[11px] text-fog md:px-5">
              {snapshot.length} countries shown: {exactYear} with a {year} value, {snapshot.length - exactYear} using the latest value from up to {MAX_AGE} years earlier. Countries with no value in that window are left unshaded, not treated as zero. Click a country to add it to the chart.
            </div>
          </div>

          <div className="flex max-h-[560px] flex-col">
            <div className="flex items-center justify-between border-b border-rule px-4 py-3">
              <span className="label">Ranking · {year}</span>
              <button className="chip" onClick={exportCsv}>CSV</button>
            </div>
            <ol className="flex-1 overflow-y-auto" aria-label={`Countries ranked by ${data.title}`}>
              {snapshot.length === 0 && <li className="p-4"><EmptyState title="No values in this window">Try a later year.</EmptyState></li>}
              {snapshot.map((r, i) => (
                <li key={r.iso}>
                  <button onClick={() => { setSelectedIso(r.iso); if (!picked.includes(r.iso)) setPicked(p => [...p.slice(-4), r.iso]); }}
                    className={`flex w-full items-center gap-3 px-4 py-1.5 text-left text-sm hover:bg-panel-2 ${selectedIso === r.iso ? "bg-volt/10" : ""}`}>
                    <span className="num w-7 text-[11px] text-fog">{i + 1}</span>
                    <span className="flex-1 truncate text-steel">{cmap.get(r.iso)?.name}</span>
                    <span className="num text-snow">{fmt(r.v)}</span>
                    {r.y !== year && <span className="num text-[10px] text-amber" title="Latest available year">’{String(r.y).slice(2)}</span>}
                  </button>
                </li>
              ))}
            </ol>
          </div>

          <div className="border-t border-rule p-4 md:px-5 lg:col-span-2">
            <div className="mb-3 grid gap-3 md:grid-cols-[minmax(0,420px)_1fr] md:items-end">
              <CountryPicker countries={[...cmap.values()]} value={picked} onChange={setPicked} max={6} label="Compare countries over time" />
              <div className="text-xs text-fog">
                {missingPicked.length > 0 && <span className="text-amber">No data for {missingPicked.map(i => cmap.get(i)?.name ?? i).join(", ")}. </span>}
                Data coverage: {data.missing.countries_with_any} of {data.missing.countries_total} economies have at least one value; median latest year {data.missing.median_latest_year ?? "—"}.
                {" "}<Link className="link" to={`/history?ind=${data.id}&c=${picked.join(",")}`}>Open in Historical Explorer</Link>
              </div>
            </div>
            {chartOption && <Chart option={chartOption} height={300} ariaLabel={`${data.title} over time for selected countries`} />}
            <SourceLine sources={[src]} extra={data.limitations[0]} />
          </div>
        </div>
      )}
    </section>
  );
}
