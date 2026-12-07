import Chart, { axis } from "./Chart";
import { Callout, KindBadge, Loading } from "./ui";
import { getJson, useAsync } from "../lib/data";
import { fmtNum } from "../lib/format";

interface PointClimate {
  location: { lat: number; lon: number; elevation_m: number | null }; period: string; source: string; source_url: string;
  parameters: Record<string, { label: string; unit: string; monthly: [string, number][]; annual: [number, number][] }>;
}
interface AirQuality { location: { lat: number; lon: number }; time: string; source: string; source_url: string; kind: string; values: Record<string, { value: number | null; unit: string; label: string }> }

/** Location panel for a clicked map point: NASA POWER climate and CAMS air quality via Pages Functions. */
export default function PointInspector({ lat, lon, country }: { lat: number; lon: number; country?: string | null }) {
  const climate = useAsync(() => getJson<PointClimate>(`/api/live/point-climate?lat=${lat.toFixed(3)}&lon=${lon.toFixed(3)}`, { live: true }), [lat, lon]);
  const air = useAsync(() => getJson<AirQuality>(`/api/live/air-quality?lat=${lat.toFixed(3)}&lon=${lon.toFixed(3)}`, { live: true }), [lat, lon]);

  return (
    <div className="space-y-4">
      <div>
        <p className="eyebrow">Selected location</p>
        <p className="num mt-1 text-sm text-ink">{lat.toFixed(3)}°, {lon.toFixed(3)}°{country ? <span className="ml-2 font-sans text-ink-2">· {country}</span> : <span className="ml-2 font-sans text-mute">· outside mapped country boundaries</span>}</p>
      </div>

      <div>
        <div className="mb-1 flex items-center justify-between"><p className="text-sm text-ink">Climate at this point</p><KindBadge kind="reanalysis" /></div>
        {climate.status === "loading" && <Loading label="Querying NASA POWER" />}
        {climate.status === "error" && <Callout tone="warn" title="Point climate unavailable">{climate.error} Point queries run through the TerraPulse Cloudflare Function, which is active on the deployed site.</Callout>}
        {climate.status === "ready" && (() => {
          const t = climate.data.parameters.T2M, p = climate.data.parameters.PRECTOTCORR;
          const months = t.monthly.map(m => m[0]);
          const pm = new Map(p.monthly);
          return (
            <>
              <Chart height={180} ariaLabel="Monthly temperature and precipitation at the selected point" option={{
                legend: { show: true }, grid: { left: 40, right: 40, top: 30, bottom: 26 },
                tooltip: { trigger: "axis" },
                xAxis: axis({ type: "category", data: months, axisLabel: { color: "#82958b", fontSize: 10, formatter: (v: string) => v.slice(2) } }),
                yAxis: [axis({ type: "value", name: "°C", nameTextStyle: { color: "#82958b", fontSize: 10 } }), axis({ type: "value", name: "mm/day", splitLine: { show: false }, nameTextStyle: { color: "#82958b", fontSize: 10 } })],
                series: [
                  { name: "Precipitation", type: "bar", yAxisIndex: 1, data: months.map(m => pm.get(m) ?? null), itemStyle: { color: "#3f9ea4" }, barWidth: "60%" },
                  { name: "Temperature (2 m)", type: "line", showSymbol: false, data: t.monthly.map(m => m[1]), lineStyle: { color: "#e6b450", width: 2 }, itemStyle: { color: "#e6b450" } },
                ],
              }} />
              <p className="text-[11px] text-mute">Annual means: {t.annual.map(([y, v]) => `${y}: ${fmtNum(v, 1)} °C`).join(" · ")}. Elevation {climate.data.location.elevation_m ?? "—"} m. Source: <a className="link" href={climate.data.source_url} target="_blank" rel="noopener noreferrer">{climate.data.source}</a> ({climate.data.period}). Grid cells are about 50 km, so local conditions can differ.</p>
            </>
          );
        })()}
      </div>

      <div>
        <div className="mb-1 flex items-center justify-between"><p className="text-sm text-ink">Air quality now</p><KindBadge kind="modelled" /></div>
        {air.status === "loading" && <Loading label="Querying Copernicus CAMS" />}
        {air.status === "error" && <Callout tone="warn" title="Air quality unavailable">{air.error}</Callout>}
        {air.status === "ready" && (
          <>
            <div className="grid grid-cols-2 gap-2">
              {Object.entries(air.data.values).map(([k, v]) => (
                <div key={k} className="rounded-lg border border-line bg-charcoal/60 px-3 py-2">
                  <p className="text-[10px] uppercase tracking-wider text-mute">{v.label}</p>
                  <p className="num text-sm text-ink">{v.value === null ? "no data" : fmtNum(v.value, 1)} <span className="text-[10px] text-mute">{v.unit}</span></p>
                </div>
              ))}
            </div>
            <p className="mt-1 text-[11px] text-mute">Model value for {air.data.time} UTC from the <a className="link" href={air.data.source_url} target="_blank" rel="noopener noreferrer">{air.data.source}</a>. A ~40 km global forecast model, not a ground monitor reading.</p>
          </>
        )}
      </div>
    </div>
  );
}
