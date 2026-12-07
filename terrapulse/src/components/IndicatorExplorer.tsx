import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import Chart, { axis } from "./Chart";
import CountrySearch from "./CountrySearch";
import { EmptyState, ErrorState, InfoTip, Loading, SourceLine } from "./ui";
import { api, useAsync, useSources } from "../lib/data";
import { fmtNum, RAMPS } from "../lib/format";
import type { CountryInfo, Indicator } from "../lib/shared/types";
import { makeStops } from "../lib/colors";
export { makeStops };

const MapView = lazy(() => import("./MapView"));

export interface IndicatorChoice { id: string; label: string; ramp: keyof typeof RAMPS; diverging?: boolean; higherIsWorse?: boolean; note?: string }

const PALETTE = ["#b5df63", "#5fd0d6", "#e6b450", "#b2a2e8"];

export default function IndicatorExplorer({ choices, initialCountries = [], heading }: { choices: IndicatorChoice[]; initialCountries?: string[]; heading?: string }) {
  const [sel, setSel] = useState(choices[0].id);
  const choice = choices.find(c => c.id === sel)!;
  const ind = useAsync(() => api.indicator(sel), [sel]);
  const countries = useAsync(() => api.countries());
  const sources = useSources();
  const [year, setYear] = useState<number | null>(null);
  const [picked, setPicked] = useState<string[]>(initialCountries);
  const [fit, setFit] = useState<[number, number, number, number] | null>(null);

  useEffect(() => { if (ind.status === "ready" && ind.data.years) setYear(ind.data.years[1]); }, [ind.status, sel]); // eslint-disable-line react-hooks/exhaustive-deps

  const data = ind.status === "ready" ? ind.data : null;
  const cmap = useMemo(() => new Map((countries.status === "ready" ? countries.data : []).map(c => [c.iso3, c])), [countries]);

  const yearValues = useMemo(() => {
    if (!data || year === null) return {} as Record<string, number>;
    const out: Record<string, number> = {};
    for (const [iso, s] of Object.entries(data.data)) { const p = s.find(([y]) => y === year); if (p) out[iso] = p[1]; }
    return out;
  }, [data, year]);

  const choro = useMemo(() => {
    const vals = Object.values(yearValues);
    if (!vals.length) return null;
    return { values: yearValues, stops: makeStops(vals, RAMPS[choice.ramp], choice.diverging), label: data?.title ?? "" };
  }, [yearValues, choice, data]);

  const ranking = useMemo(() => Object.entries(yearValues).filter(([iso]) => cmap.has(iso)).sort((a, b) => b[1] - a[1]), [yearValues, cmap]);

  const toggle = (iso: string) => setPicked(p => (p.includes(iso) ? p.filter(x => x !== iso) : [...p.slice(-3), iso]));

  if (ind.status === "error") return <ErrorState message={ind.error} onRetry={ind.reload} />;
  const src = sources.status === "ready" && data ? sources.data.get(data.source) : undefined;
  const geoCovered = data ? Object.keys(data.data).filter(i => cmap.has(i)).length : 0;

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4 md:px-6">
        <div>
          {heading && <p className="eyebrow">{heading}</p>}
          <div className="mt-1 flex flex-wrap gap-2">
            {choices.map(c => <button key={c.id} className={`chip ${c.id === sel ? "chip-on" : ""}`} aria-pressed={c.id === sel} onClick={() => setSel(c.id)}>{c.label}</button>)}
          </div>
        </div>
        {countries.status === "ready" && <CountrySearch className="w-full sm:w-64" countries={countries.data} onSelect={(c: CountryInfo) => { toggle(c.iso3); setFit(c.bbox); }} placeholder="Add a country to compare…" />}
      </div>
      {!data ? <Loading /> : (
        <div className="grid lg:grid-cols-[1.5fr_1fr]">
          <div className="relative min-h-[380px] border-b border-line lg:border-b-0 lg:border-r">
            <Suspense fallback={<Loading label="Loading map" />}>
              <MapView className="h-[380px] lg:h-[460px]" ariaLabel={`Map of ${data.title} by country`} choropleth={choro}
                selectedIso={picked[picked.length - 1] ?? null} fitBounds={fit}
                onCountryClick={iso => { if (data.data[iso]) toggle(iso); }} />
            </Suspense>
            {choro && <Legend stops={choro.stops} unit={data.unit} year={year} />}
          </div>
          <div className="flex flex-col p-4 md:p-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-medium text-ink">{data.title}<InfoTip>{choice.note ?? src?.methodology}</InfoTip></h3>
              {data.years && year !== null && (
                <label className="flex items-center gap-2 text-xs text-mute">
                  <span className="num text-ink">{year}</span>
                  <input aria-label="Year" type="range" min={data.years[0]} max={data.years[1]} value={year} onChange={e => setYear(Number(e.target.value))} className="w-28 accent-[#b5df63]" />
                </label>
              )}
            </div>
            <p className="mt-1 text-xs text-mute">{ranking.length} of {geoCovered} mapped countries report a value for {year}. Countries without data are left uncoloured. Click a country to compare it.</p>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <RankList title={choice.higherIsWorse === false ? "Highest" : "Highest values"} rows={ranking.slice(0, 6)} cmap={cmap} unit={data.unit} onPick={toggle} />
              <RankList title="Lowest values" rows={ranking.slice(-6).reverse()} cmap={cmap} unit={data.unit} onPick={toggle} />
            </div>
            <Regions data={data} />
          </div>
        </div>
      )}
      {data && (
        <div className="border-t border-line p-4 md:px-6">
          {picked.filter(i => data.data[i]).length === 0 ? (
            <EmptyState title="Select countries to see their history">Click the map, a ranking row or use the search box. Up to four countries can be compared.</EmptyState>
          ) : <CountryHistory data={data} picked={picked} cmap={cmap} onRemove={toggle} />}
          {picked.some(i => !data.data[i]) && (
            <p className="mt-2 text-xs text-warn">No {data.title.toLowerCase()} data for: {picked.filter(i => !data.data[i]).map(i => cmap.get(i)?.name ?? i).join(", ")}.</p>
          )}
          <SourceLine source={src} />
        </div>
      )}
    </div>
  );
}

