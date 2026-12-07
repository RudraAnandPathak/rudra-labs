import { lazy, Suspense, useMemo, useState } from "react";
import type { ExpressionSpecification } from "maplibre-gl";
import Chart, { axis } from "../components/Chart";
import IndicatorExplorer from "../components/IndicatorExplorer";
import { Callout, Loading, PageHeader, Section, SourceLine } from "../components/ui";
import { api, useAsync, useCatalogMap } from "../lib/data";
import { cableLinks } from "../lib/geo";
import { fmt } from "../lib/format";

const MapView = lazy(() => import("../components/MapView"));
const REG: Record<string, [string, string]> = { NAC: ["North America", "#3d8bff"], ECS: ["Europe & Central Asia", "#6aa9ff"], LCN: ["Latin America & Caribbean", "#3ccf91"], EAS: ["East Asia & Pacific", "#2fc4d6"], MEA: ["Middle East & N. Africa", "#a48bff"], SAS: ["South Asia", "#ffb020"], SSF: ["Sub-Saharan Africa", "#ff6b5e"] };

export default function Digital() {
  const data = useAsync(() => Promise.all([api.cables(), api.countries(), api.indicator("internet_users")]));
  const catalog = useCatalogMap();
  const [focus, setFocus] = useState<string | null>(null);
  const [q, setQ] = useState("");

  const cmap = useMemo(() => new Map(data.status === "ready" ? data.data[1].countries.map(c => [c.iso3, c]) : []), [data]);
  const links = useMemo(() => (data.status === "ready" ? cableLinks(data.data[0], cmap) : null), [data, cmap]);

  const overlay = useMemo(() => {
    if (!links) return [];
    const color = focus ? (["case", ["any", ["==", ["get", "a"], focus], ["==", ["get", "b"], focus]], "#ffb020", "#1f4f99"] as ExpressionSpecification) : "#ffb020";
    return [{ id: "links", type: "line" as const, data: links, color, width: ["interpolate", ["linear"], ["get", "n"], 1, 0.6, 6, 2.4] as ExpressionSpecification, opacity: focus ? 0.8 : 0.4, interactive: true }];
  }, [links, focus]);

  const partners = useMemo(() => {
    if (data.status !== "ready" || !focus) return [];
    return data.data[0].links.filter(l => l.a === focus || l.b === focus).map(l => ({ iso: l.a === focus ? l.b : l.a, n: l.n })).sort((a, b) => b.n - a.n);
  }, [data, focus]);

  const regional = useMemo(() => {
    if (data.status !== "ready") return null;
    const ind = data.data[2];
    return {
      legend: { type: "scroll", top: 0, left: 0, right: 0 }, grid: { top: 44, left: 48 },
      tooltip: { trigger: "axis", valueFormatter: (v: number) => `${fmt(v)} %` },
      xAxis: axis({ type: "value", min: 2000, max: "dataMax", axisLabel: { ...axis().axisLabel, formatter: String } }),
      yAxis: axis({ type: "value", max: 100, name: "% of population" }),
      series: [...Object.entries(REG).map(([k, [n, c]]) => ({ name: n, type: "line", showSymbol: false, color: c, data: (ind.groups[k] ?? []).filter(([y]) => y >= 2000) })),
        { name: "World", type: "line", showSymbol: false, color: "#f2f5fa", lineStyle: { type: "dashed" }, data: (ind.groups.WLD ?? []).filter(([y]) => y >= 2000) }],
    };
  }, [data]);

  const cables = data.status === "ready" ? data.data[0] : null;
  const filtered = cables ? cables.cables.filter(c => !q || c.name.toLowerCase().includes(q.toLowerCase()) || c.countries.some(i => cmap.get(i)?.name.toLowerCase().includes(q.toLowerCase()))).slice(0, 60) : [];
  const top = cables ? Object.entries(cables.per_country).sort((a, b) => b[1] - a[1]).slice(0, 12) : [];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader kicker="Module 05 · Digital Observatory" title="Digital infrastructure">
        Internet use, fixed broadband and mobile subscriptions from the ITU (via the World Bank), and the international submarine-cable connection graph from Wikidata.
      </PageHeader>

      <IndicatorExplorer title="Digital indicators by country" initialCountries={["NGA", "IND", "IDN"]} choices={[
        { id: "internet_users", label: "Internet use" }, { id: "broadband_subs", label: "Fixed broadband", note: "Subscriptions per 100 people; households share connections, so this is not the share of people with broadband." },
        { id: "mobile_subs", label: "Mobile subscriptions", note: "Can exceed 100 because people hold several SIM cards." }, { id: "secure_servers", label: "Secure Internet servers", ramp: "amber", note: "Per million people, from Netcraft. Reflects hosting location, not national use." },
      ]} />

      <Section title="Internet use by region" kicker="ITU via World Bank">
        {regional ? <Chart option={regional} height={320} ariaLabel="Internet use by World Bank region since 2000" /> : <Loading />}
        <SourceLine sources={[catalog.status === "ready" ? catalog.data.get("ind_internet_users") : undefined]} extra="Published regional aggregates." />
      </Section>

      <Section title="Submarine-cable connections" kicker="Wikidata (CC0)">
        <Callout tone="warn" title="Schematic, partial">
          Each arc links two countries' capitals when Wikidata lists at least one cable landing in both. Arcs are not cable routes. Wikidata catalogues {cables?.cables.length ?? "—"} cables; commercial registries such as TeleGeography track several hundred, but their route data needs a paid licence. Landing points and capacities are deliberately not shown.
        </Callout>
        <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_320px]">
          <div className="relative h-[440px] overflow-hidden rounded-md border border-rule">
            <Suspense fallback={<Loading label="Loading map" />}>
              <MapView className="absolute inset-0" ariaLabel="Schematic map of countries connected by submarine cables" overlays={overlay} selectedIso={focus}
                onCountryClick={iso => setFocus(f => (f === iso ? null : iso))} onFeatureClick={h => setFocus(String(h.properties.a))} />
            </Suspense>
          </div>
          <div className="flex flex-col gap-3">
            {focus ? (
              <div>
                <div className="flex items-center justify-between"><div className="font-medium">{cmap.get(focus)?.name}</div><button className="chip" onClick={() => setFocus(null)}>Clear</button></div>
                <p className="mt-1 text-xs text-fog">{cables?.per_country[focus] ?? 0} catalogued cables · linked to {partners.length} countries.</p>
                <ul className="mt-2 max-h-72 overflow-y-auto text-sm">
                  {partners.map(p => <li key={p.iso} className="flex justify-between border-t border-rule py-1"><button className="text-left text-steel hover:text-snow" onClick={() => setFocus(p.iso)}>{cmap.get(p.iso)?.name ?? p.iso}</button><span className="num text-fog">{p.n}</span></li>)}
                </ul>
              </div>
            ) : (
              <div>
                <div className="label mb-1">Most catalogued cables</div>
                <p className="mb-2 text-xs text-fog">Click a country on the map to see its connections.</p>
                <table className="w-full text-sm"><tbody>{top.map(([iso, n]) => <tr key={iso}><td className="td"><button className="text-steel hover:text-snow" onClick={() => setFocus(iso)}>{cmap.get(iso)?.name ?? iso}</button></td><td className="td num text-right">{n}</td></tr>)}</tbody></table>
              </div>
            )}
          </div>
        </div>
        <div className="mt-5">
          <label htmlFor="cq" className="label mb-1 block">Search the cable catalogue</label>
          <input id="cq" className="field max-w-md" placeholder="Cable or country name" value={q} onChange={e => setQ(e.target.value.slice(0, 60))} />
          <div className="mt-3 max-h-80 overflow-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead className="sticky top-0 bg-panel"><tr><th className="th">Cable</th><th className="th">Countries (Wikidata)</th><th className="th text-right">Length</th><th className="th text-right">In service</th></tr></thead>
              <tbody>{filtered.map(c => (
                <tr key={c.id}>
                  <td className="td"><a className="link" href={`https://www.wikidata.org/wiki/${c.id}`} target="_blank" rel="noopener noreferrer">{c.name}</a></td>
                  <td className="td text-xs text-fog">{c.countries.length ? c.countries.map(i => cmap.get(i)?.name ?? i).join(", ") : "not recorded"}</td>
                  <td className="td num text-right">{c.length_km ? `${fmt(c.length_km, 0)} km` : "—"}</td>
                  <td className="td num text-right">{c.year ?? "—"}</td>
                </tr>))}</tbody>
            </table>
          </div>
        </div>
        <SourceLine sources={[catalog.status === "ready" ? catalog.data.get("wd_cables") : undefined]} />
      </Section>

      <Callout title="Not included">Data-centre locations are not shown: no openly licensed, reasonably complete dataset exists (PeeringDB's terms forbid reproduction; commercial registries are paid). See the Data Observatory for details.</Callout>
    </div>
  );
}
