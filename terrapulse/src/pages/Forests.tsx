import { useMemo, useState } from "react";
import Chart, { axis } from "../components/Chart";
import CountrySearch from "../components/CountrySearch";
import IndicatorExplorer from "../components/IndicatorExplorer";
import LayerPreview from "../components/LayerPreview";
import { Callout, ErrorState, Loading, PageHeader, Section, SourceLine } from "../components/ui";
import { api, useAsync, useSources } from "../lib/data";
import { fmtNum } from "../lib/format";

export default function Forests() {
  return (
    <div>
      <PageHeader eyebrow="Module 04 · Deforestation Intelligence" title={<>Forests: <span className="italic text-lime">loss, change</span> and recovery</>}
        intro="Two independent views of the world's forests: national forest-area statistics reported to the FAO, and Landsat-based tree cover loss mapped by the University of Maryland and Global Forest Watch. They measure different things and should be read together." />
      <Section kicker="Two ways of measuring" title="Why the numbers differ">
        <div className="grid gap-3 md:grid-cols-3">
          <Callout title="Forest area (FAO)">Land use reported by countries: land over 0.5 ha with trees above 5 m and over 10 % canopy cover. Captures net change, including regrowth and plantations.</Callout>
          <Callout title="Tree cover loss (UMD/GFW)">Satellite-detected removal or death of trees taller than 5 m. Counts gross loss, including plantation harvest and fire, whether or not trees regrow.</Callout>
          <Callout tone="warn" title="Permanent vs temporary loss">Tree cover loss is not the same as deforestation. The fire-driven series below is one part of mostly temporary loss. A full permanent/temporary split needs GFW's driver classification, which is not included here.</Callout>
        </div>
      </Section>
      <Section kicker="Country explorer" title="Forest statistics by country">
        <IndicatorExplorer initialCountries={["BRA", "IND", "IDN"]} choices={[
          { id: "forest_share", label: "Forest cover (% land)", ramp: "green", higherIsWorse: false },
          { id: "tree_cover_loss", label: "Tree cover loss (ha)", ramp: "loss" },
          { id: "tree_cover_loss_fire", label: "Loss from wildfire (ha)", ramp: "loss" },
        ]} />
      </Section>
      <Section kicker="Loss composition" title="How much tree cover loss was fire-driven?"><LossComposition /></Section>
      <Section kicker="Satellite views" title="Mapped forest change and vegetation health">
        <div className="grid gap-4 lg:grid-cols-2">
          <LayerPreview layerId="forest_loss" view={{ center: [-58, -8], zoom: 3 }} caption="Red pixels mark 30 m Landsat cells where tree cover was lost at some point in 2001–2024. Zoom in on the map to see detail." />
          <LayerPreview layerId="ndvi" daysBack={8} caption="8-day composite NDVI from MODIS Terra. Darker green = denser, healthier green vegetation." />
        </div>
      </Section>
    </div>
  );
}

function LossComposition() {
  const total = useAsync(() => api.indicator("tree_cover_loss"));
  const fire = useAsync(() => api.indicator("tree_cover_loss_fire"));
  const countries = useAsync(() => api.countries());
  const sources = useSources();
  const [iso, setIso] = useState<string>("WORLD");
  const rows = useMemo(() => {
    if (total.status !== "ready" || fire.status !== "ready") return null;
    const t = iso === "WORLD" ? total.data.world : total.data.data[iso] ?? [];
    const f = new Map(iso === "WORLD" ? fire.data.world : fire.data.data[iso] ?? []);
    return t.map(([y, v]) => ({ y, total: v, fire: f.get(y) ?? null }));
  }, [total, fire, iso]);
  if (total.status === "error") return <ErrorState message={total.error} />;
  if (!rows || countries.status !== "ready") return <Loading />;
  const name = iso === "WORLD" ? "World" : countries.data.find(c => c.iso3 === iso)?.name ?? iso;
  const scale = iso === "WORLD" ? 1e6 : 1e3;
  const unit = iso === "WORLD" ? "million ha" : "thousand ha";
  return (
    <div className="card card-pad">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink">{name}: annual tree cover loss split into wildfire-driven and other drivers</p>
        <div className="flex gap-2">
          <button className={`chip ${iso === "WORLD" ? "chip-on" : ""}`} onClick={() => setIso("WORLD")}>World</button>
          <CountrySearch className="w-56" countries={countries.data} onSelect={c => setIso(c.iso3)} placeholder="Choose a country…" />
        </div>
      </div>
      {rows.length === 0 ? <p className="text-sm text-mute">No tree cover loss data for {name}.</p> : (
        <Chart height={300} ariaLabel={`Tree cover loss composition for ${name}`} option={{
          legend: { show: true }, tooltip: { trigger: "axis", valueFormatter: (v: number) => (v === null ? "no data" : `${fmtNum(v, 2)} ${unit}`) },
          xAxis: axis({ type: "category", data: rows.map(r => r.y) }), yAxis: axis({ type: "value", name: unit, nameTextStyle: { color: "#82958b", fontSize: 10 } }),
          series: [
            { name: "Wildfire-driven", type: "bar", stack: "l", data: rows.map(r => (r.fire === null ? null : r.fire / scale)), itemStyle: { color: "#e2553f" } },
            { name: "Other drivers", type: "bar", stack: "l", data: rows.map(r => (r.total - (r.fire ?? 0)) / scale), itemStyle: { color: "#b8741f" } },
          ],
        }} />
      )}
      <p className="mt-2 text-xs text-mute">Loss estimates after 2015 are not strictly comparable with earlier years because of improvements in detection methods.</p>
      <SourceLine source={sources.status === "ready" ? sources.data.get("country_tree_loss") : undefined} />
    </div>
  );
}
