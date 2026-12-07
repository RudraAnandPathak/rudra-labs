import { lazy, Suspense, useMemo, useState } from "react";
import type { ExpressionSpecification } from "maplibre-gl";
import type { FeatureCollection, Point } from "geojson";
import Chart, { axis } from "../components/Chart";
import CountryPicker from "../components/CountryPicker";
import IndicatorExplorer from "../components/IndicatorExplorer";
import { Callout, Loading, PageHeader, Section, SourceLine } from "../components/ui";
import { popupEl } from "../components/mapUtils";
import { api, getJson, useAsync, useCatalogMap } from "../lib/data";
import { fmt } from "../lib/format";
import { latestAtOrBefore } from "../lib/shared/stats";

const MapView = lazy(() => import("../components/MapView"));

export default function Water() {
  const ladder = useAsync(() => api.indicators(["water_safely", "water_basic", "sanitation_safely", "sanitation_basic", "water_safely_urban", "water_safely_rural"]));
  const countries = useAsync(() => api.countries());
  const dams = useAsync(() => getJson<FeatureCollection<Point>>("/data/geo/dams.geojson"));
  const catalog = useCatalogMap();
  const [iso, setIso] = useState<string[]>(["ETH", "IND", "BRA", "IDN"]);

  const cs = countries.status === "ready" ? countries.data.countries : [];
  const ladderOption = useMemo(() => {
    if (ladder.status !== "ready" || !cs.length) return null;
    const [ws, wb, ss, sb] = ladder.data;
    const sel = ["WLD", ...iso];
    const name = (i: string) => (i === "WLD" ? "World" : cs.find(c => c.iso3 === i)?.name ?? i);
    const pick = (ind: typeof ws, i: string) => (i === "WLD" ? ind.groups.WLD?.[ind.groups.WLD.length - 1] ?? null : latestAtOrBefore(ind.data[i], 2024, 6));
    const v = (ind: typeof ws, i: string) => pick(ind, i)?.[1] ?? null;
    const bar = (n: string, color: string, data: (number | null)[], stack: string) => ({ name: n, type: "bar", stack, color, barWidth: 14, data });
    return {
      legend: { top: 0, left: 0 }, grid: { top: 50, left: 120, right: 20 },
      tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, valueFormatter: (x: number | null) => (x === null ? "no data" : `${fmt(x)} %`) },
      xAxis: axis({ type: "value", max: 100, name: "% of population" }),
      yAxis: axis({ type: "category", data: sel.map(name), inverse: true, axisLabel: { ...axis().axisLabel, fontFamily: "Geist Variable" } }),
      series: [
        bar("Water: safely managed", "#2fc4d6", sel.map(i => v(ws, i)), "w"),
        bar("Water: basic (not safely managed)", "#14808e", sel.map(i => { const a = v(wb, i), b = v(ws, i); return a !== null && b !== null ? Math.max(0, a - b) : null; }), "w"),
        bar("Sanitation: safely managed", "#ffb020", sel.map(i => v(ss, i)), "s"),
        bar("Sanitation: basic (not safely managed)", "#a87110", sel.map(i => { const a = v(sb, i), b = v(ss, i); return a !== null && b !== null ? Math.max(0, a - b) : null; }), "s"),
      ],
    };
  }, [ladder, cs, iso]);

  const missingSafely = ladder.status === "ready" ? iso.filter(i => !latestAtOrBefore(ladder.data[0].data[i], 2024, 6)) : [];

  const damStats = useMemo(() => {
    if (dams.status !== "ready" || !cs.length) return null;
    const by = new Map<string, number>();
    for (const f of dams.data.features) { const k = String(f.properties?.iso3 ?? ""); by.set(k, (by.get(k) ?? 0) + 1); }
    const names = new Map(cs.map(c => [c.iso3, c.name]));
    const tallest = [...dams.data.features].sort((a, b) => Number(b.properties?.height_m) - Number(a.properties?.height_m)).slice(0, 10);
    return { top: [...by.entries()].filter(([k]) => names.has(k)).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, n]) => ({ name: names.get(k)!, n })), tallest };
  }, [dams, cs]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader kicker="Module 04 · Water" title="Water & sanitation infrastructure">
        Drinking-water and sanitation service levels from the WHO/UNICEF Joint Monitoring Programme (via the World Bank), freshwater stress from FAO AQUASTAT, and large dams from Wikidata.
      </PageHeader>

      <IndicatorExplorer title="Water indicators by country" initialCountries={["ETH", "IND", "BRA"]} choices={[
        { id: "water_basic", label: "Basic drinking water", ramp: "teal" }, { id: "water_safely", label: "Safely managed water", ramp: "teal", note: "Not estimated for many countries – grey areas are missing data, not zero access." },
        { id: "sanitation_basic", label: "Basic sanitation", ramp: "teal" }, { id: "sanitation_safely", label: "Safely managed sanitation", ramp: "teal" },
        { id: "water_safely_rural", label: "Safely managed water (rural)", ramp: "teal" }, { id: "water_stress", label: "Freshwater stress", ramp: "amber", note: "Withdrawals as % of available renewable freshwater. Above 100% means withdrawals exceed renewable supply." },
      ]} />

      <Section title="Service ladders" kicker="WHO/UNICEF JMP via World Bank">
        <div className="mb-4 max-w-xl">{countries.status === "ready" && <CountryPicker countries={cs} value={iso} onChange={setIso} max={7} label="Countries (World always shown)" />}</div>
        {ladderOption ? <Chart option={ladderOption} height={Math.max(240, 70 + 46 * (iso.length + 1))} ariaLabel="Drinking-water and sanitation service ladders" /> : <Loading />}
        <p className="mt-2 text-xs text-fog">
          Latest value per country within 2018–2024. "Basic (not safely managed)" is the basic share minus the safely managed share. {missingSafely.length > 0 && <span className="text-amber">No safely-managed water estimate for {missingSafely.map(i => cs.find(c => c.iso3 === i)?.name ?? i).join(", ")}, so only the total basic bar can be read for them.</span>}
        </p>
        <SourceLine sources={[catalog.status === "ready" ? catalog.data.get("ind_water_safely") : undefined]} />
      </Section>

      <Section title="Large dams" kicker="Wikidata (CC0)">
        <Callout tone="warn" title="Partial catalogue">Wikidata lists {dams.status === "ready" ? dams.data.features.length.toLocaleString("en-US") : "—"} dams ≥15 m with coordinates. The ICOLD World Register of Dams lists tens of thousands of large dams but is not openly licensed, so this layer is incomplete and uneven by country.</Callout>
        <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_360px]">
          <div className="relative h-[380px] overflow-hidden rounded-md border border-rule">
            <Suspense fallback={<Loading label="Loading map" />}>
              <MapView className="absolute inset-0" ariaLabel="Map of large dams from Wikidata"
                overlays={[{ id: "dams", type: "circle", data: "/data/geo/dams.geojson", color: "#2fc4d6", radius: ["interpolate", ["linear"], ["get", "height_m"], 15, 1.6, 300, 6] as ExpressionSpecification, opacity: 0.8 }]}
                popup={h => popupEl(String(h.properties.name), [["Height", `${fmt(Number(h.properties.height_m))} m`], ["Opened", h.properties.built as number], ["River / basin", h.properties.river as string]], typeof h.properties.id === "string" ? { label: "Wikidata", url: `https://www.wikidata.org/wiki/${h.properties.id}` } : undefined)} />
            </Suspense>
          </div>
          {damStats && (
            <div className="grid gap-4">
              <div>
                <div className="label mb-1">Most records</div>
                <table className="w-full text-sm"><tbody>{damStats.top.map(r => <tr key={r.name}><td className="td text-steel">{r.name}</td><td className="td num text-right">{r.n}</td></tr>)}</tbody></table>
              </div>
              <div>
                <div className="label mb-1">Tallest recorded</div>
                <table className="w-full text-sm"><tbody>{damStats.tallest.map(f => <tr key={String(f.properties?.id)}><td className="td max-w-[200px] truncate text-steel">{String(f.properties?.name)}</td><td className="td num text-right">{fmt(Number(f.properties?.height_m), 0)} m</td></tr>)}</tbody></table>
              </div>
            </div>
          )}
        </div>
        <SourceLine sources={[catalog.status === "ready" ? catalog.data.get("wd_dams") : undefined]} extra="Counts reflect Wikidata coverage, not how many dams a country has." />
      </Section>
    </div>
  );
}
