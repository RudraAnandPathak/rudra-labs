import { lazy, Suspense } from "react";
import LayerPreview from "../components/LayerPreview";
import { Callout, Loading, PageHeader, Section } from "../components/ui";

const SeriesPanel = lazy(() => import("../components/SeriesPanel"));

export default function Oceans() {
  return (
    <div>
      <PageHeader eyebrow="Module 05 · Ocean Intelligence" title={<>Warming seas, rising water, <span className="italic text-cyan">changing chemistry</span></>}
        intro="Ocean surface temperature from ships, buoys and satellites; global sea level from tide gauges and altimetry; Arctic sea ice from passive-microwave satellites; and seawater pH from one of the longest ocean time series in the world." />
      <Section kicker="What satellites can and cannot see" title="Measurement approaches">
        <div className="grid gap-3 md:grid-cols-3">
          <Callout title="Measured from space">Sea surface skin temperature, sea-surface height (altimetry), sea-ice concentration and ocean colour (chlorophyll) are retrieved from satellite radiance.</Callout>
          <Callout tone="warn" title="Not measured from space">Seawater pH, subsurface temperature and dissolved oxygen require ships, moorings or floats. Satellite-era “pH maps” are model estimates.</Callout>
          <Callout title="Global means hide regions">Sea level and temperature change unevenly. A global average is a useful indicator but not a local forecast.</Callout>
        </div>
      </Section>
      <Section kicker="Long-term records" title="Ocean indicators">
        <Suspense fallback={<Loading />}>
          <div className="grid gap-4 lg:grid-cols-2">
            <SeriesPanel seriesId="noaa_ocean" title="Global ocean surface temperature anomaly (annual, vs 1901–2000)" chartType="bar" zeroLine smoothing={10} />
            <SeriesPanel seriesId="sea_level" title="Global mean sea level (quarterly)" smoothing={8} color="#5fd0d6" />
            <SeriesPanel seriesId="sea_ice_arctic" title="Arctic sea-ice extent in September" color="#e7efe9" />
            <SeriesPanel seriesId="ocean_ph" title="Surface seawater pH, Station ALOHA (Hawaii)" overlay="rolling" color="#b2a2e8" />
          </div>
        </Suspense>
        <p className="mt-3 text-xs text-mute">The sea-level compilation (Church & White 2011 with UHSLC) available through the source ends in 2020. A lower pH means more acidic water: a fall of 0.1 pH units is roughly a 26 % increase in hydrogen-ion concentration.</p>
      </Section>
      <Section kicker="Satellite views" title="Today's ocean from space">
        <div className="grid gap-4 lg:grid-cols-2">
          <LayerPreview layerId="sst_anomaly" daysBack={2} caption="Daily sea surface temperature anomaly from the GHRSST MUR analysis. Reds are warmer than the product's climatology, blues cooler – marine heatwaves show as persistent red patches." />
          <LayerPreview layerId="sst" daysBack={2} caption="Daily foundation sea surface temperature (GHRSST MUR L4), a blend of several satellite sensors and in-situ data." />
          <LayerPreview layerId="chlorophyll" daysBack={2} caption="Chlorophyll-a concentration from VIIRS NOAA-20 ocean colour – an indicator of phytoplankton. Grey/transparent areas are cloud or no retrieval." />
        </div>
      </Section>
    </div>
  );
}
