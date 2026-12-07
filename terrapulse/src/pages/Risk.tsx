import { lazy, Suspense, useMemo, useState } from "react";
import Chart, { axis } from "../components/Chart";
import CountrySearch from "../components/CountrySearch";
import { Callout, ErrorState, InfoTip, Loading, PageHeader, Section } from "../components/ui";
import { api, useAsync, useSources } from "../lib/data";
import { fmtNum, RAMPS } from "../lib/format";
import { computeRisk, explainRisk, RISK_INDICATORS, type RiskInputs, type RiskResult } from "../lib/shared/risk";
import type { CountryInfo } from "../lib/shared/types";

const MapView = lazy(() => import("../components/MapView"));
const IDS = ["temperature_anomaly", "precipitation", "forest_share", "tree_cover_loss", "burnt_area", "water_stress", "pm25", "land_area"] as const;

export default function Risk() {
  const st = useAsync(async () => {
    const [inds, projections, countries] = await Promise.all([Promise.all(IDS.map(i => api.indicator(i))), api.projections(), api.countries()]);
    const inputs = Object.fromEntries(IDS.map((k, i) => [k, inds[i]])) as RiskInputs;
    inputs.projections = projections;
    return { inputs, countries };
  });
  const sources = useSources();
  const [weights, setWeights] = useState<Record<string, number>>(() => Object.fromEntries(RISK_INDICATORS.map(d => [d.id, d.defaultWeight])));
  const [minInd, setMinInd] = useState(5);
  const [sel, setSel] = useState<string>("IND");

  const results = useMemo(() => (st.status === "ready" ? computeRisk(st.data.countries.map(c => c.iso3), st.data.inputs, weights, minInd) : []), [st, weights, minInd]);
  const cmap = useMemo(() => new Map(st.status === "ready" ? st.data.countries.map(c => [c.iso3, c]) : []), [st]);
  const ranked = useMemo(() => results.filter(r => r.score !== null).sort((a, b) => b.score! - a.score!), [results]);
  const choro = useMemo(() => ({ values: Object.fromEntries(ranked.map(r => [r.iso3, r.score!])), stops: RAMPS.pressure.map((c, i) => [(100 * i) / 6, c] as [number, string]), label: "Pressure index" }), [ranked]);
  const selected = results.find(r => r.iso3 === sel);

  return (
    <div>
      <PageHeader eyebrow="Module 09 · Environmental Risk Analysis" title={<>An <span className="italic text-lime">explainable</span> environmental pressure index</>}
        intro="A transparent ranking of countries by combined environmental pressures – warming, drying, forest loss, fire, water stress, air pollution and projected warming. Every score can be decomposed into its contributing indicators, and every weight can be changed." />
      <Section kicker="Important" title="What this index is – and is not">
        <div className="grid gap-3 md:grid-cols-2">
          <Callout tone="warn" title="A relative comparison, not a validated prediction">Scores rank countries against each other on recent indicator values. They have not been validated against observed losses or impacts and do not predict disasters, damage or harm. A low score does not mean a country is safe.</Callout>
          <Callout title="Missing indicators">Flood hazard is not included because no consistent, country-level flood indicator is available in TerraPulse's sources. Countries need at least {minInd} of {RISK_INDICATORS.length} indicators to receive a score; coverage is shown for each country.</Callout>
        </div>
      </Section>
      {st.status === "loading" && <Loading label="Computing index from 8 datasets" />}
      {st.status === "error" && <div className="mx-auto max-w-7xl px-4"><ErrorState message={st.error} onRetry={st.reload} /></div>}
      {st.status === "ready" && (
        <>
          <Section kicker="Configure" title="Indicators and weights">
            <div className="card card-pad">
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                {RISK_INDICATORS.map(d => (
                  <div key={d.id} className="rounded-xl border border-line bg-charcoal/50 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[13px] text-ink">{d.label}<InfoTip>{d.description} Direction: {d.direction === 1 ? "higher value = more pressure" : "lower value = more pressure"}. Sources: {d.sources.map(s => sources.status === "ready" ? sources.data.get(s)?.provider ?? s : s).join("; ")}.</InfoTip></p>
                      <span className="num text-xs text-lime">{weights[d.id].toFixed(2)}</span>
                    </div>
                    <input type="range" min={0} max={2} step={0.25} value={weights[d.id]} aria-label={`Weight for ${d.label}`} className="mt-2 w-full accent-[#b5df63]"
                      onChange={e => setWeights(w => ({ ...w, [d.id]: Number(e.target.value) }))} />
                    <p className="text-[10px] text-mute">{d.unit}</p>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-mute">
                <label className="flex items-center gap-2">Minimum indicators per country
                  <select className="field w-16 py-1" value={minInd} onChange={e => setMinInd(Number(e.target.value))}>{[3, 4, 5, 6, 7, 8].map(n => <option key={n}>{n}</option>)}</select>
                </label>
                <button className="btn" onClick={() => setWeights(Object.fromEntries(RISK_INDICATORS.map(d => [d.id, d.defaultWeight])))}>Reset weights</button>
                <span>{ranked.length} of {results.length} countries scored.</span>
              </div>
            </div>
          </Section>
          <Section kicker="Results" title="Relative environmental pressure by country">
            <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
              <div className="card overflow-hidden">
                <div className="h-[440px]"><Suspense fallback={<Loading />}><MapView className="h-full w-full" ariaLabel="Map of environmental pressure index" choropleth={choro} selectedIso={sel} onCountryClick={iso => setSel(iso)} /></Suspense></div>
                <div className="flex flex-wrap items-center gap-3 border-t border-line p-3 text-[11px] text-mute">
                  <span>Relative pressure</span><div className="h-2 w-40 rounded-full" style={{ background: `linear-gradient(90deg, ${RAMPS.pressure.join(",")})` }} /><span>0 → 100</span><span>· uncoloured = insufficient data</span>
                </div>
              </div>
              <div className="card flex max-h-[490px] flex-col">
                <div className="flex items-center justify-between gap-2 border-b border-line p-3">
                  <p className="text-sm text-ink">Ranking</p>
                  <CountrySearch className="w-48" countries={st.data.countries} onSelect={(c: CountryInfo) => setSel(c.iso3)} placeholder="Find country…" />
                </div>
                <ol className="flex-1 overflow-auto p-2">
                  {ranked.map(r => (
                    <li key={r.iso3}>
                      <button onClick={() => setSel(r.iso3)} className={`flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left text-xs ${r.iso3 === sel ? "bg-forest-2" : "hover:bg-forest"}`}>
                        <span className="num w-7 text-mute">{r.rank}</span>
                        <span className="flex-1 truncate text-ink-2">{cmap.get(r.iso3)?.name}</span>
                        <span className="h-1.5 w-20 overflow-hidden rounded-full bg-line"><span className="block h-full rounded-full bg-lime" style={{ width: `${r.score}%` }} /></span>
                        <span className="num w-8 text-right text-ink">{r.score!.toFixed(0)}</span>
                      </button>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </Section>
          {selected && <Section kicker="Explanation" title={cmap.get(sel)?.name ?? sel}><Breakdown r={selected} name={cmap.get(sel)?.name ?? sel} /></Section>}
          <Section kicker="Methodology" title="How the score is calculated"><Method /></Section>
        </>
      )}
    </div>
  );
}

function Breakdown({ r, name }: { r: RiskResult; name: string }) {
  const comps = r.components;
  return (
    <div className="card card-pad">
      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        <div>
          <p className="num text-6xl text-ink">{r.score === null ? "—" : r.score.toFixed(0)}<span className="text-lg text-mute">/100</span></p>
          <p className="mt-1 text-sm text-lime">{r.band}</p>
          <p className="mt-2 text-xs text-mute">Rank {r.rank ?? "—"} · {r.available}/{comps.length} indicators · weight coverage {Math.round(r.coverage * 100)} %</p>
          <p className="mt-4 text-sm leading-relaxed text-ink-2">{explainRisk(r, name)}</p>
        </div>
        <div>
          <Chart height={280} ariaLabel={`Indicator scores for ${name}`} option={{
            grid: { left: 190, right: 30, top: 10, bottom: 26 },
            tooltip: { trigger: "axis", formatter: (p: { dataIndex: number }[]) => { const c = comps[p[0].dataIndex]; return c.score === null ? `${c.label}: no data` : `${c.label}<br/>Percentile score ${c.score.toFixed(0)}<br/>Contribution ${c.contribution.toFixed(1)} points`; } },
            xAxis: axis({ type: "value", max: 100, name: "percentile score (100 = highest pressure)", nameLocation: "middle", nameGap: 22, nameTextStyle: { color: "#82958b", fontSize: 10 } }),
            yAxis: axis({ type: "category", data: comps.map(c => c.label), inverse: true }),
            series: [{ type: "bar", barWidth: "55%", data: comps.map(c => ({ value: c.score ?? 0, itemStyle: { color: c.score === null ? "#26393b" : c.score >= 75 ? "#d4553a" : c.score >= 50 ? "#e08a3a" : c.score >= 25 ? "#c2b24a" : "#6c8a3a" } })) }],
          }} />
          <div className="overflow-x-auto">
            <table className="mt-2 w-full min-w-[560px] text-xs">
              <thead><tr className="text-left text-mute"><th className="py-1 font-normal">Indicator</th><th className="py-1 text-right font-normal">Value</th><th className="py-1 pl-3 font-normal">Period</th><th className="py-1 text-right font-normal">Score</th><th className="py-1 text-right font-normal">Weight</th><th className="py-1 text-right font-normal">Points</th></tr></thead>
              <tbody>{comps.map(c => {
                const def = RISK_INDICATORS.find(d => d.id === c.id)!;
                return (
                  <tr key={c.id} className="border-t border-line/60">
                    <td className="py-1.5 text-ink-2">{c.label}</td>
                    <td className="num py-1.5 text-right text-ink">{c.raw === null ? <span className="text-mute">missing</span> : `${fmtNum(c.raw, 2)}`} <span className="text-[10px] text-mute">{c.raw === null ? "" : def.unit}</span></td>
                    <td className="py-1.5 pl-3 text-mute">{c.period ?? "—"}</td>
                    <td className="num py-1.5 text-right text-ink">{c.score === null ? "—" : c.score.toFixed(0)}</td>
                    <td className="num py-1.5 text-right text-mute">{c.weight.toFixed(2)}</td>
                    <td className="num py-1.5 text-right text-lime">{c.contribution.toFixed(1)}</td>
                  </tr>
                );
              })}</tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

function Method() {
  return (
    <div className="card card-pad grid gap-6 text-sm leading-relaxed text-ink-2 md:grid-cols-2">
      <ol className="list-decimal space-y-2 pl-5">
        <li><strong className="text-ink">Indicators.</strong> Eight indicators are computed per country from source data, each over a stated recent period (shown in the table above).</li>
        <li><strong className="text-ink">Normalisation.</strong> Each indicator is converted to a percentile rank (0–100) among countries with data, oriented so that 100 is the highest pressure. Percentiles avoid distortion by extreme values (water stress ranges from under 1 % to over 1,000 %).</li>
        <li><strong className="text-ink">Size-neutral measures.</strong> Hectare totals are divided by land area, so large countries are not penalised for size.</li>
        <li><strong className="text-ink">Aggregation.</strong> The score is the weighted mean of available percentile scores. Missing indicators are excluded and the remaining weights renormalised.</li>
        <li><strong className="text-ink">Explanation.</strong> Each indicator's contribution is its weight × score ÷ total available weight; contributions sum exactly to the score.</li>
      </ol>
      <ul className="list-disc space-y-2 pl-5">
        <li><strong className="text-ink">Relative, not absolute.</strong> Percentiles compare countries; if all countries improved, scores would not change.</li>
        <li><strong className="text-ink">Mixed data types.</strong> The index combines reanalysis, satellite estimates, country statistics and a scenario projection; their uncertainties differ and are not propagated.</li>
        <li><strong className="text-ink">National averages.</strong> Large countries contain very different regions; sub-national hotspots are invisible at this scale.</li>
        <li><strong className="text-ink">Weights are value judgements.</strong> Defaults are a documented starting point, not scientifically derived; change them above to test sensitivity.</li>
        <li><strong className="text-ink">No validation.</strong> The index has not been validated against observed impacts, so it must not be described as a risk prediction.</li>
      </ul>
    </div>
  );
}
