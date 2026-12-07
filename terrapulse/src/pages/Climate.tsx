import { lazy, Suspense, useMemo, useState } from "react";
import Chart, { axis } from "../components/Chart";
import CountrySearch from "../components/CountrySearch";
import IndicatorExplorer from "../components/IndicatorExplorer";
import { Callout, ErrorState, InfoTip, KindBadge, Loading, PageHeader, Section, SourceLine } from "../components/ui";
import { api, useAsync, useSources } from "../lib/data";
import { fmtNum, fmtSigned } from "../lib/format";
import { anomalies, olsTrend, type Point } from "../lib/shared/timeseries";

const SeriesPanel = lazy(() => import("../components/SeriesPanel"));
const SSP_COLORS: Record<string, string> = { ssp126: "#5fd0d6", ssp245: "#b5df63", ssp370: "#e6b450", ssp585: "#ef7a5f" };

export default function Climate() {
  return (
    <div>
      <PageHeader eyebrow="Module 07 · Climate Change Observatory" title={<>Observed warming and <span className="italic text-warn">possible futures</span></>}
        intro="Global temperature records from NASA and NOAA, country-level ERA5 reanalysis from Copernicus, and CMIP6 projections under four emissions scenarios. Each chart states whether it shows observations, model-based estimates or projections." />
      <Section kicker="Three kinds of climate data" title="Observed, modelled, projected">
        <div className="grid gap-3 md:grid-cols-3">
          <div className="card card-pad"><KindBadge kind="observed" /><p className="mt-2 text-sm text-ink-2">Measurements and historical observations: station networks, ships, buoys (NASA GISTEMP, NOAA).</p></div>
          <div className="card card-pad"><KindBadge kind="reanalysis" /><p className="mt-2 text-sm text-ink-2">Observations combined with a weather model into complete grids (Copernicus ERA5). Model-based, constrained by observations.</p></div>
          <div className="card card-pad"><KindBadge kind="projection" /><p className="mt-2 text-sm text-ink-2">Simulated futures under assumed emissions scenarios (CMIP6 SSPs). Conditional “what-if” results – never guaranteed outcomes.</p></div>
        </div>
      </Section>
      <Section kicker="Global observations" title="Global, land and ocean temperature">
        <Suspense fallback={<Loading />}>
          <div className="grid gap-4 lg:grid-cols-2">
            <SeriesPanel seriesId="gistemp_global_monthly" title="Global land-ocean anomaly, monthly (NASA GISTEMP, vs 1951–1980)" smoothing={12} zeroLine defaultRange={50} />
            <SeriesPanel seriesId="noaa_land" title="Global land surface anomaly, annual (NOAA, vs 1901–2000)" chartType="bar" zeroLine />
          </div>
        </Suspense>
      </Section>
      <Section kicker="Where warming is fastest" title="Warming by latitude band"><ZonalTrends /></Section>
      <Section kicker="Regional climate" title="Country temperature and precipitation (Copernicus ERA5)">
        <IndicatorExplorer initialCountries={["IND", "BRA"]} choices={[
          { id: "temperature_anomaly", label: "Temperature anomaly", ramp: "diverging", diverging: true, note: "Annual mean 2 m temperature anomaly relative to 1991–2020, ERA5 reanalysis averaged over each country (via Our World in Data)." },
          { id: "precipitation", label: "Annual precipitation", ramp: "water" },
        ]} />
      </Section>
      <Section kicker="Observations vs projections" title="Where a country has been, and where it could go"><Projections /></Section>
      <Section kicker="Extreme weather indicators" title="Recorded climate-related disasters"><Disasters /></Section>
    </div>
  );
}

