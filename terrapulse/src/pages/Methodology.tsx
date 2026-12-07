import { Link } from "react-router-dom";
import { KindBadge, PageHeader, Section } from "../components/ui";
import { KIND_META } from "../lib/format";
import type { DataKind } from "../lib/shared/types";

const STEPS = [
  ["Ingestion", "The Python pipeline retrieves each source over HTTPS with a 60-second timeout, up to three attempts with exponential back-off, and honours HTTP 429 Retry-After headers. Responses are cached on disk for 12 hours. If a retrieval fails, the last cached copy is used and the source is marked as a historical snapshot; if no copy exists the source is marked unavailable. Every failure is logged in the catalog."],
  ["Normalisation", "Missing-value sentinels (***, −99.99, −9999) are removed; timestamps are standardised to years, YYYY-MM, YYYY-MM-DD or YYYY-Qn; country identifiers are normalised to ISO 3166-1 alpha-3 codes, with regional aggregates excluded; duplicate timestamps are resolved (last value kept); coordinates are checked to lie within valid ranges."],
  ["Validation", "Every dataset is checked for schema, physically plausible value ranges, duplicates, chronological order, minimum record counts, observation recency, future dates, country coverage and temporal gaps. Independent sources are cross-checked (NASA GISTEMP vs Copernicus ERA5; Mauna Loa vs global CO₂). Results are published in the Data Observatory."],
  ["Geospatial processing", "Natural Earth 1:110m boundaries are repaired, simplified (0.05°) and indexed with representative points and bounding boxes. Country values are joined to geometry by ISO code. Regional aggregates use one common reference year and the aggregation method that fits the indicator (sum for totals, population-weighted for exposure, unweighted mean for shares) and report coverage."],
  ["Time-series engine", "Trends use ordinary least squares with the effective sample size adjusted for lag-1 autocorrelation (Santer et al. 2000). Also available: centred moving averages, anomalies against any baseline, year-over-year change, Welch's t-test for period comparison, and the Pettitt test for a single change point. The same algorithms are implemented in Python and TypeScript and tested against SciPy."],
  ["Satellite imagery", "Map layers are streamed from NASA GIBS (WMTS and WMS), the JRC Global Surface Water service and the University of Maryland Global Forest Change tiles. Layer identifiers, date ranges and legends are read from the live GIBS capabilities document at build time, and one real tile per layer is downloaded to confirm that the integration works."],
  ["Caching & delivery", "Snapshots are static JSON served from Cloudflare's edge with cache headers. Live endpoints (daily CO₂, point climate, air quality, FIRMS) are Pages Functions that validate input, time out after 15 seconds and cache upstream responses at the edge for 30 minutes to 6 hours. One failing source never blocks the rest of the page."],
];

export default function Methodology() {
  return (
    <div>
      <PageHeader eyebrow="Module 13 · Methodology" title={<>How TerraPulse <span className="italic text-lime">handles evidence</span></>}
        intro="TerraPulse is built on a simple rule: never show a number without knowing where it came from, how it was produced and what it cannot tell you." />
      <Section kicker="Data types" title="Every value is labelled by how it was produced">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {(Object.keys(KIND_META) as DataKind[]).map(k => <div key={k} className="card card-pad"><KindBadge kind={k} /><p className="mt-2 text-sm text-ink-2">{KIND_META[k].hint}</p></div>)}
        </div>
      </Section>
      <Section kicker="Processing pipeline" title="From source to screen">
        <ol className="relative space-y-4 border-l border-line pl-6">
          {STEPS.map(([t, d], i) => (
            <li key={t} className="relative">
              <span className="absolute -left-[33px] top-1 flex h-4 w-4 items-center justify-center rounded-full border border-lime/60 bg-void font-mono text-[9px] text-lime">{i + 1}</span>
              <h3 className="text-base text-ink">{t}</h3><p className="mt-1 max-w-4xl text-sm leading-relaxed text-ink-2">{d}</p>
            </li>
          ))}
        </ol>
      </Section>
      <Section kicker="Analytical principles" title="What TerraPulse will and will not claim">
        <div className="grid gap-4 text-sm leading-relaxed text-ink-2 md:grid-cols-2">
          <div className="card card-pad"><h3 className="mb-2 text-ink">Correlation, association and causation</h3><p>Two indicators that change together are <em>correlated</em>; a statistical relationship between categories is an <em>association</em>. Neither shows that one causes the other. Causal statements in TerraPulse (for example, that greenhouse gases drive global warming) rest on physical understanding and the assessed scientific literature, cited where they appear – never on charts placed side by side.</p></div>
          <div className="card card-pad"><h3 className="mb-2 text-ink">Projections are not predictions</h3><p>CMIP6 projections show possible futures conditional on an emissions scenario. TerraPulse shows them with their scenario name, baseline and ensemble statistic, and never as expected outcomes. The Environmental Risk index is a relative, unvalidated comparison and is described as such.</p></div>
          <div className="card card-pad"><h3 className="mb-2 text-ink">Coverage is explicit</h3><p>Many datasets do not cover every country or every year. Missing data are shown as missing (uncoloured on maps, “no data” in tables) and are never filled in by TerraPulse. Regional values report how many countries contributed.</p></div>
          <div className="card card-pad"><h3 className="mb-2 text-ink">The AI assistant is constrained</h3><p>The assistant answers from retrieved TerraPulse evidence, labels data, explanation and interpretation separately and cites sources. Answers are written by Google Gemini, with Cloudflare Workers AI as a fallback; when neither returns a valid answer, the retrieved evidence is shown without AI. Answers that cite evidence that was not retrieved are rejected. API keys are held only as Cloudflare secrets.</p></div>
          <div className="card card-pad"><h3 className="mb-2 text-ink">What the assistant sends to Google</h3><p>To write an answer, the assistant sends your question and the retrieved TerraPulse evidence (public scientific data) to the Google Gemini API. On Gemini's free tier, Google may use prompts and responses to improve its products. Nothing else is sent: TerraPulse has no accounts and stores no questions. Do not put personal information in questions.</p></div>
        </div>
      </Section>
      <Section kicker="Where to go next" title="Inspect the evidence">
        <div className="flex flex-wrap gap-3"><Link className="btn-primary" to="/data">Open the Data Observatory</Link><Link className="btn" to="/risk">Risk index methodology</Link><Link className="btn" to="/history">Run your own analysis</Link></div>
      </Section>
    </div>
  );
}
