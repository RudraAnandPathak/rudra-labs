import { useEffect, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { Callout, Loading, PageHeader } from "../components/ui";
import { api, useAsync } from "../lib/data";
import { CATEGORY_META } from "../lib/format";
import { ACCESS_INDICATORS } from "../lib/shared/access";
import { KNOWLEDGE } from "../lib/shared/knowledge";

function Block({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="panel panel-pad scroll-mt-20">
      <h2 className="mb-3 text-lg font-semibold tracking-tight">{title}</h2>
      <div className="space-y-3 text-sm leading-relaxed text-steel">{children}</div>
    </section>
  );
}

export default function Methodology() {
  const index = useAsync(() => api.indicatorIndex());
  const loc = useLocation();
  useEffect(() => { if (loc.hash) document.getElementById(loc.hash.slice(1))?.scrollIntoView(); }, [loc.hash, index.status]);
  const toc = [["pipeline", "Data pipeline & validation"], ["maps", "Maps and 'latest value'"], ["access", "Accessibility Index"], ["correlation", "Correlation Lab"], ["history", "Historical statistics"], ["reports", "Reports & assistant"], ["indicators", "Indicator definitions"], ["explainers", "Explainer notes"], ["licensing", "Licensing & attribution"], ["security", "Security & privacy"], ["limits", "Known limitations"]];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader kicker="Module 14 · Methodology" title="Methodology">How AegisGrid collects, checks, transforms and presents data, and where its limits are.</PageHeader>
      <nav aria-label="On this page" className="flex flex-wrap gap-1.5">{toc.map(([id, l]) => <a key={id} href={`#${id}`} className="chip">{l}</a>)}</nav>

      <Block id="pipeline" title="Data pipeline & validation">
        <p>A Python pipeline (<code className="num">pipeline/aegis_pipeline</code>) downloads each source over HTTPS with retries and a cache, normalises it to compact JSON, validates it and writes a catalogue. The site serves these validated snapshots as static files from Cloudflare's edge. Nothing is estimated, interpolated or gap-filled.</p>
        <p>Checks run on every dataset include: minimum record and country coverage; plausible value ranges (for example 0–100 for shares); duplicate country–year values; coordinate validity, null-island points and duplicate IDs for point layers; recency of the latest observation; and consistency checks such as closing dates after approval dates for projects. Results are shown per dataset in the <Link className="link" to="/data">Data Observatory</Link>; warnings do not block publication but are disclosed.</p>
        <p>World Bank aggregates (World, regions) are used exactly as published, never recomputed from country values, because the Bank's aggregation methods handle missing countries.</p>
      </Block>

      <Block id="maps" title="Maps and 'latest value'">
        <p>Country maps and rankings show each country's latest value at or before the selected year, provided it is no more than 5 years older. Countries without a value in that window stay unshaded and are listed as missing; they are never shown as zero. Rankings mark values from earlier years.</p>
        <p>Colour scales use the 2nd–98th percentiles of the values shown, so a few extreme values do not wash out the map. Boundaries are Natural Earth 1:10m and do not imply any position on disputed territory. Point and line layers are generalised and incomplete (see each layer's note).</p>
      </Block>

      <Block id="access" title="Infrastructure Accessibility Index (experimental)">
        <p>For each country <i>c</i> and indicator <i>i</i>, take the latest value within the chosen window (default: reference year 2024, at most 6 years old). Shares are used as 0–100; the Logistics Performance Index (1–5) is rescaled as (v − 1) / 4 × 100.</p>
        <p className="num rounded-md bg-graphite p-3 text-xs text-snow">Score_c = Σ wᵢ·sᵢ / Σ wᵢ  (sums over indicators available for c)<br />Coverage_c = Σ_available wᵢ / Σ_all wᵢ<br />Contribution_ci = wᵢ·sᵢ / Σ_available wᵢ</p>
        <p>Missing indicators are excluded, not treated as zero; a country needs at least 4 of 6 to be scored. Confidence is <b>high</b> with coverage ≥ 80% and all inputs within 3 years of the reference year, <b>medium</b> with coverage ≥ 60%, otherwise <b>low</b>. Default weights: {ACCESS_INDICATORS.map(d => `${d.label} ${d.defaultWeight}`).join(", ")}.</p>
        <Callout tone="experimental" title="Why 'experimental'">The index is not an official statistic. Weights are a value judgement, excluding missing indicators changes what is being compared between countries, and inputs combine surveys and models. It is a tool for exploring sensitivity, not for ranking countries authoritatively.</Callout>
      </Block>

      <Block id="correlation" title="Correlation Lab">
        <p>Each country contributes one pair: its latest X and Y values at or before the chosen year within the age limit, dropped if the two years are more than 3 years apart or if a log scale meets a value ≤ 0. Pearson's r uses the (optionally log-transformed) values; Spearman's ρ is Pearson's r on average ranks. Two-sided p-values come from the t distribution with n − 2 degrees of freedom.</p>
        <p>The fit is ordinary least squares. Outliers are flagged when the absolute internally studentised residual exceeds 2.5 or Cook's distance exceeds 4/n. Calculations are verified against SciPy in the test suite. Correlation does not imply causation, and country-level patterns do not describe individuals (ecological fallacy).</p>
      </Block>

      <Block id="history" title="Historical statistics">
        <p>Trends are least-squares slopes with standard errors adjusted for lag-1 autocorrelation of residuals (effective sample size n(1 − r₁)/(1 + r₁)). Percentage change and compound annual growth use the first and latest reported values in the range. Moving averages are centred and only shown where the full window has data. Pettitt's test locates a single most likely change point; Welch's t-test compares the means of the first and second halves of the range. Both assume independent observations, so their p-values are indicative.</p>
        <p>Event annotations are limited to a short list of dated events with an authoritative source link (WHO, UN, IAEA). They are context only and imply no effect.</p>
      </Block>

      <Block id="reports" title="Reports & research assistant">
        <p>Reports use the first and last reported values in the chosen period; "observations" are computed from those values (highest, lowest, largest change, missing data) and contain no outside interpretation. Reports are generated in the browser.</p>
        <p>The assistant ranks AegisGrid records with BM25 keyword retrieval, adds country fact sheets for countries named in the question, and sends only those records to a Cloudflare Workers AI model with instructions to cite them and separate data from interpretation. Answers citing non-existent evidence are rejected. If the AI binding is missing or fails, the retrieved records are returned directly; if the API is unreachable, the same retrieval runs in the browser.</p>
      </Block>

      <Block id="indicators" title="Indicator definitions">
        {index.status === "loading" ? <Loading /> : index.status === "ready" ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-xs">
              <thead><tr><th className="th">Indicator</th><th className="th">Category</th><th className="th">Unit</th><th className="th">Years</th><th className="th">Definition</th><th className="th">Source</th></tr></thead>
              <tbody>{index.data.map(i => <tr key={i.id}><td className="td text-snow">{i.title}</td><td className="td" style={{ color: CATEGORY_META[i.category]?.color }}>{CATEGORY_META[i.category]?.label}</td><td className="td text-fog">{i.unit}</td><td className="td num text-fog">{i.years ? `${i.years[0]}–${i.years[1]}` : "—"}</td><td className="td text-steel">{i.description}</td><td className="td text-fog">{i.provider}</td></tr>)}</tbody>
            </table>
          </div>
        ) : <p>Indicator list unavailable.</p>}
      </Block>

      <Block id="explainers" title="Explainer notes">
        <p>The assistant and tooltips draw on these curated notes, each tied to a reference:</p>
        <ul className="grid gap-2 md:grid-cols-2">{KNOWLEDGE.map(k => <li key={k.id} className="rounded-md border border-rule p-3 text-xs"><b className="text-snow">{k.title}.</b> {k.text} <a className="link" href={k.refUrl} target="_blank" rel="noopener noreferrer">{k.ref}</a></li>)}</ul>
      </Block>

      <Block id="licensing" title="Licensing & attribution">
        <p>World Bank data and project records: CC BY 4.0. Our World in Data energy data (Ember, Energy Institute): CC BY 4.0. WRI Global Power Plant Database: CC BY 4.0. OurAirports: public domain. Natural Earth: public domain. Wikidata: CC0. NASA GIBS imagery: NASA data are not copyrighted; NASA asks for acknowledgement. Each chart and map names its source. Datasets whose terms forbid redistribution (PeeringDB, TeleGeography routes) or that require payment (IEA) are not used.</p>
      </Block>

      <Block id="security" title="Security & privacy">
        <p>No accounts, logins, cookies for tracking, or analytics. Server functions validate every input, apply per-client rate limits and return generic errors. AI access uses a Cloudflare binding, so no API key exists in the code or browser. Pages are served with a Content Security Policy and other security headers, and no user-supplied or upstream text is rendered as HTML.</p>
        <p>AegisGrid shows only public, aggregate or generalised information. It does not show infrastructure vulnerabilities, real-time operational status, cable landing stations or capacities, and the assistant is instructed to decline such requests.</p>
      </Block>

      <Block id="limits" title="Known limitations">
        <ul className="list-disc space-y-1 pl-5">
          <li>Most data are annual and lag 1–3 years; some indicators (rail length, electricity consumption per capita) stopped being reported.</li>
          <li>Point datasets are incomplete: GPPD stopped updating in 2021; Wikidata lists a fraction of dams and cables; Natural Earth networks are generalised.</li>
          <li>Access indicators do not measure reliability, affordability or quality of service.</li>
          <li>The project tracker covers World Bank financing only, located by country, and the public API returned no approvals after December 2024.</li>
          <li>Data-centre locations and cable routes are not shown because no openly licensed, complete source exists.</li>
        </ul>
      </Block>
    </div>
  );
}
