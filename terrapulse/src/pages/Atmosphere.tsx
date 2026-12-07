import { lazy, Suspense } from "react";
import IndicatorExplorer from "../components/IndicatorExplorer";
import LayerPreview from "../components/LayerPreview";
import { Callout, Loading, PageHeader, Section } from "../components/ui";

const SeriesPanel = lazy(() => import("../components/SeriesPanel"));

export default function Atmosphere() {
  return (
    <div>
      <PageHeader eyebrow="Module 03 · Atmospheric Intelligence" title={<>The changing <span className="italic text-cyan">composition</span> of our air</>}
        intro="Greenhouse-gas concentrations measured by NOAA's global monitoring network, satellite views of pollutants from NASA and ESA/Copernicus, and country-level exposure to fine particulate matter." />
      <Section kicker="Greenhouse gases · in-situ measurements" title="Carbon dioxide, methane and nitrous oxide">
        <div className="mb-4 grid gap-3 md:grid-cols-3">
          <Callout title="Concentration measurements">These are direct measurements of well-mixed background air at remote sites. They describe the global atmosphere, not local pollution near cities.</Callout>
          <Callout title="Satellite estimates">Satellite maps further down are retrievals of column or mid-troposphere amounts. They are estimates derived from radiance, with gaps under cloud.</Callout>
          <Callout title="Emissions vs concentrations">Country emissions (bottom of page) are inventories of what is released. Concentrations reflect the global accumulation of all emissions minus natural sinks.</Callout>
        </div>
        <Suspense fallback={<Loading />}>
          <div className="grid gap-4 lg:grid-cols-2">
            <SeriesPanel seriesId="co2_mlo" title="CO₂ at Mauna Loa (monthly)" overlay="deseasonalized" color="#5fd0d6" />
            <SeriesPanel seriesId="ch4_global" title="Global methane (monthly)" overlay="deseasonalized" color="#e6b450" />
            <SeriesPanel seriesId="n2o_global" title="Global nitrous oxide (monthly)" overlay="deseasonalized" color="#b2a2e8" />
            <SeriesPanel seriesId="co2_mlo_growth" title="Annual CO₂ increase at Mauna Loa" chartType="bar" color="#5fd0d6" showTrend />
          </div>
        </Suspense>
      </Section>
      <Section kicker="Satellite observations" title="Pollutants and aerosols from space">
        <div className="grid gap-4 lg:grid-cols-2">
          <LayerPreview layerId="no2" caption="Tropospheric nitrogen dioxide column from Copernicus Sentinel-5P TROPOMI – a marker of combustion from traffic, power generation and industry." view={{ center: [60, 25], zoom: 1.2 }} />
          <LayerPreview layerId="aod" caption="Aerosol optical depth: how strongly smoke, dust, sea salt and haze dim sunlight through the whole atmospheric column." />
          <LayerPreview layerId="methane_airs" caption="Monthly methane mixing ratio near 400 hPa from NASA AIRS – sensitive to the middle troposphere, not to surface sources." />
          <LayerPreview layerId="air_temp_merra2" caption="Monthly mean near-surface air temperature from NASA's MERRA-2 reanalysis." />
        </div>
      </Section>
      <Section kicker="Country comparison" title="Air pollution exposure and emissions by country">
        <IndicatorExplorer initialCountries={["IND", "CHN", "USA"]} choices={[
          { id: "pm25", label: "PM2.5 exposure", ramp: "air", note: "Population-weighted annual mean PM2.5 (µg/m³), satellite-derived by WashU ACAG. WHO 2021 guideline: 5 µg/m³ annual mean." },
          { id: "co2_per_capita", label: "CO₂ per person", ramp: "heat" },
          { id: "co2_total", label: "CO₂ total", ramp: "heat" },
          { id: "methane_emissions", label: "Methane emissions", ramp: "heat" },
        ]} />
      </Section>
    </div>
  );
}
