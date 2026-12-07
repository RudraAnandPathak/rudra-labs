import { lazy, Suspense, useMemo, useState } from "react";
import type { ExpressionSpecification } from "maplibre-gl";
import CountryPicker from "../components/CountryPicker";
import { Callout, EmptyState, Legend, Loading, PageHeader, SourceLine } from "../components/ui";
import type { FeatureHit, Overlay } from "../components/MapView";
import { NIGHT_LIGHTS } from "../components/mapUtils";
import { api, useAsync, useCatalogMap } from "../lib/data";
import { cableLinks, loadPlants, plantsGeo } from "../lib/geo";
import { FUEL_COLORS, RAMPS, fmt } from "../lib/format";
import { makeStops } from "../lib/colors";
import { latestAtOrBefore } from "../lib/shared/stats";

const MapView = lazy(() => import("../components/MapView"));

type LayerId = "plants" | "airports" | "ports" | "rail" | "roads" | "dams" | "cities" | "cables" | "lights";
interface LayerDef { id: LayerId; label: string; color: string; source: string; note: string }
const LAYERS: LayerDef[] = [
  { id: "plants", label: "Power plants", color: "#ffb020", source: "geo_power_plants", note: "WRI GPPD v1.3, plants ≥10 MW. Last updated 2021." },
  { id: "airports", label: "Airports", color: "#6aa9ff", source: "geo_airports", note: "OurAirports, large and medium airports." },
  { id: "ports", label: "Ports", color: "#2fc4d6", source: "geo_ports", note: "Natural Earth 10m ports (generalised)." },
  { id: "rail", label: "Railways", color: "#c3ccd9", source: "geo_railways", note: "Natural Earth 10m, simplified. Not a complete network." },
  { id: "roads", label: "Major roads", color: "#e58f6a", source: "geo_roads", note: "Natural Earth major highways (generalised)." },
  { id: "dams", label: "Dams", color: "#3ccf91", source: "wd_dams", note: "Wikidata dams ≥15 m with coordinates. Incomplete." },
  { id: "cities", label: "Large cities", color: "#f2f5fa", source: "geo_cities", note: "Natural Earth populated places ≥750,000." },
  { id: "cables", label: "Cable connections", color: "#ffd24a", source: "wd_cables", note: "Schematic: one arc per country pair sharing a Wikidata cable. Not routes." },
  { id: "lights", label: "Night lights 2016", color: "#ffe3a8", source: "", note: "NASA GIBS VIIRS Black Marble 2016 composite (raster)." },
];

const CHORO = [
  { id: "", label: "None" }, { id: "elec_access", label: "Electricity access" }, { id: "internet_users", label: "Internet use" },
  { id: "water_basic", label: "Basic drinking water" }, { id: "renewables_share_elec", label: "Renewable share of electricity" },
  { id: "urban_pop_share", label: "Urban population" }, { id: "pop_density", label: "Population density" },
];

const PLANT_FUELS = ["Coal", "Gas", "Oil", "Nuclear", "Hydro", "Wind", "Solar", "Biomass", "Geothermal", "Other"];

