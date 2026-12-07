import { useMemo } from "react";
import type { FeatureCollection, Point } from "geojson";
import Chart, { axis } from "../components/Chart";
import IndicatorExplorer from "../components/IndicatorExplorer";
import { Callout, Loading, PageHeader, Section, SourceLine } from "../components/ui";
import { api, getJson, useAsync, useCatalogMap } from "../lib/data";
import { fmt } from "../lib/format";

const REGIONS: Record<string, string> = { EAS: "East Asia & Pacific", ECS: "Europe & Central Asia", LCN: "Latin America & Caribbean", MEA: "Middle East & N. Africa", NAC: "North America", SAS: "South Asia", SSF: "Sub-Saharan Africa" };

export default function Transport() {
  const world = useAsync(() => api.indicators(["air_passengers", "container_teu", "lpi"]));
  const airports = useAsync(() => getJson<FeatureCollection<Point>>("/data/geo/airports.geojson"));
  const countries = useAsync(() => api.countries());
  const catalog = useCatalogMap();

  const trend = useMemo(() => {
    if (world.status !== "ready") return null;
    const [air, teu] = world.data;
    return {
      legend: { top: 0, left: 0 }, grid: { top: 40, left: 60, right: 60 },
      tooltip: { trigger: "axis" },
      xAxis: axis({ type: "value", min: 2000, max: "dataMax", axisLabel: { ...axis().axisLabel, formatter: String } }),
      yAxis: [axis({ type: "value", name: "Air passengers (bn)" }), axis({ type: "value", name: "Containers (M TEU)", splitLine: { show: false } })],
      series: [
        { name: "Air passengers carried (bn)", type: "line", showSymbol: false, color: "#3d8bff", data: (air.groups.WLD ?? []).filter(([y]) => y >= 2000).map(([y, v]) => [y, v / 1e9]), tooltip: { valueFormatter: (v: number) => `${fmt(v, 2)} bn` } },
        { name: "Container port traffic (M TEU)", type: "line", yAxisIndex: 1, showSymbol: false, color: "#ffb020", data: (teu.groups.WLD ?? []).filter(([y]) => y >= 2000).map(([y, v]) => [y, v / 1e6]), tooltip: { valueFormatter: (v: number) => `${fmt(v)} M TEU` } },
      ],
    };
  }, [world]);

  const lpi = useMemo(() => {
    if (world.status !== "ready") return null;
    const d = world.data[2];
    const rows = Object.entries(REGIONS).map(([k, n]) => { const s = d.groups[k] ?? []; const last = s[s.length - 1]; return { n, v: last?.[1] ?? null, y: last?.[0] }; }).filter(r => r.v !== null).sort((a, b) => a.v! - b.v!);
    return {
      grid: { left: 170, top: 10, right: 40 }, tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, valueFormatter: (v: number) => fmt(v, 2) },
      xAxis: axis({ type: "value", min: 1, max: 5, name: "LPI score (1–5)" }),
      yAxis: axis({ type: "category", data: rows.map(r => r.n), axisLabel: { ...axis().axisLabel, fontFamily: "Geist Variable" } }),
      series: [{ type: "bar", data: rows.map(r => r.v), color: "#3d8bff", barWidth: 14, label: { show: true, position: "right", color: "#c3ccd9", formatter: (p: { value: number }) => fmt(p.value, 2) } }],
      year: rows[0]?.y,
    };
  }, [world]);

  const apt = useMemo(() => {
    if (airports.status !== "ready" || countries.status !== "ready") return null;
    const by = new Map<string, { large: number; medium: number; sched: number }>();
    for (const f of airports.data.features) {
      const p = f.properties as { iso3: string; kind: string; scheduled: boolean };
      const e = by.get(p.iso3) ?? { large: 0, medium: 0, sched: 0 };
      if (p.kind === "large") e.large++; else e.medium++;
      if (p.scheduled) e.sched++;
      by.set(p.iso3, e);
    }
    const names = new Map(countries.data.countries.map(c => [c.iso3, c.name]));
    return [...by.entries()].filter(([iso]) => names.has(iso)).map(([iso, e]) => ({ iso, name: names.get(iso)!, ...e })).sort((a, b) => b.large - a.large || b.medium - a.medium).slice(0, 15);
  }, [airports, countries]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader kicker="Module 03 · Transport" title="Transport infrastructure">
        Air, rail and maritime activity and the World Bank's Logistics Performance Index, with airport, port, rail and road geography in the Atlas. Traffic statistics measure use of infrastructure, not its physical extent.
      </PageHeader>

      <IndicatorExplorer title="Transport indicators by country" initialCountries={["CHN", "USA", "IND"]} choices={[
        { id: "air_passengers", label: "Air passengers" }, { id: "air_departures", label: "Air departures" }, { id: "air_freight", label: "Air freight", ramp: "amber" },
        { id: "container_teu", label: "Container port traffic", ramp: "teal" }, { id: "rail_km", label: "Rail lines", ramp: "amber", note: "Reporting ends in 2021, and fewer than a third of countries have a value from the last five years." },
        { id: "rail_passenger_km", label: "Rail passenger-km" }, { id: "rail_goods", label: "Rail freight", ramp: "amber" }, { id: "lpi", label: "Logistics Performance Index", ramp: "teal", note: "Survey years only: 2007, 2010, 2012, 2014, 2016, 2018, 2022." },
      ]} />

      <div className="grid gap-6 xl:grid-cols-2">
        <Section title="World air and container traffic" kicker="ICAO · Lloyd's via World Bank">
          {trend ? <Chart option={trend} height={320} ariaLabel="World air passengers and container port traffic since 2000" /> : <Loading />}
          <p className="mt-2 text-xs text-fog">Air passengers fell sharply in 2020–21 during the COVID-19 pandemic. Both series are published World Bank world aggregates.</p>
          <SourceLine sources={[catalog.status === "ready" ? catalog.data.get("ind_air_passengers") : undefined, catalog.status === "ready" ? catalog.data.get("ind_container_teu") : undefined]} />
        </Section>
        <Section title="Logistics performance by region" kicker="World Bank LPI">
          {lpi ? <Chart option={lpi} height={320} ariaLabel="Logistics Performance Index by region" /> : <Loading />}
          <p className="mt-2 text-xs text-fog">Published regional aggregates for {lpi?.year ?? "the latest survey"}. LPI is a survey of logistics professionals' perceptions, not a physical measure.</p>
          <SourceLine sources={[catalog.status === "ready" ? catalog.data.get("ind_lpi") : undefined]} />
        </Section>
      </div>

      <Section title="Airports in the dataset by country" kicker="OurAirports">
        {!apt ? <Loading /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-sm">
              <thead><tr><th className="th">Country</th><th className="th text-right">Large</th><th className="th text-right">Medium</th><th className="th text-right">With scheduled service</th></tr></thead>
              <tbody>{apt.map(r => <tr key={r.iso}><td className="td text-steel">{r.name}</td><td className="td num text-right">{r.large}</td><td className="td num text-right">{r.medium}</td><td className="td num text-right text-fog">{r.sched}</td></tr>)}</tbody>
            </table>
          </div>
        )}
        <p className="mt-2 text-xs text-fog">Counts of OurAirports records classed large or medium, sorted by large airports. OurAirports is community-maintained; classification is by size, not traffic.</p>
        <SourceLine sources={[catalog.status === "ready" ? catalog.data.get("geo_airports") : undefined]} />
      </Section>

      <Callout title="Rail and road geography">Railway and major-road lines from Natural Earth are shown in the Atlas. They are generalised for small-scale maps, so they show network shape, not length or condition. OpenStreetMap extracts could not be reached during the build.</Callout>
    </div>
  );
}
