import { useMemo, useState } from "react";
import Chart, { axis } from "../components/Chart";
import CountryPicker from "../components/CountryPicker";
import IndicatorExplorer from "../components/IndicatorExplorer";
import { Callout, ErrorState, Loading, PageHeader, Section, Segmented, SourceLine } from "../components/ui";
import { api, useAsync, useCatalogMap } from "../lib/data";
import { loadPlants } from "../lib/geo";
import { FUEL_COLORS, MIX_COLORS, fmt } from "../lib/format";
import { latestAtOrBefore } from "../lib/shared/stats";

const MIX_LABEL: Record<string, string> = { coal: "Coal", gas: "Gas", oil: "Oil", nuclear: "Nuclear", hydro: "Hydro", wind: "Wind", solar: "Solar", bioenergy: "Bioenergy", other_renewables: "Other renewables" };

export default function Energy() {
  const countries = useAsync(() => api.countries());
  const mix = useAsync(() => api.energyMix());
  const plants = useAsync(() => loadPlants());
  const gap = useAsync(() => api.indicators(["elec_access_urban", "elec_access_rural"]));
  const catalog = useCatalogMap();
  const [mixIso, setMixIso] = useState<string[]>(["IND"]);
  const [mixMode, setMixMode] = useState<"twh" | "share">("share");
  const [fleetIso, setFleetIso] = useState<string[]>([]);

  const cs = countries.status === "ready" ? countries.data.countries : [];
  const cname = (iso: string) => (iso === "WLD" ? "World" : cs.find(c => c.iso3 === iso)?.name ?? iso);

  const mixOption = useMemo(() => {
    if (mix.status !== "ready") return null;
    const iso = mixIso[0] ?? "WLD";
    const d = mix.data.data[iso];
    if (!d) return null;
    const years = Object.keys(d).map(Number).sort((a, b) => a - b).filter(y => y >= 1990);
    const totals = years.map(y => d[String(y)].reduce<number>((s, v) => s + (v ?? 0), 0));
    return {
      legend: { type: "scroll", top: 0, left: 0, right: 0 }, grid: { top: 40, left: 56 },
      tooltip: { trigger: "axis", valueFormatter: (v: number) => (mixMode === "share" ? `${fmt(v)} %` : `${fmt(v)} TWh`) },
      xAxis: axis({ type: "category", data: years.map(String), boundaryGap: false }),
      yAxis: axis({ type: "value", name: mixMode === "share" ? "% of generation" : "TWh", max: mixMode === "share" ? 100 : undefined }),
      series: mix.data.sources.map((s, i) => ({
        name: MIX_LABEL[s] ?? s, type: "line", stack: "mix", areaStyle: { opacity: 0.85 }, showSymbol: false, lineStyle: { width: 0 }, color: MIX_COLORS[s],
        data: years.map((y, j) => { const v = d[String(y)][i]; return v === null ? null : mixMode === "share" ? (totals[j] ? (v / totals[j]) * 100 : null) : v; }),
      })),
    };
  }, [mix, mixIso, mixMode]);

  const fleet = useMemo(() => {
    if (plants.status !== "ready") return null;
    const sel = fleetIso[0];
    const list = sel ? plants.data.plants.filter(p => p.iso3 === sel) : plants.data.plants;
    const byFuel = new Map<string, { mw: number; n: number }>();
    for (const p of list) { const e = byFuel.get(p.fuel) ?? { mw: 0, n: 0 }; e.mw += p.mw; e.n++; byFuel.set(p.fuel, e); }
    const rows = [...byFuel.entries()].sort((a, b) => b[1].mw - a[1].mw);
    const total = rows.reduce((s, [, e]) => s + e.mw, 0);
    const largest = [...list].sort((a, b) => b.mw - a.mw).slice(0, 8);
    const byCountry = new Map<string, number>();
    if (!sel) for (const p of list) byCountry.set(p.iso3, (byCountry.get(p.iso3) ?? 0) + p.mw);
    return { rows, total, n: list.length, largest, topCountries: [...byCountry.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12) };
  }, [plants, fleetIso]);

  const gapOption = useMemo(() => {
    if (gap.status !== "ready" || !cs.length) return null;
    const [u, r] = gap.data;
    const rows = cs.map(c => ({ iso: c.iso3, name: c.name, u: latestAtOrBefore(u.data[c.iso3], 2024, 4), r: latestAtOrBefore(r.data[c.iso3], 2024, 4) }))
      .filter(x => x.u && x.r && x.u[1] - x.r[1] > 0).map(x => ({ ...x, g: x.u![1] - x.r![1] })).sort((a, b) => b.g - a.g).slice(0, 20).reverse();
    return {
      grid: { left: 150, top: 30, right: 30 }, legend: { top: 0, left: 0 }, tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, valueFormatter: (v: number) => `${fmt(v)} %` },
      xAxis: axis({ type: "value", max: 100, name: "% with electricity" }),
      yAxis: axis({ type: "category", data: rows.map(x => x.name), axisLabel: { ...axis().axisLabel, fontFamily: "Geist Variable", width: 140, overflow: "truncate" } }),
      series: [
        { name: "Rural", type: "scatter", symbolSize: 9, color: "#ffb020", data: rows.map(x => x.r![1]) },
        { name: "Urban", type: "scatter", symbolSize: 9, color: "#3d8bff", data: rows.map(x => x.u![1]) },
      ],
    };
  }, [gap, cs]);

  const plantSrc = catalog.status === "ready" ? catalog.data.get("geo_power_plants") : undefined;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader kicker="Module 02 · Energy" title="Energy infrastructure">
        Who has electricity, how it is generated, and where large power plants are. Access data comes from the World Bank (SDG 7); generation and demand from Ember and the Energy Institute via Our World in Data; plant locations from the WRI Global Power Plant Database.
      </PageHeader>

      <IndicatorExplorer title="Energy indicators by country" initialCountries={["IND", "NGA", "BRA"]} choices={[
        { id: "elec_access", label: "Electricity access" }, { id: "clean_cooking", label: "Clean cooking" },
        { id: "renewables_share_elec", label: "Renewable share", ramp: "teal" }, { id: "low_carbon_share_elec", label: "Low-carbon share", ramp: "teal" },
        { id: "fossil_share_elec", label: "Fossil share", ramp: "amber" }, { id: "elec_demand_pc", label: "Demand per person", ramp: "amber" },
        { id: "elec_generation", label: "Total generation", ramp: "amber" }, { id: "net_elec_imports_share", label: "Net imports", ramp: "volt", note: "Negative values are net exports." },
        { id: "energy_pc", label: "Primary energy / person", ramp: "amber" },
      ]} />

      <div className="grid gap-6 xl:grid-cols-2">
        <Section title="Electricity generation mix" kicker="Ember · Energy Institute via OWID" aside={<Segmented label="Mix units" value={mixMode} onChange={setMixMode} options={[{ value: "share", label: "% share" }, { value: "twh", label: "TWh" }]} />}>
          {mix.status === "error" && <ErrorState message={mix.error} onRetry={mix.reload} />}
          {countries.status === "ready" && (
            <div className="mb-3 max-w-sm"><CountryPicker single countries={cs} value={mixIso} onChange={setMixIso} label="Country (clear for World)" /></div>
          )}
          {mixIso.length > 0 && <button className="chip mb-3" onClick={() => setMixIso([])}>Show World</button>}
          {mix.status === "loading" ? <Loading /> : mixOption ? <Chart option={mixOption} height={320} ariaLabel={`Electricity generation mix for ${cname(mixIso[0] ?? "WLD")}`} /> : <p className="text-sm text-fog">No generation-mix data for {cname(mixIso[0] ?? "WLD")}.</p>}
          <p className="mt-2 text-xs text-fog">{cname(mixIso[0] ?? "WLD")}. Shares are calculated from the TWh values shown; years where a source is missing are left blank, so shares in early years may not sum to 100%.</p>
          <SourceLine sources={[catalog.status === "ready" ? catalog.data.get("owid_energy_mix") : undefined]} />
        </Section>

        <Section title="Urban–rural electricity gap" kicker="World Bank · SDG 7.1.1">
          {gap.status === "loading" ? <Loading /> : gapOption ? <Chart option={gapOption} height={420} ariaLabel="Twenty largest urban–rural gaps in electricity access" /> : null}
          <p className="mt-2 text-xs text-fog">The 20 countries with the largest gap between urban and rural access, using each country's latest value from 2020–2024.</p>
          <SourceLine sources={[catalog.status === "ready" ? catalog.data.get("ind_elec_access_urban") : undefined]} />
        </Section>
      </div>

      <Section title="Power-plant fleet (≥10 MW)" kicker="WRI Global Power Plant Database v1.3">
        <Callout tone="warn" title="Dated dataset">GPPD was last updated in 2021 and is no longer maintained. Plants built since then are missing and some listed plants have retired. Use it for structure, not current totals.</Callout>
        <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,360px)_1fr]">
          <div className="flex flex-col gap-4">
            {countries.status === "ready" && <CountryPicker single countries={cs} value={fleetIso} onChange={setFleetIso} label="Country (clear for all)" />}
            {fleetIso.length > 0 && <button className="chip self-start" onClick={() => setFleetIso([])}>All countries</button>}
            {plants.status === "loading" && <Loading />}
            {plants.status === "error" && <ErrorState message={plants.error} onRetry={plants.reload} />}
            {fleet && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div><div className="label">Plants</div><div className="num text-2xl">{fleet.n.toLocaleString("en-US")}</div></div>
                  <div><div className="label">Listed capacity</div><div className="num text-2xl">{fmt(fleet.total / 1000)} <span className="text-sm text-fog">GW</span></div></div>
                </div>
                <ul className="flex flex-col gap-1.5">
                  {fleet.rows.map(([f, e]) => (
                    <li key={f} className="text-sm">
                      <div className="flex justify-between"><span className="text-steel">{f}</span><span className="num text-fog">{fmt(e.mw / 1000)} GW · {e.n}</span></div>
                      <div className="mt-0.5 h-1.5 rounded bg-graphite"><div className="h-1.5 rounded" style={{ width: `${(e.mw / fleet.total) * 100}%`, background: FUEL_COLORS[f] ?? "#6f7a8c" }} /></div>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
          {fleet && (
            <div className="grid gap-6 md:grid-cols-2">
              <div>
                <div className="label mb-2">Largest listed plants</div>
                <table className="w-full text-sm">
                  <thead><tr><th className="th">Plant</th><th className="th">Fuel</th><th className="th text-right">MW</th></tr></thead>
                  <tbody>{fleet.largest.map(p => <tr key={p.id}><td className="td max-w-[180px] truncate text-steel" title={p.name}>{p.name}</td><td className="td text-fog">{p.fuel}</td><td className="td num text-right">{fmt(p.mw, 0)}</td></tr>)}</tbody>
                </table>
              </div>
              {fleet.topCountries.length > 0 && (
                <div>
                  <div className="label mb-2">Listed capacity by country</div>
                  <table className="w-full text-sm">
                    <thead><tr><th className="th">Country</th><th className="th text-right">GW</th></tr></thead>
                    <tbody>{fleet.topCountries.map(([iso, mw]) => <tr key={iso}><td className="td text-steel">{cname(iso)}</td><td className="td num text-right">{fmt(mw / 1000)}</td></tr>)}</tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
        <SourceLine sources={[plantSrc]} extra="Capacity is nameplate as recorded, filtered to ≥10 MW (99.1% of listed capacity)." />
      </Section>
    </div>
  );
}
