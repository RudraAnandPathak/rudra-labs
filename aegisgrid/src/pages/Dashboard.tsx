import { lazy, Suspense, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import type { ExpressionSpecification } from "maplibre-gl";
import Sparkline from "../components/Sparkline";
import { Callout, DeliveryBadge, ErrorState, Loading, SourceLine } from "../components/ui";
import { NAV } from "../components/Layout";
import { api, useAsync } from "../lib/data";
import { cableLinks, loadPlants, plantsGeo } from "../lib/geo";
import { CATEGORY_META, FUEL_COLORS, fmt, fmtDate } from "../lib/format";
import type { Overlay } from "../components/MapView";
import { NIGHT_LIGHTS, popupEl } from "../components/mapUtils";

const MapView = lazy(() => import("../components/MapView"));

const PREVIEW: { id: string; label: string }[] = [
  { id: "elec_access", label: "Electricity access" },
  { id: "renewables_share_elec", label: "Renewables in electricity" },
  { id: "internet_users", label: "Internet use" },
  { id: "water_basic", label: "Basic drinking water" },
  { id: "sanitation_basic", label: "Basic sanitation" },
  { id: "clean_cooking", label: "Clean cooking" },
];

const DESCRIPTIONS: Record<string, string> = {
  "/atlas": "Layered map of power plants, airports, ports, rail, roads, dams, cities and night lights.",
  "/energy": "Electricity access, generation mix, demand and the global power-plant fleet.",
  "/transport": "Air, rail and container traffic, logistics performance, and network geography.",
  "/water": "JMP drinking-water and sanitation ladders, water stress and large dams.",
  "/digital": "Internet use, broadband, mobile and the submarine-cable connection graph.",
  "/projects": "1,895 World Bank-financed infrastructure projects by status, sector and country.",
  "/countries": "Country infrastructure profiles and side-by-side comparison of up to 6 countries.",
  "/access": "Experimental composite index with adjustable weights, coverage and confidence.",
  "/correlation": "Scatter plots, Pearson and Spearman, regression and outliers across countries.",
  "/history": "Long-run series, % change, moving averages and change-point tests.",
  "/reports": "Build a sourced report and export it as PDF or CSV.",
  "/assistant": "Ask questions answered from retrieved, cited AegisGrid records.",
  "/data": "Every dataset with provider, licence, coverage, status and validation.",
  "/methodology": "Definitions, formulas, normalisation and known limitations.",
};

type HeroLayer = "plants" | "cables" | "lights";

export default function Dashboard() {
  const inds = useAsync(() => api.indicators(PREVIEW.map(p => p.id)));
  const catalog = useAsync(() => api.catalog());
  const plants = useAsync(() => loadPlants());
  const cables = useAsync(() => Promise.all([api.cables(), api.countries()]));
  const [layers, setLayers] = useState<Record<HeroLayer, boolean>>({ plants: true, cables: true, lights: false });

  const plantGeo = useMemo(() => (plants.status === "ready" ? plantsGeo(plants.data.plants) : null), [plants]);
  const links = useMemo(() => (cables.status === "ready" ? cableLinks(cables.data[0], new Map(cables.data[1].countries.map(c => [c.iso3, c]))) : null), [cables]);

  const overlays = useMemo<Overlay[]>(() => {
    const o: Overlay[] = [];
    if (layers.lights) o.push({ id: "lights", type: "raster", tiles: NIGHT_LIGHTS, opacity: 0.9, maxzoom: 8, attribution: "NASA GIBS · VIIRS Black Marble 2016" });
    if (layers.cables && links) o.push({ id: "cables", type: "line", data: links, color: "#ffb020", width: ["interpolate", ["linear"], ["get", "n"], 1, 0.5, 6, 1.6] as ExpressionSpecification, opacity: 0.22, interactive: false });
    if (layers.plants && plantGeo) {
      const color = ["match", ["get", "fuel"], ...Object.entries(FUEL_COLORS).flat(), "#6f7a8c"] as unknown as ExpressionSpecification;
      o.push({ id: "plants", type: "circle", data: plantGeo, color, radius: ["interpolate", ["linear"], ["sqrt", ["get", "mw"]], 3, 0.8, 30, 2.6, 80, 6] as ExpressionSpecification, opacity: 0.75 });
    }
    return o;
  }, [layers, plantGeo, links]);

  const records = (id: string) => catalog.status === "ready" ? catalog.data.sources.find(s => s.id === id)?.records : undefined;
  const plantSrc = catalog.status === "ready" ? catalog.data.sources.find(s => s.id === "geo_power_plants") : undefined;
  const cableSrc = catalog.status === "ready" ? catalog.data.sources.find(s => s.id === "wd_cables") : undefined;

  return (
    <div className="flex flex-col gap-8">
      {/* Hero */}
      <section className="relative -mx-4 -mt-6 overflow-hidden border-b border-rule md:-mx-8 md:-mt-8" aria-label="AegisGrid introduction">
        <div className="grid min-h-[560px] lg:grid-cols-[minmax(0,520px)_1fr]">
          <div className="relative z-10 flex flex-col justify-center gap-5 px-4 py-10 md:px-8 animate-in">
            <div className="kicker">Rudra Labs · Project 06 · Infrastructure research terminal</div>
            <h1 className="wide text-[2.35rem] font-semibold leading-[1.06] tracking-tight md:text-[2.9rem]">
              Explore the infrastructure that <span className="text-volt-2">powers</span>, <span className="text-volt-2">connects</span> and <span className="text-amber">sustains</span> the world.
            </h1>
            <p className="max-w-xl text-[15px] leading-relaxed text-steel">
              AegisGrid brings together open data on electricity, transport, water and digital connectivity for {catalog.status === "ready" ? "217" : "over 200"} economies.
              Every figure carries its source, unit, year and collection date, and gaps in the data stay visible.
            </p>
            <div className="flex flex-wrap gap-2">
              <Link to="/atlas" className="btn-primary">Open the Atlas</Link>
              <Link to="/countries" className="btn">Country profiles</Link>
              <Link to="/data" className="btn">Data sources</Link>
            </div>
            <fieldset className="mt-2">
              <legend className="label mb-2">Globe layers</legend>
              <div className="flex flex-wrap gap-1.5">
                {([["plants", "Power plants ≥10 MW"], ["cables", "Cable connections (schematic)"], ["lights", "Night lights 2016"]] as [HeroLayer, string][]).map(([k, l]) => (
                  <button key={k} className={`chip ${layers[k] ? "chip-on" : ""}`} aria-pressed={layers[k]} onClick={() => setLayers(s => ({ ...s, [k]: !s[k] }))}>{l}</button>
                ))}
              </div>
            </fieldset>
          </div>
          <div className="relative min-h-[420px] bg-[radial-gradient(circle_at_50%_50%,#0b1a36_0%,#04070d_70%)]">
            <Suspense fallback={<div className="p-8"><Loading label="Loading globe" /></div>}>
              <MapView className="absolute inset-0" globe autoRotate attribution ariaLabel="Interactive globe of power plants and submarine-cable connections" initial={{ center: [40, 18], zoom: 1.75 }}
                overlays={overlays}
                popup={h => h.layer === "ov:plants" ? popupEl(String(h.properties.name), [["Fuel", String(h.properties.fuel)], ["Capacity", `${fmt(Number(h.properties.mw))} MW`], ["Commissioned", h.properties.year as number | null], ["Country", String(h.properties.iso3)]]) : null} />
            </Suspense>
            <div className="pointer-events-none absolute bottom-9 right-3 max-w-xs rounded-md border border-rule-2 bg-abyss/85 p-3 text-[11px] leading-relaxed text-fog backdrop-blur">
              {plants.status === "ready" && <div><span className="num text-steel">{plants.data.plants.length.toLocaleString("en-US")}</span> power plants ≥10 MW, WRI Global Power Plant Database v1.3 (2021, no longer updated).</div>}
              {links && <div className="mt-1"><span className="num text-steel">{links.features.length.toLocaleString("en-US")}</span> country pairs sharing a Wikidata-listed cable. Straight arcs, not cable routes.</div>}
              {layers.lights && <div className="mt-1">NASA VIIRS Black Marble 2016 composite.</div>}
            </div>
          </div>
        </div>
      </section>

      {/* Indicator previews */}
      <section aria-label="World indicator previews">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <div className="label mb-1">Global indicator previews</div>
            <h2 className="text-xl font-semibold tracking-tight">World aggregates, as published</h2>
          </div>
          <DeliveryBadge delivery="snapshot" />
        </div>
        {inds.status === "loading" && <Loading />}
        {inds.status === "error" && <ErrorState message={inds.error} onRetry={inds.reload} />}
        {inds.status === "ready" && (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {inds.data.map((d, i) => {
              const s = d.groups.WLD ?? [];
              const last = s[s.length - 1], first10 = s.find(([y]) => y === (last?.[0] ?? 0) - 10);
              const color = CATEGORY_META[d.category]?.color ?? "#3d8bff";
              return (
                <Link key={d.id} to={`/history?ind=${d.id}&c=WLD`} className="panel panel-pad group flex flex-col gap-3 transition hover:border-volt/50">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="label" style={{ color }}>{CATEGORY_META[d.category]?.label}</div>
                      <div className="mt-1 font-medium text-snow">{PREVIEW[i].label}</div>
                    </div>
                    {s.length > 1 && <Sparkline data={s.filter(([y]) => y >= 2000)} color={color} label={`World ${d.title} since 2000`} />}
                  </div>
                  {last ? (
                    <div className="flex items-baseline gap-2">
                      <span className="num text-3xl text-snow">{fmt(last[1])}</span>
                      <span className="text-xs text-fog">{d.unit} · {last[0]}</span>
                    </div>
                  ) : <div className="text-sm text-fog">No world aggregate published.</div>}
                  <div className="text-[11px] text-fog">
                    {first10 && last ? <>From {fmt(first10[1])} in {first10[0]} ({last[1] - first10[1] >= 0 ? "+" : "−"}{fmt(Math.abs(last[1] - first10[1]))} points). </> : null}
                    {d.provider}, collected {fmtDate(d.collected_at)}.
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* Dataset inventory */}
      <section className="panel panel-pad" aria-label="Dataset inventory">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <div className="label mb-1">Mapped infrastructure in this build</div>
            <h2 className="text-xl font-semibold tracking-tight">Record counts from the integrated datasets</h2>
          </div>
          <Link to="/data" className="link text-sm">Full catalogue →</Link>
        </div>
        <p className="mb-4 max-w-3xl text-sm text-fog">These are the numbers of records AegisGrid loaded and validated, after the stated filters. They are not global totals: open datasets miss assets, and some are dated.</p>
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-md border border-rule bg-rule sm:grid-cols-3 lg:grid-cols-5">
          {[
            ["geo_power_plants", "Power plants", "≥10 MW · WRI GPPD 2021"],
            ["geo_airports", "Airports", "large & medium · OurAirports"],
            ["geo_ports", "Ports", "Natural Earth 10m"],
            ["wd_dams", "Dams", "≥15 m with coordinates · Wikidata"],
            ["wd_cables", "Submarine cables", "catalogued · Wikidata"],
            ["geo_railways", "Rail segments", "generalised · Natural Earth"],
            ["geo_roads", "Major road segments", "generalised · Natural Earth"],
            ["geo_cities", "Cities", "≥750k people · Natural Earth"],
            ["wb_projects", "Infrastructure projects", "World Bank, approved 2015+"],
          ].map(([id, label, note]) => (
            <div key={id} className="bg-panel p-4">
              <dt className="label">{label}</dt>
              <dd className="num mt-1 text-2xl text-snow">{records(id)?.toLocaleString("en-US") ?? "—"}</dd>
              <dd className="mt-0.5 text-[11px] text-fog">{note}</dd>
            </div>
          ))}
          <div className="bg-panel p-4">
            <dt className="label">Indicators</dt>
            <dd className="num mt-1 text-2xl text-snow">{catalog.status === "ready" ? catalog.data.sources.filter(s => s.id.startsWith("ind_")).length : "—"}</dd>
            <dd className="mt-0.5 text-[11px] text-fog">World Bank WDI · OWID</dd>
          </div>
        </dl>
        <SourceLine sources={[plantSrc, cableSrc]} extra={catalog.status === "ready" ? `catalogue built ${fmtDate(catalog.data.generated_at)}` : undefined} />
      </section>

      {/* Modules */}
      <section aria-label="Modules">
        <div className="label mb-3">Modules</div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {NAV.flatMap(g => g.items).filter(i => i.to !== "/").map(it => (
            <Link key={it.to} to={it.to} className="panel group flex flex-col gap-2 p-4 transition hover:border-volt/50 hover:bg-panel-2">
              <div className="flex items-center justify-between"><span className="num text-[11px] text-amber">{it.code}</span><span className="text-fog transition group-hover:translate-x-0.5 group-hover:text-volt-2" aria-hidden>→</span></div>
              <div className="font-medium">{it.label}</div>
              <p className="text-xs leading-relaxed text-fog">{DESCRIPTIONS[it.to]}</p>
            </Link>
          ))}
        </div>
      </section>

      <Callout title="Scope">
        AegisGrid covers public, aggregate and generalised infrastructure data for research and education. It does not hold operational, real-time or security-sensitive information about specific facilities, and it does not describe vulnerabilities.
      </Callout>
    </div>
  );
}
