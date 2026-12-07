import { lazy, Suspense, useMemo, useState } from "react";
import Chart, { axis } from "../components/Chart";
import CountrySearch from "../components/CountrySearch";
import IndicatorExplorer from "../components/IndicatorExplorer";
import { Callout, EmptyState, ErrorState, KindBadge, Loading, PageHeader, Section, Segmented } from "../components/ui";
import { api, getJson, useAsync } from "../lib/data";
import { fmtNum } from "../lib/format";
import type { CountryInfo, MapLayer } from "../lib/shared/types";

const MapView = lazy(() => import("../components/MapView"));

interface FiresResponse {
  status: "operational" | "awaiting_credentials"; message?: string; source: string; sensor: string; days: number; bbox: number[];
  count: number; truncated: boolean; by_day: Record<string, number>; by_confidence: Record<string, number>;
  detections: { lat: number; lon: number; acq_date: string; acq_time: string; confidence: string; frp: number | null; daynight: string }[];
}

export default function Wildfires() {
  return (
    <div>
      <PageHeader eyebrow="Module 06 · Wildfire Observatory" title={<>Fire on Earth, <span className="italic text-[#ef7a5f]">seen from orbit</span></>}
        intro="Daily thermal detections from NASA's VIIRS sensors, annual burnt area from the Global Wildfire Information System, and fire-driven tree cover loss. Satellite detections show heat, not confirmed wildfires." />
      <Section kicker="Read this first" title="What a fire detection is – and is not">
        <div className="grid gap-3 md:grid-cols-3">
          <Callout tone="warn" title="A detection ≠ a wildfire">Each detection is a 375 m (VIIRS) or 1 km (MODIS) pixel that was unusually hot during an overpass. Crop-residue burning, prescribed burns, gas flares, volcanoes and industrial heat also trigger detections.</Callout>
          <Callout title="Detections are not fire counts">A single large fire produces many detections; small, short or cloud-covered fires may be missed entirely. Satellites pass only a few times a day.</Callout>
          <Callout title="Burnt area is different">GWIS burnt area maps scars left after burning, aggregated per country per year. It includes agricultural and prescribed fire.</Callout>
        </div>
      </Section>
      <Section kicker="Daily detections" title="Fire detection map"><FireMap /></Section>
      <Section kicker="Region query · NASA FIRMS" title="Detections in a selected country"><FirmsQuery /></Section>
      <Section kicker="Historical activity" title="Burnt area and fire-driven forest loss by country">
        <IndicatorExplorer initialCountries={["AUS", "BRA", "CAN"]} choices={[
          { id: "burnt_area", label: "Burnt area (ha)", ramp: "loss" },
          { id: "tree_cover_loss_fire", label: "Tree cover loss from fire (ha)", ramp: "loss" },
        ]} />
      </Section>
    </div>
  );
}

function FireMap() {
  const st = useAsync(() => api.layers());
  const layer = st.status === "ready" ? st.data.layers.find(l => l.id === "fires") : undefined;
  const latest = layer?.time?.default?.slice(0, 10);
  const [offset, setOffset] = useState(1);
  const date = useMemo(() => {
    if (!latest) return undefined;
    const d = new Date(latest + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() - offset); return d.toISOString().slice(0, 10);
  }, [latest, offset]);
  const active = useMemo(() => (layer && date ? [{ layer: layer as MapLayer, time: date, opacity: 1 }] : []), [layer, date]);
  if (st.status === "loading") return <Loading />;
  if (!layer || layer.status !== "operational") return <ErrorState message="The VIIRS fire layer is not available in this build." />;
  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
        <div className="flex items-center gap-2"><KindBadge kind="satellite_estimate" /><span className="text-sm text-ink">VIIRS NOAA-20 thermal anomalies · {date}</span></div>
        <Segmented label="Day" value={offset} onChange={setOffset} options={[{ value: 0, label: "Latest" }, { value: 1, label: "−1 day" }, { value: 2, label: "−2 days" }, { value: 7, label: "−1 week" }, { value: 30, label: "−30 days" }]} />
      </div>
      <div className="h-[460px]"><Suspense fallback={<Loading label="Loading map" />}><MapView className="h-full w-full" ariaLabel="Fire detections map" active={active} showLabels view={{ center: [20, 5], zoom: 1.3 }} /></Suspense></div>
      <p className="border-t border-line p-4 text-xs text-mute">Rendered by NASA GIBS from FIRMS VIIRS data. The latest day may still be incomplete while satellite passes are processed. Data: NASA LANCE/FIRMS; imagery service: NASA GIBS.</p>
    </div>
  );
}