function Legend({ stops, unit, year }: { stops: [number, string][]; unit: string; year: number | null }) {
  return (
    <div className="pointer-events-none absolute bottom-3 left-3 rounded-xl border border-line bg-midnight/85 p-3 backdrop-blur">
      <p className="mb-1.5 text-[10px] uppercase tracking-wider text-mute">{unit} · {year}</p>
      <div className="h-2 w-48 rounded-full" style={{ background: `linear-gradient(90deg, ${stops.map(s => s[1]).join(",")})` }} />
      <div className="mt-1 flex justify-between font-mono text-[10px] text-ink-2"><span>{fmtNum(stops[0][0], 1)}</span><span>{fmtNum(stops[stops.length - 1][0], 1)}</span></div>
      <p className="mt-1 flex items-center gap-1 text-[10px] text-mute"><span className="inline-block h-2 w-3 rounded-sm border border-mute/50" /> No data</p>
    </div>
  );
}

function RankList({ title, rows, cmap, unit, onPick }: { title: string; rows: [string, number][]; cmap: Map<string, CountryInfo>; unit: string; onPick: (iso: string) => void }) {
  return (
    <div>
      <p className="mb-1 text-[10px] uppercase tracking-wider text-mute">{title}</p>
      <ol className="space-y-1">
        {rows.map(([iso, v]) => (
          <li key={iso}>
            <button onClick={() => onPick(iso)} className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1 text-left text-xs text-ink-2 hover:bg-forest">
              <span className="truncate">{cmap.get(iso)?.name ?? iso}</span><span className="num shrink-0 text-ink" title={unit}>{fmtNum(v, 1)}</span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Regions({ data }: { data: Indicator }) {
  const rows = Object.entries(data.regions_latest).sort((a, b) => b[1].value - a[1].value);
  if (!rows.length) return null;
  const method = { sum: "sum of countries", mean: "unweighted mean of countries", pop_weighted: "population-weighted mean" }[data.aggregation];
  return (
    <div className="mt-4">
      <p className="mb-1 text-[10px] uppercase tracking-wider text-mute">By continent · {data.regions_year} · {method}<InfoTip>Regional values aggregate countries reporting in {data.regions_year}. Coverage shows how many countries in each region contributed; partial coverage understates sums.</InfoTip></p>
      <div className="space-y-1">
        {rows.map(([r, v]) => (
          <div key={r} className="flex items-center justify-between text-xs">
            <span className="text-ink-2">{r}</span>
            <span className="num text-ink">{fmtNum(v.value, 1)} <span className="text-mute">({v.countries_with_data}/{v.countries_total})</span></span>
          </div>
        ))}
      </div>
    </div>
  );
}

function CountryHistory({ data, picked, cmap, onRemove }: { data: Indicator; picked: string[]; cmap: Map<string, CountryInfo>; onRemove: (iso: string) => void }) {
  const isos = picked.filter(i => data.data[i]);
  const years = [...new Set(isos.flatMap(i => data.data[i].map(p => p[0])))].sort((a, b) => a - b);
  const series = isos.map((iso, k) => {
    const m = new Map(data.data[iso]);
    return { name: cmap.get(iso)?.name ?? iso, type: "line", showSymbol: years.length < 30, symbolSize: 4, connectNulls: false,
      data: years.map(y => m.get(y) ?? null), lineStyle: { width: 2, color: PALETTE[k] }, itemStyle: { color: PALETTE[k] } };
  });
  if (data.world.length) {
    const wm = new Map(data.world);
    series.push({ name: "World", type: "line", showSymbol: false, symbolSize: 0, connectNulls: true, data: years.map(y => wm.get(y) ?? null), lineStyle: { width: 1.5, color: "#82958b" }, itemStyle: { color: "#82958b" } });
  }
  const option = {
    legend: { show: true }, grid: { left: 60, right: 16, top: 34, bottom: 30 },
    tooltip: { trigger: "axis", valueFormatter: (v: number) => (v === null ? "no data" : `${fmtNum(v, 2)} ${data.unit}`) },
    xAxis: axis({ type: "category", data: years }), yAxis: axis({ type: "value", scale: true, name: data.unit, nameTextStyle: { color: "#82958b", fontSize: 10 } }),
    dataZoom: [{ type: "inside" }], series,
  };
  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-2">
        {isos.map((iso, k) => (
          <button key={iso} className="chip" onClick={() => onRemove(iso)} aria-label={`Remove ${cmap.get(iso)?.name}`}>
            <span className="h-2 w-2 rounded-full" style={{ background: PALETTE[k] }} />{cmap.get(iso)?.name} ×
          </button>
        ))}
      </div>
      <Chart option={option} height={280} ariaLabel={`${data.title} history for ${isos.map(i => cmap.get(i)?.name).join(", ")}`} />
    </div>
  );
}
