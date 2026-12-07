import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import CountrySearch from "../components/CountrySearch";
import { makeStops } from "../lib/colors";
import { Callout, EmptyState, ErrorState, InfoTip, KindBadge, Loading, StatusBadge } from "../components/ui";
import { api, useAsync } from "../lib/data";
import { fmtNum, RAMPS } from "../lib/format";
import { parseIsoDate, ValidationError } from "../lib/shared/validation";
import { computeRisk, type RiskInputs } from "../lib/shared/risk";
import type { CountryInfo, Indicator, MapLayer } from "../lib/shared/types";
import type { ActiveLayer, Choropleth } from "../components/MapView";

const MapView = lazy(() => import("../components/MapView"));
const PointInspector = lazy(() => import("../components/PointInspector"));

const DOMAINS: { id: string; label: string }[] = [
  { id: "base", label: "Imagery" }, { id: "climate", label: "Temperature" }, { id: "air", label: "Air pollution" },
  { id: "atmosphere", label: "Atmosphere" }, { id: "forest", label: "Forest & vegetation" }, { id: "wildfire", label: "Wildfires" },
  { id: "water", label: "Water & floods" }, { id: "ocean", label: "Oceans" },
];

const CHORO: { id: string; label: string; ramp: keyof typeof RAMPS; diverging?: boolean }[] = [
  { id: "none", label: "None", ramp: "heat" },
  { id: "hotspots", label: "Environmental hotspots (pressure index)", ramp: "pressure" },
  { id: "temperature_anomaly", label: "Temperature anomaly (ERA5)", ramp: "diverging", diverging: true },
  { id: "forest_share", label: "Forest cover (% land)", ramp: "green" },
  { id: "pm25", label: "PM2.5 exposure", ramp: "air" },
  { id: "water_stress", label: "Water stress", ramp: "water" },
];

const latestDay = (l: MapLayer) => (l.time?.default ? l.time.default.slice(0, 10) : undefined);