export default function Atlas() {
  const [on, setOn] = useState<Record<LayerId, boolean>>({ plants: true, airports: false, ports: false, rail: false, roads: false, dams: false, cities: false, cables: false, lights: false });
  const [fuels, setFuels] = useState<string[]>(PLANT_FUELS);
  const [minMw, setMinMw] = useState(10);
  const [choroId, setChoroId] = useState("");
  const [hit, setHit] = useState<FeatureHit | null>(null);
  const [country, setCountry] = useState<string[]>([]);
  const countries = useAsync(() => api.countries());
  const catalog = useCatalogMap();
  const plants = useAsync(() => (on.plants ? loadPlants() : Promise.resolve(null)), [on.plants]);
  const cables = useAsync(() => (on.cables ? api.cables() : Promise.resolve(null)), [on.cables]);
  const choroInd = useAsync(() => (choroId ? api.indicator(choroId) : Promise.resolve(null)), [choroId]);

  const cmap = useMemo(() => new Map((countries.status === "ready" ? countries.data.countries : []).map(c => [c.iso3, c])), [countries]);
  const plantGeo = useMemo(() => (plants.status === "ready" && plants.data ? plantsGeo(plants.data.plants) : null), [plants]);
  const links = useMemo(() => (cables.status === "ready" && cables.data && cmap.size ? cableLinks(cables.data, cmap) : null), [cables, cmap]);

  const visiblePlants = useMemo(() => {
    if (!plantGeo) return 0;
    const fs = new Set(fuels);
    return plantGeo.features.filter(f => (f.properties!.mw as number) >= minMw && fs.has(PLANT_FUELS.includes(f.properties!.fuel as string) ? (f.properties!.fuel as string) : "Other")).length;
  }, [plantGeo, fuels, minMw]);

  const overlays = useMemo<Overlay[]>(() => {
    const o: Overlay[] = [];
    if (on.lights) o.push({ id: "lights", type: "raster", tiles: NIGHT_LIGHTS, opacity: 0.85, maxzoom: 8, attribution: "NASA GIBS · VIIRS Black Marble 2016" });
    if (on.roads) o.push({ id: "roads", type: "line", data: "/data/geo/roads.geojson", color: "#e58f6a", width: 0.8, opacity: 0.55 });
    if (on.rail) o.push({ id: "rail", type: "line", data: "/data/geo/railways.geojson", color: "#c3ccd9", width: 0.7, opacity: 0.6, dash: [2, 1] });
    if (on.cables && links) o.push({ id: "cables", type: "line", data: links, color: "#ffd24a", width: ["interpolate", ["linear"], ["get", "n"], 1, 0.6, 6, 2.2] as ExpressionSpecification, opacity: 0.45, interactive: true });
    if (on.plants && plantGeo) {
      const other = ["Other", "Waste", "Storage", "Cogeneration", "Petcoke", "Wave and Tidal"];
      const fuelSel = fuels.flatMap(f => (f === "Other" ? other : [f]));
      o.push({ id: "plants", type: "circle", data: plantGeo,
        color: ["match", ["get", "fuel"], ...Object.entries(FUEL_COLORS).flat(), "#6f7a8c"] as unknown as ExpressionSpecification,
        radius: ["interpolate", ["linear"], ["zoom"], 1, ["interpolate", ["linear"], ["sqrt", ["get", "mw"]], 3, 1, 70, 6], 6, ["interpolate", ["linear"], ["sqrt", ["get", "mw"]], 3, 3, 70, 14]] as ExpressionSpecification,
        opacity: 0.8, filter: ["all", [">=", ["get", "mw"], minMw], ["in", ["get", "fuel"], ["literal", fuelSel]]] as ExpressionSpecification });
    }
    if (on.dams) o.push({ id: "dams", type: "circle", data: "/data/geo/dams.geojson", color: "#3ccf91", radius: ["interpolate", ["linear"], ["zoom"], 1, 2, 6, 5] as ExpressionSpecification, opacity: 0.85 });
    if (on.ports) o.push({ id: "ports", type: "circle", data: "/data/geo/ports.geojson", color: "#2fc4d6", radius: ["interpolate", ["linear"], ["zoom"], 1, 2, 6, 5] as ExpressionSpecification, opacity: 0.9 });
    if (on.airports) o.push({ id: "airports", type: "circle", data: "/data/geo/airports.geojson", cluster: true,
      color: "#6aa9ff", radius: ["match", ["get", "kind"], "large", 4, 2.2] as ExpressionSpecification, opacity: 0.9 });
    if (on.cities) o.push({ id: "cities", type: "circle", data: "/data/geo/cities.geojson", color: "#f2f5fa", radius: ["interpolate", ["linear"], ["get", "pop"], 750000, 2, 20000000, 7] as ExpressionSpecification, opacity: 0.55, stroke: "#3d8bff" });
    return o;
  }, [on, plantGeo, links, fuels, minMw]);

  const choro = useMemo(() => {
    if (choroInd.status !== "ready" || !choroInd.data) return null;
    const d = choroInd.data, yr = d.years?.[1] ?? 2024;
    const values: Record<string, number> = {};
    for (const [iso, s] of Object.entries(d.data)) { const p = latestAtOrBefore(s, yr, 5); if (p) values[iso] = p[1]; }
    const vals = Object.values(values);
    return { values, stops: makeStops(choroId === "pop_density" ? vals.map(v => Math.log10(Math.max(v, 0.1))) : vals, RAMPS.volt).map(([v, c]) => [choroId === "pop_density" ? 10 ** v : v, c] as [number, string]), opacity: 0.55, unit: `${d.title} · ${d.unit} · latest ≤5 yrs before ${yr}` };
  }, [choroInd, choroId]);

  const fit = country[0] ? cmap.get(country[0])?.bbox ?? null : null;
  const active = LAYERS.filter(l => on[l.id]);

  return (
    <div>
      <PageHeader kicker="Module 01 · Infrastructure Atlas" title="Infrastructure Atlas">
        Turn infrastructure layers on and off, filter power plants by fuel and size, and shade countries by an indicator. Click any point for its recorded attributes. Layers come from different sources and dates, listed below the map.
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
        <aside className="panel panel-pad flex flex-col gap-5 self-start" aria-label="Map layers">
          {countries.status === "ready" && <CountryPicker single countries={countries.data.countries.filter(c => c.in_map)} value={country} onChange={setCountry} label="Zoom to country" />}
          <fieldset>
            <legend className="label mb-2">Layers</legend>
            <ul className="flex flex-col gap-1">
              {LAYERS.map(l => (
                <li key={l.id}>
                  <label className="flex cursor-pointer items-center gap-2.5 rounded px-1.5 py-1 text-sm hover:bg-panel-2">
                    <input type="checkbox" checked={on[l.id]} onChange={() => setOn(s => ({ ...s, [l.id]: !s[l.id] }))} className="accent-[#3d8bff]" />
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: l.color }} aria-hidden />
                    <span className="text-steel">{l.label}</span>
                    {l.source && catalog.status === "ready" && <span className="num ml-auto text-[10px] text-fog">{catalog.data.get(l.source)?.records?.toLocaleString("en-US")}</span>}
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>
          {on.plants && (
            <fieldset>
              <legend className="label mb-2">Power plant filter</legend>
              <div className="mb-3 flex flex-wrap gap-1">
                {PLANT_FUELS.map(f => (
                  <button key={f} className={`chip px-2 py-0.5 ${fuels.includes(f) ? "chip-on" : ""}`} aria-pressed={fuels.includes(f)} onClick={() => setFuels(s => (s.includes(f) ? s.filter(x => x !== f) : [...s, f]))}>
                    <span className="h-2 w-2 rounded-full" style={{ background: FUEL_COLORS[f] }} aria-hidden />{f}
                  </button>
                ))}
              </div>
              <label htmlFor="minmw" className="mb-1 flex justify-between text-xs text-fog"><span>Minimum capacity</span><span className="num text-steel">{minMw} MW</span></label>
              <input id="minmw" type="range" min={10} max={2000} step={10} value={minMw} onChange={e => setMinMw(Number(e.target.value))} className="w-full accent-[#3d8bff]" />
              <div className="mt-1 text-[11px] text-fog"><span className="num text-steel">{visiblePlants.toLocaleString("en-US")}</span> plants match.</div>
            </fieldset>
          )}
          <div>
            <label htmlFor="choro" className="label mb-1 block">Shade countries by</label>
            <select id="choro" className="field" value={choroId} onChange={e => setChoroId(e.target.value)}>{CHORO.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}</select>
          </div>
        </aside>

        <div className="flex min-w-0 flex-col gap-4">
          <div className="panel relative h-[560px] overflow-hidden md:h-[680px]">
            <Suspense fallback={<div className="p-6"><Loading label="Loading map" /></div>}>
              <MapView className="absolute inset-0" ariaLabel="Infrastructure atlas map" overlays={overlays} choropleth={choro} fitBounds={fit} selectedIso={country[0] ?? null}
                onFeatureClick={setHit} onCountryClick={(iso, polygonName) => setHit({ layer: "country", properties: { iso3: iso, name: cmap.get(iso)?.name ?? polygonName ?? iso }, lngLat: { lng: 0, lat: 0 } })} />
            </Suspense>
            {choro && <div className="pointer-events-none absolute bottom-3 left-3"><Legend stops={choro.stops} unit={choro.unit} /></div>}
            {(plants.status === "loading" && on.plants) && <div className="absolute right-14 top-3 rounded bg-abyss/80 px-2 py-1 text-xs text-fog">Loading power plants…</div>}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <section className="panel panel-pad" aria-label="Selected feature" aria-live="polite">
              <div className="label mb-2">Selected feature</div>
              {!hit ? <EmptyState title="Nothing selected">Click a point, line or country on the map.</EmptyState> : <FeatureInspector hit={hit} countryName={iso => cmap.get(iso)?.name} />}
            </section>
            <section className="panel panel-pad" aria-label="Active layer sources">
              <div className="label mb-2">Active layers & sources</div>
              {active.length === 0 && !choro && <p className="text-sm text-fog">No layers on.</p>}
              <ul className="flex flex-col gap-2 text-xs">
                {active.map(l => {
                  const s = catalog.status === "ready" ? catalog.data.get(l.source) : undefined;
                  return (
                    <li key={l.id} className="flex gap-2">
                      <span className="mt-1 h-2 w-2 shrink-0 rounded-full" style={{ background: l.color }} />
                      <span className="text-steel"><b className="font-medium text-snow">{l.label}.</b> {l.note} {s && <a className="link" href={s.origin_url} target="_blank" rel="noopener noreferrer">{s.provider}</a>}{s && <span className="text-fog"> · {s.license}</span>}
                        {l.id === "lights" && <a className="link" href="https://www.earthdata.nasa.gov/engage/open-data-services-software/earthdata-developer-portal/gibs-api" target="_blank" rel="noopener noreferrer"> NASA GIBS</a>}</span>
                    </li>
                  );
                })}
              </ul>
            </section>
          </div>
          <Callout tone="warn" title="Reading this map">
            Layer completeness varies: open datasets miss many assets, the power-plant database stopped updating in 2021, and rail and road lines are generalised for small-scale maps. A missing point does not mean no infrastructure exists. Cable connections are drawn between capitals as schematic arcs.
          </Callout>
          <SourceLine sources={[]} extra="Basemap boundaries: Natural Earth (public domain). Country names follow the World Bank." />
        </div>
      </div>
    </div>
  );
}

const FIELDS: Record<string, [string, string, (v: unknown) => string][]> = {
  "ov:plants": [["fuel", "Primary fuel", String], ["mw", "Capacity", v => `${fmt(Number(v))} MW`], ["year", "Commissioning year", String], ["owner", "Owner", String], ["gen_gwh", "Generation (est.)", v => `${fmt(Number(v))} GWh`], ["iso3", "Country", String], ["id", "GPPD ID", String]],
  "ov:airports": [["kind", "Size class", v => `${v} airport`], ["iata", "IATA", String], ["city", "Municipality", String], ["scheduled", "Scheduled service", v => (v === true || v === "true" ? "yes" : "no")], ["elev_ft", "Elevation", v => `${fmt(Number(v), 0)} ft`], ["iso3", "Country", String]],
  "ov:ports": [["rank", "Natural Earth scale rank", String]],
  "ov:dams": [["height_m", "Height", v => `${fmt(Number(v))} m`], ["built", "Year opened", String], ["river", "River / basin", String], ["iso3", "Country", String], ["id", "Wikidata", String]],
  "ov:cities": [["pop", "Population (NE estimate)", v => Number(v).toLocaleString("en-US")], ["capital", "Capital", v => (v === true || v === "true" ? "yes" : "no")], ["iso3", "Country", String]],
  "ov:cables": [["an", "Country A", String], ["bn", "Country B", String], ["n", "Shared cables (Wikidata)", String]],
};

function FeatureInspector({ hit, countryName }: { hit: FeatureHit; countryName: (iso: string) => string | undefined }) {
  const p = hit.properties;
  if (hit.layer === "country") return (
    <div>
      <div className="font-medium">{String(p.name)}</div>
      {countryName(String(p.iso3)) !== undefined
        ? <a className="link text-sm" href={`/countries/${String(p.iso3)}`}>Open country profile →</a>
        : <p className="mt-1 text-xs text-fog">This territory is drawn on the map but has no indicator data in AegisGrid, so there is no profile.</p>}
    </div>
  );
  if (p.cluster) return <p className="text-sm text-steel">Cluster of {String(p.point_count)} airports. Click it on the map to zoom in.</p>;
  const fields = FIELDS[hit.layer] ?? [];
  const title = hit.layer === "ov:cables" ? "Cable connection (schematic)" : String(p.name ?? "Unnamed feature");
  return (
    <div>
      <div className="font-medium">{title}</div>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        {fields.filter(([k]) => p[k] !== null && p[k] !== undefined && p[k] !== "" && p[k] !== "null").map(([k, label, f]) => (
          <div key={k} className="contents"><dt className="text-fog">{label}</dt><dd className="num text-steel">{k === "iso3" ? `${countryName(String(p[k])) ?? p[k]}` : f(p[k])}</dd></div>
        ))}
      </dl>
      {hit.layer === "ov:dams" && typeof p.id === "string" && /^Q\d+$/.test(p.id) && <a className="link mt-2 inline-block text-xs" href={`https://www.wikidata.org/wiki/${p.id}`} target="_blank" rel="noopener noreferrer">View on Wikidata</a>}
      {hit.layer === "ov:plants" && <p className="mt-2 text-[11px] text-fog">Attributes as recorded in GPPD v1.3 (2021). Status may have changed since.</p>}
    </div>
  );
}
