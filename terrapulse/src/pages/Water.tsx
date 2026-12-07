import { useMemo, useState } from "react";
import Chart, { axis } from "../components/Chart";
import CountrySearch from "../components/CountrySearch";
import IndicatorExplorer from "../components/IndicatorExplorer";
import LayerPreview from "../components/LayerPreview";
import { Callout, ErrorState, Loading, PageHeader, Section, SourceLine } from "../components/ui";
import { api, useAsync, useSources } from "../lib/data";
import { fmtSigned } from "../lib/format";
import { mean } from "../lib/shared/timeseries";

export default function Water() {
  return (
    <div>
      <PageHeader eyebrow="Module 08 · Water Intelligence" title={<>Freshwater: <span className="italic text-cyan">supply, stress</span> and extremes</>}
        intro="Long-term surface-water change mapped from Landsat, near-real-time flood and precipitation observations, soil moisture as a drought indicator, and national water-resource statistics from FAO AQUASTAT." />
      <Section kicker="Surface water from space" title="Lakes, rivers and floods">
        <div className="grid gap-4 lg:grid-cols-2">
          <LayerPreview layerId="surface_water" view={{ center: [78, 22], zoom: 3.2 }} caption="How often each 30 m pixel was covered by water between 1984 and 2021 (JRC Global Surface Water, Landsat). Seasonal rivers, reservoirs and wetlands appear in lighter tones." />
          <LayerPreview layerId="flood" caption="Water detected outside the normal water mask over three days (NASA LANCE VIIRS flood product). Cloud shadow and terrain can cause false detections." />
          <LayerPreview layerId="soil_moisture" daysBack={0} caption="Root-zone soil moisture from SMAP Level 4: satellite microwave data assimilated into a land-surface model – an agricultural drought indicator." />
          <LayerPreview layerId="precip" caption="Daily precipitation rate estimated by the multi-satellite GPM IMERG algorithm." />
        </div>
      </Section>
      <Section kicker="Drought indicator" title="Precipitation compared with the 1991–2020 normal"><PrecipAnomaly /></Section>
      <Section kicker="Water resources" title="Water stress and renewable freshwater by country">
        <IndicatorExplorer initialCountries={["IND", "EGY", "BRA"]} choices={[
          { id: "water_stress", label: "Water stress (%)", ramp: "water", note: "SDG 6.4.2: freshwater withdrawal as % of available renewable freshwater after environmental flows. Above 25 % indicates stress; above 100 % withdrawals exceed renewable supply." },
          { id: "freshwater_per_capita", label: "Freshwater per person (m³)", ramp: "water", higherIsWorse: false },
          { id: "precipitation", label: "Annual precipitation (mm)", ramp: "water" },
        ]} />
      </Section>
    </div>
  );
}

function PrecipAnomaly() {
  const st = useAsync(() => api.indicator("precipitation"));
  const countries = useAsync(() => api.countries());
  const sources = useSources();
  const [iso, setIso] = useState("IND");
  const rows = useMemo(() => {
    if (st.status !== "ready") return null;
    const s = st.data.data[iso];
    if (!s) return [];
    const base = s.filter(([y]) => y >= 1991 && y <= 2020).map(p => p[1]);
    if (base.length < 25) return [];
    const m = mean(base);
    return s.map(([y, v]) => ({ y, pct: ((v - m) / m) * 100 }));
  }, [st, iso]);
  if (st.status === "error") return <ErrorState message={st.error} />;
  if (!rows || countries.status !== "ready") return <Loading />;
  const name = countries.data.find(c => c.iso3 === iso)?.name ?? iso;
  return (
    <div className="card card-pad">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink">{name}: annual precipitation, % difference from the 1991–2020 mean (ERA5 reanalysis)</p>
        <CountrySearch className="w-60" countries={countries.data} onSelect={c => setIso(c.iso3)} placeholder="Choose a country…" />
      </div>
      {rows.length === 0 ? <p className="text-sm text-mute">Insufficient precipitation data for {name}.</p> : (
        <Chart height={280} ariaLabel={`Precipitation anomaly for ${name}`} option={{
          tooltip: { trigger: "axis", valueFormatter: (v: number) => `${fmtSigned(v, 1)} %` }, grid: { left: 46, right: 10, top: 16, bottom: 30 },
          xAxis: axis({ type: "category", data: rows.map(r => r.y) }), yAxis: axis({ type: "value", name: "%" }),
          series: [{ type: "bar", data: rows.map(r => ({ value: r.pct, itemStyle: { color: r.pct < 0 ? "#e6b450" : "#3f9ea4" } })) }],
        }} />
      )}
      <div className="mt-3"><Callout title="Interpreting dry years">A single dry year is a meteorological drought signal, not a trend. Country-wide totals can hide regional droughts, and reanalysis precipitation is less certain than temperature. Use the Earth Explorer to examine soil moisture or query NASA POWER for a specific location.</Callout></div>
      <SourceLine source={sources.status === "ready" ? sources.data.get("country_precipitation") : undefined} />
    </div>
  );
}