function ZonalTrends() {
  const st = useAsync(() => api.zonal());
  const sources = useSources();
  const [start, setStart] = useState(1975);
  const rows = useMemo(() => {
    if (st.status !== "ready") return [];
    const bands = ["64N-90N", "44N-64N", "24N-44N", "EQU-24N", "24S-EQU", "44S-24S", "64S-44S", "90S-64S"];
    return bands.map(b => {
      const pts = st.data.zones[b].filter(([y]) => y >= start && y < new Date().getUTCFullYear());
      const t = olsTrend(pts.map(p => p[0]), pts.map(p => p[1]));
      return { band: b, slope: t.slope * 10, lo: t.ci95[0] * 10, hi: t.ci95[1] * 10 };
    });
  }, [st, start]);
  if (st.status === "loading") return <Loading />;
  if (st.status === "error") return <ErrorState message={st.error} />;
  return (
    <div className="card card-pad">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-ink">Linear warming trend per decade, {start}–latest, by latitude band<InfoTip>Trends from NASA GISTEMP zonal annual means with 95 % confidence intervals adjusted for autocorrelation. Polar bands rely on interpolation over sparse stations.</InfoTip></p>
        <label className="flex items-center gap-2 text-xs text-mute">Start year <input type="range" min={1900} max={2000} step={5} value={start} onChange={e => setStart(Number(e.target.value))} className="accent-[#b5df63]" aria-label="Trend start year" /><span className="num text-ink">{start}</span></label>
      </div>
      <Chart height={300} ariaLabel="Warming trend by latitude band" option={{
        grid: { left: 80, right: 20, top: 10, bottom: 30 },
        tooltip: { trigger: "axis", formatter: (p: { dataIndex: number }[]) => { const r = rows[p[0].dataIndex]; return `${r.band}: ${fmtSigned(r.slope, 3)} °C/decade<br/>95% CI ${fmtSigned(r.lo, 3)} to ${fmtSigned(r.hi, 3)}`; } },
        xAxis: axis({ type: "value", name: "°C per decade", nameLocation: "middle", nameGap: 22, nameTextStyle: { color: "#82958b", fontSize: 10 } }),
        yAxis: axis({ type: "category", data: rows.map(r => r.band.replace("EQU", "Eq")), inverse: true }),
        series: [{ type: "bar", data: rows.map(r => ({ value: r.slope, itemStyle: { color: r.slope > 0.3 ? "#e2553f" : r.slope > 0.2 ? "#f29a4a" : "#e6d36b" } })), barWidth: "55%" }],
      }} />
      <p className="text-xs text-mute">The Arctic (64N–90N) warms several times faster than the global average – a pattern known as Arctic amplification, driven partly by loss of reflective snow and sea ice.</p>
      <SourceLine source={sources.status === "ready" ? sources.data.get("gistemp_zonal") : undefined} />
    </div>
  );
}