export default function EarthExplorer() {
  const layersSt = useAsync(() => api.layers());
  const countries = useAsync(() => api.countries());
  const [on, setOn] = useState<string[]>(["fires"]);
  const [opacity, setOpacity] = useState<Record<string, number>>({});
  const [date, setDate] = useState<string>("");
  const [dateErr, setDateErr] = useState<string | null>(null);
  const [compare, setCompare] = useState(false);
  const [dateB, setDateB] = useState<string>("");
  const [view, setView] = useState<{ center: [number, number]; zoom: number }>({ center: [20, 15], zoom: 1.3 });
  const [fit, setFit] = useState<[number, number, number, number] | null>(null);
  const [country, setCountry] = useState<CountryInfo | null>(null);
  const [point, setPoint] = useState<{ lat: number; lng: number } | null>(null);
  const [choroId, setChoroId] = useState("none");
  const [panel, setPanel] = useState<"layers" | "info">("layers");

  const layers = layersSt.status === "ready" ? layersSt.data.layers : [];
  const byId = useMemo(() => new Map(layers.map(l => [l.id, l])), [layers]);
  const timed = on.map(id => byId.get(id)).filter((l): l is MapLayer => !!l && !!l.time?.start);
  const bounds = useMemo(() => {
    if (!timed.length) return null;
    const min = timed.map(l => l.time!.start!.slice(0, 10)).sort().slice(-1)[0];
    const max = timed.map(l => (l.time!.end ?? l.time!.default).slice(0, 10)).sort()[0];
    return { min, max };
  }, [timed]);

  useEffect(() => {
    if (!layers.length) return;
    const f = byId.get("fires");
    if (f && !date) {
      const d = latestDay(f)!;
      const x = new Date(d + "T00:00:00Z"); x.setUTCDate(x.getUTCDate() - 1);
      setDate(x.toISOString().slice(0, 10));
      const y = new Date(d + "T00:00:00Z"); y.setUTCFullYear(y.getUTCFullYear() - 1); y.setUTCDate(y.getUTCDate() - 1);
      setDateB(y.toISOString().slice(0, 10));
    }
  }, [layers.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // Validate the chosen date against the date ranges of the active layers.
  const effective = useMemo(() => {
    if (!date) return { ok: true, value: undefined as string | undefined };
    try {
      parseIsoDate(date, bounds ? { min: bounds.min, max: bounds.max, field: "Date" } : {});
      return { ok: true, value: date };
    } catch (e) { return { ok: false, value: undefined, error: (e as ValidationError).message }; }
  }, [date, bounds]);
  useEffect(() => setDateErr(effective.ok ? null : (effective as { error: string }).error), [effective]);

  const timeFor = (l: MapLayer, d?: string) => {
    if (!l.time?.start) return undefined;
    if (!d) return undefined;
    if (l.time.step === "P1M") return d.slice(0, 7) + "-01";
    return d;
  };
  const activeA: ActiveLayer[] = useMemo(() => on.map(id => byId.get(id)).filter((l): l is MapLayer => !!l && l.status === "operational")
    .map(l => ({ layer: l, time: timeFor(l, effective.value), opacity: opacity[l.id] ?? (l.id === "truecolor" ? 1 : 0.85) })), [on, byId, effective.value, opacity]); // eslint-disable-line react-hooks/exhaustive-deps
  const activeB: ActiveLayer[] = useMemo(() => activeA.map(a => ({ ...a, time: timeFor(a.layer, dateB) })), [activeA, dateB]); // eslint-disable-line react-hooks/exhaustive-deps

  const choro = useChoropleth(choroId);

  const toggle = (id: string) => setOn(o => (o.includes(id) ? o.filter(x => x !== id) : [...o, id]));
  const selectCountry = (c: CountryInfo) => { setCountry(c); setFit(c.bbox); setPanel("info"); };

  if (layersSt.status === "error") return <div className="mx-auto max-w-7xl p-8"><ErrorState message={layersSt.error} onRetry={layersSt.reload} /></div>;

  return (
    <div className="mx-auto max-w-[1600px] px-3 pb-6 pt-4 md:px-6">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Global Earth Explorer</p>
          <h1 className="font-display text-3xl text-ink md:text-4xl">Satellite layers, country data and point lookups</h1>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          {countries.status === "ready" && <CountrySearch className="w-full sm:w-60" countries={countries.data} onSelect={selectCountry} placeholder="Search & fly to a country…" />}
          <label className="flex items-center gap-2 rounded-full border border-line bg-charcoal px-3 py-1.5 text-xs text-mute">
            Date <input type="date" aria-label="Imagery date" value={date} min={bounds?.min} max={bounds?.max} onChange={e => setDate(e.target.value)} className="bg-transparent font-mono text-ink outline-none [color-scheme:dark]" />
          </label>
          <button className={`chip ${compare ? "chip-on" : ""}`} aria-pressed={compare} onClick={() => setCompare(c => !c)}>Compare dates</button>
        </div>
      </div>
      {dateErr && <div className="mb-2"><Callout tone="warn" title="Date outside the available range">{dateErr} The map is showing each layer's latest available imagery instead.</Callout></div>}

      <div className="grid gap-3 lg:grid-cols-[340px_1fr]">
        {/* Side panel */}
        <aside className="card order-2 flex max-h-[78vh] flex-col overflow-hidden lg:order-1">
          <div className="flex border-b border-line">
            {(["layers", "info"] as const).map(p => (
              <button key={p} onClick={() => setPanel(p)} className={`flex-1 py-2.5 text-xs uppercase tracking-wider ${panel === p ? "border-b-2 border-lime text-lime" : "text-mute"}`}>{p === "layers" ? "Layers" : "Location"}</button>
            ))}
          </div>
          <div className="flex-1 overflow-auto p-4">
            {panel === "layers" ? (
              layersSt.status === "loading" ? <Loading /> : (
                <div className="space-y-5">
                  <div>
                    <label className="text-[10px] uppercase tracking-wider text-mute" htmlFor="choro">Country overlay</label>
                    <select id="choro" className="field mt-1" value={choroId} onChange={e => setChoroId(e.target.value)}>
                      {CHORO.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
                    </select>
                    {choro.note && <p className="mt-1 text-[11px] text-mute">{choro.note}</p>}
                  </div>
                  {DOMAINS.map(d => {
                    const ls = layers.filter(l => l.domain === d.id);
                    if (!ls.length) return null;
                    return (
                      <div key={d.id}>
                        <p className="mb-2 text-[10px] uppercase tracking-wider text-mute">{d.label}</p>
                        <div className="space-y-2">{ls.map(l => <LayerRow key={l.id} l={l} on={on.includes(l.id)} onToggle={() => toggle(l.id)} opacity={opacity[l.id] ?? 0.85} setOpacity={v => setOpacity(o => ({ ...o, [l.id]: v }))} />)}</div>
                      </div>
                    );
                  })}
                  <p className="text-[11px] leading-relaxed text-mute">Layers are drawn in the order selected. Coverage varies: daily satellite swaths leave gaps, clouds hide the surface, and some products only cover land or ocean. Areas without data appear transparent.</p>
                </div>
              )
            ) : (
              <div className="space-y-5">
                {country ? <CountryCard c={country} /> : <EmptyState title="No country selected">Search above or click a country on the map.</EmptyState>}
                {point ? (
                  <Suspense fallback={<Loading />}><PointInspector lat={point.lat} lon={point.lng} country={country?.name} /></Suspense>
                ) : <EmptyState title="Click anywhere on the map">You will get NASA POWER climate data and Copernicus CAMS air quality for that exact location.</EmptyState>}
              </div>
            )}
          </div>
        </aside>

        {/* Map(s) */}
        <div className="order-1 lg:order-2">
          <div className={`grid gap-2 ${compare ? "md:grid-cols-2" : ""}`}>
            <MapFrame label={compare ? `A · ${effective.value ?? "latest"}` : undefined}>
              <Suspense fallback={<Loading label="Loading map" />}>
                <MapView className="h-[58vh] min-h-[380px] lg:h-[74vh]" ariaLabel="Earth Explorer map" active={activeA} choropleth={choro.choro} selectedIso={country?.iso3}
                  fitBounds={fit} view={view} onMove={setView} showLabels
                  onMapClick={(ll, iso) => {
                    setPoint({ lat: ll.lat, lng: ((ll.lng + 540) % 360) - 180 }); setPanel("info");
                    setCountry(iso && countries.status === "ready" ? countries.data.find(x => x.iso3 === iso) ?? null : null);
                  }} />
              </Suspense>
            </MapFrame>
            {compare && (
              <MapFrame label={`B · ${dateB}`} extra={<input type="date" aria-label="Comparison date" value={dateB} min={bounds?.min} max={bounds?.max} onChange={e => setDateB(e.target.value)} className="bg-transparent font-mono text-xs text-ink outline-none [color-scheme:dark]" />}>
                <Suspense fallback={<Loading label="Loading map" />}>
                  <MapView className="h-[58vh] min-h-[380px] lg:h-[74vh]" ariaLabel="Comparison map" active={activeB} choropleth={choro.choro} view={view} onMove={setView} showLabels />
                </Suspense>
              </MapFrame>
            )}
          </div>
          {compare && !timed.length && <p className="mt-2 text-xs text-warn">The selected layers are static, so both dates look identical. Enable a dated layer (for example fires, NDVI or sea surface temperature).</p>}
          {choro.legend && (
            <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-mute">
              <span>{choro.legend.label}</span>
              <div className="h-2 w-48 rounded-full" style={{ background: `linear-gradient(90deg, ${choro.legend.stops.map(s => s[1]).join(",")})` }} />
              <span className="num">{fmtNum(choro.legend.stops[0][0], 1)} → {fmtNum(choro.legend.stops[choro.legend.stops.length - 1][0], 1)}</span>
              <span>· uncoloured = no data</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function MapFrame({ children, label, extra }: { children: React.ReactNode; label?: string; extra?: React.ReactNode }) {
  return (
    <div className="card relative overflow-hidden">
      {label && <div className="absolute left-3 top-3 z-10 flex items-center gap-2 rounded-full border border-line bg-midnight/85 px-3 py-1 font-mono text-[11px] text-ink backdrop-blur">{label}{extra}</div>}
      {children}
    </div>
  );
}

function LayerRow({ l, on, onToggle, opacity, setOpacity }: { l: MapLayer; on: boolean; onToggle: () => void; opacity: number; setOpacity: (v: number) => void }) {
  const usable = l.status === "operational";
  return (
    <div className={`rounded-xl border p-3 transition ${on ? "border-lime/40 bg-forest/40" : "border-line bg-charcoal/40"}`}>
      <label className="flex cursor-pointer items-start gap-2">
        <input type="checkbox" className="mt-0.5 accent-[#b5df63]" checked={on} onChange={onToggle} disabled={!usable} />
        <span className="flex-1">
          <span className="block text-[13px] leading-snug text-ink">{l.title}</span>
          <span className="mt-1 flex flex-wrap items-center gap-1.5">
            <KindBadge kind={l.kind} />{!usable && <StatusBadge status={l.status} />}
            {l.time?.start && <span className="font-mono text-[10px] text-mute">{l.time.start.slice(0, 4)}–{(l.time.end ?? l.time.default).slice(0, 10)}</span>}
            <InfoTip label={`About ${l.title}`}><span className="block text-ink">{l.description}</span><span className="mt-1 block text-warn">Limitation: {l.limitation}</span><span className="mt-1 block">Provider: {l.provider}</span></InfoTip>
          </span>
        </span>
      </label>
      {on && (
        <div className="mt-2 space-y-2 pl-6">
          <label className="flex items-center gap-2 text-[10px] text-mute">Opacity
            <input type="range" min={0.1} max={1} step={0.05} value={opacity} onChange={e => setOpacity(Number(e.target.value))} className="flex-1 accent-[#b5df63]" aria-label={`${l.title} opacity`} />
          </label>
          {l.legend_url && <img src={l.legend_url} alt={`Legend for ${l.title}`} className="w-full rounded bg-white/90 p-1" loading="lazy" />}
          {l.legend && <div className="flex flex-wrap gap-2">{l.legend.map(x => <span key={x.label} className="flex items-center gap-1 text-[10px] text-ink-2"><span className="h-2 w-3 rounded-sm" style={{ background: x.color }} />{x.label}</span>)}</div>}
          {l.id === "fires" && <p className="text-[10px] text-warn">A thermal detection is not necessarily a wildfire – it can be agricultural burning, gas flaring or industrial heat.</p>}
        </div>
      )}
    </div>
  );
}

const CARD_INDICATORS = [
  ["temperature_anomaly", "Temperature anomaly"], ["forest_share", "Forest cover"], ["tree_cover_loss", "Tree cover loss"],
  ["pm25", "PM2.5 exposure"], ["water_stress", "Water stress"], ["burnt_area", "Burnt area"], ["co2_per_capita", "CO₂ per person"],
] as const;

function CountryCard({ c }: { c: CountryInfo }) {
  const st = useAsync(() => Promise.all(CARD_INDICATORS.map(([id]) => api.indicator(id).catch(() => null))), [c.iso3]);
  return (
    <div>
      <p className="eyebrow">{c.continent} · {c.subregion}</p>
      <h3 className="mt-1 font-display text-2xl text-ink">{c.name}</h3>
      {st.status === "loading" ? <Loading /> : st.status === "ready" ? (
        <table className="mt-3 w-full text-xs">
          <tbody>
            {st.data.map((ind, i) => {
              const s = ind?.data[c.iso3];
              const last = s?.[s.length - 1];
              return (
                <tr key={CARD_INDICATORS[i][0]} className="border-b border-line/60">
                  <td className="py-1.5 text-ink-2">{CARD_INDICATORS[i][1]}</td>
                  <td className="num py-1.5 text-right text-ink">{last ? `${fmtNum(last[1], 2)}` : <span className="text-mute">no data</span>}</td>
                  <td className="py-1.5 pl-2 text-right text-[10px] text-mute">{last ? `${ind!.unit} · ${last[0]}` : ""}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : <ErrorState message={st.error} />}
      <p className="mt-2 text-[10px] text-mute">Latest year reported by each source. See the thematic modules for full histories.</p>
    </div>
  );
}

function useChoropleth(id: string): { choro: Choropleth | null; legend: { label: string; stops: [number, string][] } | null; note?: string } {
  const spec = CHORO.find(c => c.id === id)!;
  const st = useAsync(async () => {
    if (id === "none") return null;
    if (id === "hotspots") {
      const ids = ["temperature_anomaly", "precipitation", "forest_share", "tree_cover_loss", "burnt_area", "water_stress", "pm25", "land_area"] as const;
      const [inds, proj, cs] = await Promise.all([Promise.all(ids.map(i => api.indicator(i))), api.projections(), api.countries()]);
      const inputs: RiskInputs = Object.fromEntries(ids.map((k, i) => [k, inds[i]])) as RiskInputs;
      inputs.projections = proj;
      const res = computeRisk(cs.map(c => c.iso3), inputs);
      return { values: Object.fromEntries(res.filter(r => r.score !== null).map(r => [r.iso3, r.score!])), label: "Environmental pressure index (0–100, relative)", since: 0 };
    }
    const ind: Indicator = await api.indicator(id);
    const vals: Record<string, number> = {};
    for (const [iso, s] of Object.entries(ind.data)) { const last = s[s.length - 1]; if (last && last[0] >= (ind.years?.[1] ?? 0) - 3) vals[iso] = last[1]; }
    return { values: vals, label: `${ind.title} (${ind.unit}, latest year)`, since: (ind.years?.[1] ?? 0) - 3 };
  }, [id]);
  if (st.status !== "ready" || !st.data) return { choro: null, legend: null, note: id !== "none" && st.status === "loading" ? "Loading overlay…" : undefined };
  const stops = id === "hotspots" ? RAMPS.pressure.map((c, i) => [(100 * i) / (RAMPS.pressure.length - 1), c] as [number, string]) : makeStops(Object.values(st.data.values), RAMPS[spec.ramp], spec.diverging);
  return {
    choro: { values: st.data.values, stops, label: st.data.label, opacity: 0.6 }, legend: { label: st.data.label, stops },
    note: id === "hotspots" ? "Relative ranking of combined environmental pressures – see the Environmental Risk module for the method. Not a prediction." : `Shows each country's latest reported value from ${st.data.since} or later.`,
  };
}