function FirmsQuery() {
  const countries = useAsync(() => api.countries());
  const [c, setC] = useState<CountryInfo | null>(null);
  const [days, setDays] = useState(2);
  const q = useAsync(() => (c ? getJson<FiresResponse>(`/api/live/fires?bbox=${c.bbox.join(",")}&days=${days}`, { live: true, timeoutMs: 25000 }) : Promise.resolve(null)), [c?.iso3, days]);
  const points = useMemo(() => {
    if (q.status !== "ready" || !q.data || q.data.status !== "operational") return null;
    return { type: "FeatureCollection" as const, features: q.data.detections.map(d => ({ type: "Feature" as const, properties: { c: d.confidence }, geometry: { type: "Point" as const, coordinates: [d.lon, d.lat] } })) };
  }, [q]);
  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
        {countries.status === "ready" && <CountrySearch className="w-64" countries={countries.data} onSelect={setC} placeholder="Choose a country…" />}
        <Segmented label="Days" value={days} onChange={setDays} options={[1, 2, 3, 4, 5].map(d => ({ value: d, label: `${d} day${d > 1 ? "s" : ""}` }))} />
        {c && <span className="text-sm text-ink-2">{c.name} <span className="text-xs text-mute">(bounding box – may include neighbouring areas)</span></span>}
      </div>
      <div className="p-4">
        {!c && <EmptyState title="Select a country to query NASA FIRMS">Returns individual VIIRS detections with timestamps and confidence for the last 1–5 days (the FIRMS API maximum per request).</EmptyState>}
        {c && q.status === "loading" && <Loading label="Querying NASA FIRMS" />}
        {c && q.status === "error" && <ErrorState message={q.error} onRetry={q.reload} />}
        {c && q.status === "ready" && q.data?.status === "awaiting_credentials" && (
          <Callout tone="warn" title="Awaiting credentials">{q.data.message} Until then, use the daily detection map above, which is served by NASA GIBS without a key.</Callout>
        )}
        {c && q.status === "ready" && q.data?.status === "operational" && (
          q.data.count === 0 ? <EmptyState title={`No detections in the last ${days} day(s)`}>This means no hot pixels passed FIRMS thresholds in the selected area – not necessarily that no fire occurred (clouds can hide fires).</EmptyState> : (
            <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
              <div className="h-[360px] overflow-hidden rounded-xl border border-line"><Suspense fallback={<Loading />}><MapView className="h-full w-full" ariaLabel="FIRMS detections" points={points} fitBounds={c.bbox} /></Suspense></div>
              <div>
                <p className="num text-3xl text-ink">{q.data.count.toLocaleString()}<span className="ml-2 font-sans text-sm text-mute">detections{q.data.truncated ? " (first 5,000 shown)" : ""}</span></p>
                <p className="text-xs text-mute">{q.data.sensor} · last {q.data.days} day(s)</p>
                <Chart height={160} ariaLabel="Detections per day" option={{ grid: { left: 40, right: 10, top: 10, bottom: 24 }, tooltip: { trigger: "axis" },
                  xAxis: axis({ type: "category", data: Object.keys(q.data.by_day) }), yAxis: axis({ type: "value" }),
                  series: [{ type: "bar", data: Object.values(q.data.by_day), itemStyle: { color: "#e2553f" } }] }} />
                <p className="mt-2 text-xs text-ink-2">By confidence: {Object.entries(q.data.by_confidence).map(([k, v]) => `${k} ${fmtNum(v, 0)}`).join(" · ")}</p>
                <p className="mt-2 text-[11px] text-mute">Source: <a className="link" href="https://firms.modaps.eosdis.nasa.gov/" target="_blank" rel="noopener noreferrer">NASA FIRMS</a>. Near-real-time data; confidence classes are FIRMS' own.</p>
              </div>
            </div>
          )
        )}
      </div>
    </div>
  );
}