function Projections() {
  const proj = useAsync(() => api.projections());
  const temp = useAsync(() => api.indicator("temperature_anomaly"));
  const countries = useAsync(() => api.countries());
  const sources = useSources();
  const [iso, setIso] = useState("IND");
  if (proj.status === "error") return <ErrorState message={proj.error} />;
  if (proj.status !== "ready" || temp.status !== "ready" || countries.status !== "ready") return <Loading />;
  const p = proj.data, c = countries.data.find(x => x.iso3 === iso);
  const obs = temp.data.data[iso] as Point[] | undefined;
  let rebased: Point[] = [];
  try { if (obs) rebased = anomalies(obs, 1995, 2014); } catch { rebased = []; }
  const pc = p.data[iso];
  const mid: Record<string, number> = { "2020-2039": 2030, "2040-2059": 2050, "2060-2079": 2070, "2080-2099": 2090 };
  const series: unknown[] = [{ name: "Observed (ERA5, rebased to 1995–2014)", type: "bar", data: rebased.map(r => [Number(r[0]), r[1]]), itemStyle: { color: "#5fd0d6" }, barWidth: 3 }];
  if (pc) for (const ssp of Object.keys(p.scenarios)) {
    if (!pc[ssp]) continue;
    series.push({ name: p.scenarios[ssp], type: "line", data: [[2004.5, 0], ...p.periods.map(per => [mid[per], pc[ssp][per]])], symbolSize: 7,
      lineStyle: { color: SSP_COLORS[ssp], width: 2, type: "dashed" }, itemStyle: { color: SSP_COLORS[ssp] } });
  }
  return (
    <div className="card card-pad">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink">{c?.name ?? iso}: observed annual anomalies and CMIP6 projected change (20-year means), both relative to 1995–2014</p>
        <CountrySearch className="w-60" countries={countries.data} onSelect={x => setIso(x.iso3)} placeholder="Choose a country…" />
      </div>
      {!pc && <p className="mb-2 text-sm text-warn">No CMIP6 projection is available for {c?.name ?? iso} in the World Bank CCKP dataset.</p>}
      <Chart height={340} ariaLabel={`Observed and projected temperature for ${c?.name}`} option={{
        legend: { show: true, type: "scroll" }, grid: { left: 50, right: 16, top: 40, bottom: 30 },
        tooltip: { trigger: "item", formatter: (q: { seriesName: string; value: [number, number] }) => `${q.seriesName}<br/>${q.value[0] === 2004.5 ? "1995–2014 baseline" : q.value[0] > 2025 ? `${q.value[0] - 10}–${q.value[0] + 9} mean` : q.value[0]}: ${fmtSigned(q.value[1], 2)} °C` },
        xAxis: axis({ type: "value", min: 1940, max: 2100, interval: 20, axisLabel: { color: "#82958b", fontSize: 11, formatter: (v: number) => String(v) } }), yAxis: axis({ type: "value", name: "°C vs 1995–2014", nameTextStyle: { color: "#82958b", fontSize: 10 } }),
        series,
      }} />
      {pc && (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[520px] text-xs">
            <thead><tr className="text-left text-mute"><th className="py-1 font-normal">Scenario</th>{p.periods.map(per => <th key={per} className="py-1 text-right font-normal">{per.replace("-", "–")}</th>)}</tr></thead>
            <tbody>{Object.keys(p.scenarios).map(ssp => pc[ssp] && (
              <tr key={ssp} className="border-t border-line/60"><td className="py-1.5 text-ink-2"><span className="mr-2 inline-block h-2 w-2 rounded-full" style={{ background: SSP_COLORS[ssp] }} />{p.scenarios[ssp]}</td>
                {p.periods.map(per => <td key={per} className="num py-1.5 text-right text-ink">{fmtSigned(pc[ssp][per], 2)}</td>)}</tr>
            ))}</tbody>
          </table>
        </div>
      )}
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <Callout tone="warn" title="These are scenario projections, not forecasts">Each line shows the median of the CMIP6 model ensemble <em>if</em> emissions follow that pathway. Individual models disagree, and natural variability means any single year can differ substantially. Observed anomalies were re-expressed against the same 1995–2014 baseline so that both can be compared.</Callout>
        <Callout title="Global context (IPCC AR6)">Relative to 1850–1900, 2011–2020 was {fmtNum(p.ipcc_global.observed_2011_2020.best, 2)} °C warmer (very likely range {p.ipcc_global.observed_2011_2020.range.join("–")} °C). For 2081–2100 the IPCC assesses very likely warming of {Object.entries(p.ipcc_global.very_likely_2081_2100).map(([k, v]) => `${v[0]}–${v[1]} °C under ${k}`).join(", ")}. <a className="link" href={p.ipcc_global.url} target="_blank" rel="noopener noreferrer">IPCC AR6 WG1 SPM</a></Callout>
      </div>
      <SourceLine source={sources.status === "ready" ? sources.data.get("cmip6_projections") : undefined} />
    </div>
  );
}

function Disasters() {
  const st = useAsync(() => api.disasters());
  const sources = useSources();
  if (st.status === "loading") return <Loading />;
  if (st.status === "error") return <ErrorState message={st.error} />;
  const types = Object.keys(st.data.by_type);
  const colors = ["#5fd0d6", "#e6b450", "#b2a2e8", "#ef7a5f", "#b5df63"];
  const years = [...new Set(types.flatMap(t => st.data.by_type[t].map(p => p[0])))].filter(y => y >= 1960 && y < new Date().getUTCFullYear()).sort((a, b) => a - b);
  return (
    <div className="card card-pad">
      <Callout tone="warn" title="Do not read this as a trend in hazards">{st.data.warning} Disaster counts depend on population exposure and reporting, and an event must cause harm to be recorded. For physical trends in extremes, see the IPCC AR6 assessment.</Callout>
      <Chart height={300} className="mt-4" ariaLabel="Recorded disasters by type" option={{
        legend: { show: true }, tooltip: { trigger: "axis" }, grid: { left: 40, right: 10, top: 34, bottom: 30 },
        xAxis: axis({ type: "category", data: years }), yAxis: axis({ type: "value", name: "events" }),
        series: types.map((t, i) => { const m = new Map(st.data.by_type[t]); return { name: t, type: "bar", stack: "d", data: years.map(y => m.get(y) ?? 0), itemStyle: { color: colors[i] } }; }),
      }} />
      <SourceLine source={sources.status === "ready" ? sources.data.get("disasters") : undefined} />
    </div>
  );
}
