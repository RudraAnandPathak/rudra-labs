import { lazy, Suspense, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Chart, { axis } from "../components/Chart";
import CountryPicker from "../components/CountryPicker";
import { Callout, DeliveryBadge, ErrorState, Legend, Loading, PageHeader, Section, SourceLine } from "../components/ui";
import { api, download, useAsync } from "../lib/data";
import { RAMPS, fmt } from "../lib/format";
import { ACCESS_INDICATORS, computeAccess, type AccessResult } from "../lib/shared/access";
import { toCsv } from "../lib/shared/stats";
import type { Indicator } from "../lib/shared/types";

const MapView = lazy(() => import("../components/MapView"));
const CONF_COLOR: Record<AccessResult["confidence"], string> = { high: "#3ccf91", medium: "#f2b84b", low: "#ff6b5e", insufficient: "#5d6779" };
const COMP_COLORS = ["#ffb020", "#a48bff", "#2fc4d6", "#3ccf91", "#e58f6a", "#3d8bff"];
const DEFAULT_W = Object.fromEntries(ACCESS_INDICATORS.map(d => [d.id, d.defaultWeight]));

export default function Access() {
  const [params] = useSearchParams();
  const inds = useAsync(() => Promise.all([api.indicators(ACCESS_INDICATORS.map(d => d.id)), api.countries()]));
  const [weights, setWeights] = useState<Record<string, number>>(DEFAULT_W);
  const [refYear, setRefYear] = useState(2024);
  const [maxAge, setMaxAge] = useState(6);
  const [minInd, setMinInd] = useState(4);
  const [focus, setFocus] = useState<string[]>(params.get("c") && /^[A-Z]{3}$/.test(params.get("c")!) ? [params.get("c")!] : ["KEN"]);
  const [showAll, setShowAll] = useState(false);

  const byId = useMemo(() => (inds.status === "ready" ? Object.fromEntries(inds.data[0].map(i => [i.id, i])) as Record<string, Indicator> : {}), [inds]);
  const cs = inds.status === "ready" ? inds.data[1].countries : [];
  const name = (iso: string) => cs.find(c => c.iso3 === iso)?.name ?? iso;

  const results = useMemo(() => (cs.length ? computeAccess(cs.map(c => c.iso3), byId, { weights, refYear, maxAge, minIndicators: minInd }) : []), [cs, byId, weights, refYear, maxAge, minInd]);
  const baseline = useMemo(() => (cs.length ? computeAccess(cs.map(c => c.iso3), byId, { refYear, maxAge, minIndicators: minInd, weights: Object.fromEntries(ACCESS_INDICATORS.map(d => [d.id, 1])) }) : []), [cs, byId, refYear, maxAge, minInd]);
  const baseRank = useMemo(() => new Map(baseline.map(r => [r.iso3, r.rank])), [baseline]);
  const ranked = useMemo(() => results.filter(r => r.score !== null).sort((a, b) => a.rank! - b.rank!), [results]);
  const insufficient = results.filter(r => r.score === null);

  const choro = useMemo(() => {
    const values = Object.fromEntries(ranked.map(r => [r.iso3, r.score!]));
    return ranked.length ? { values, stops: [[0, RAMPS.volt[0]], [25, RAMPS.volt[1]], [50, RAMPS.volt[3]], [75, RAMPS.volt[4]], [90, RAMPS.volt[5]], [100, RAMPS.volt[6]]] as [number, string][] } : null;
  }, [ranked]);

  const focusRows = results.filter(r => focus.includes(r.iso3));
  const breakdown = useMemo(() => {
    if (!focusRows.length) return null;
    return {
      legend: { type: "scroll", top: 0, left: 0, right: 0 }, grid: { top: 40, left: 120, right: 30 },
      tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, valueFormatter: (v: number) => fmt(v) + " pts" },
      xAxis: axis({ type: "value", max: 100, name: "Index points" }),
      yAxis: axis({ type: "category", data: focusRows.map(r => name(r.iso3)), axisLabel: { ...axis().axisLabel, fontFamily: "Geist Variable" } }),
      series: ACCESS_INDICATORS.map((d, i) => ({ name: d.label, type: "bar", stack: "s", color: COMP_COLORS[i], barWidth: 18, data: focusRows.map(r => r.components.find(c => c.id === d.id)!.contribution) })),
    };
  }, [focusRows]); // eslint-disable-line react-hooks/exhaustive-deps

  const exportCsv = () => download(`aegisgrid_access_index_${refYear}.csv`, toCsv([
    ["rank", "iso3", "country", "score", "coverage", "confidence", "indicators_available", "oldest_input_year", "rank_equal_weights", ...ACCESS_INDICATORS.flatMap(d => [`${d.id}_raw`, `${d.id}_year`, `${d.id}_score`, `${d.id}_weight`]), "reference_year", "max_age", "min_indicators", "note"],
    ...[...ranked, ...insufficient].map(r => [r.rank ?? "", r.iso3, name(r.iso3), r.score === null ? "" : r.score.toFixed(2), r.coverage.toFixed(3), r.confidence, r.available, r.oldestYear, baseRank.get(r.iso3) ?? "",
      ...r.components.flatMap(c => [c.raw, c.year, c.score === null ? "" : c.score.toFixed(2), c.weight]), refYear, maxAge, minInd, "Experimental AegisGrid composite. Not an official statistic."]),
  ]));

  if (inds.status === "loading") return <Loading />;
  if (inds.status === "error") return <ErrorState message={inds.error} onRetry={inds.reload} />;
  const changed = ACCESS_INDICATORS.some(d => weights[d.id] !== d.defaultWeight);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader kicker="Module 08 · Accessibility analysis" title="Infrastructure Accessibility Index" actions={<DeliveryBadge delivery="experimental" />}>
        A transparent composite of six access indicators. Adjust the weights and data rules and see how scores and ranks change. Missing indicators are excluded from a country's score, never counted as zero.
      </PageHeader>
      <Callout tone="experimental" title="Experimental – not an official ranking">
        This index is an AegisGrid calculation for exploration. Weights are a value judgement, input years differ between countries, and several inputs are modelled estimates. Use the coverage and confidence columns, and read the <Link className="link" to="/methodology#access">methodology</Link>.
      </Callout>

      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <aside className="panel panel-pad flex flex-col gap-5 self-start" aria-label="Index settings">
          <fieldset>
            <legend className="label mb-2">Weights</legend>
            {ACCESS_INDICATORS.map(d => (
              <div key={d.id} className="mb-3">
                <label htmlFor={`w-${d.id}`} className="flex justify-between text-sm"><span className="text-steel">{d.label}</span><span className="num text-amber">{weights[d.id].toFixed(1)}</span></label>
                <input id={`w-${d.id}`} type="range" min={0} max={2} step={0.1} value={weights[d.id]} onChange={e => setWeights(w => ({ ...w, [d.id]: Number(e.target.value) }))} className="w-full accent-[#3d8bff]" />
                <p className="text-[10.5px] leading-snug text-fog">{d.note}</p>
              </div>
            ))}
            <button className="chip" disabled={!changed} onClick={() => setWeights(DEFAULT_W)}>Reset weights</button>
          </fieldset>
          <fieldset className="flex flex-col gap-3">
            <legend className="label mb-1">Data rules</legend>
            <label className="text-sm text-steel">Reference year <span className="num float-right text-amber">{refYear}</span><input type="range" min={2012} max={2024} value={refYear} onChange={e => setRefYear(Number(e.target.value))} className="w-full accent-[#3d8bff]" /></label>
            <label className="text-sm text-steel">Maximum data age <span className="num float-right text-amber">{maxAge} yrs</span><input type="range" min={1} max={10} value={maxAge} onChange={e => setMaxAge(Number(e.target.value))} className="w-full accent-[#3d8bff]" /></label>
            <label className="text-sm text-steel">Minimum indicators <span className="num float-right text-amber">{minInd} of 6</span><input type="range" min={2} max={6} value={minInd} onChange={e => setMinInd(Number(e.target.value))} className="w-full accent-[#3d8bff]" /></label>
          </fieldset>
          <div className="text-xs text-fog"><span className="num text-steel">{ranked.length}</span> countries scored · <span className="num text-steel">{insufficient.length}</span> lack enough data.</div>
        </aside>

        <div className="flex min-w-0 flex-col gap-6">
          <section className="panel relative h-[420px] overflow-hidden" aria-label="Index map">
            <Suspense fallback={<Loading label="Loading map" />}>
              <MapView className="absolute inset-0" ariaLabel="Map of accessibility index scores" choropleth={choro} selectedIso={focus[0] ?? null} onCountryClick={iso => setFocus(f => (f.includes(iso) ? f : [...f.slice(-4), iso]))} />
            </Suspense>
            {choro && <div className="pointer-events-none absolute bottom-3 left-3"><Legend stops={choro.stops} unit="Index score (0–100)" /></div>}
          </section>

          <Section title="Score breakdown" kicker="Weighted contributions">
            <div className="mb-3 max-w-xl"><CountryPicker countries={cs} value={focus} onChange={setFocus} max={5} label="Countries" /></div>
            {breakdown && <Chart option={breakdown} height={80 + 44 * focusRows.length} ariaLabel="Contribution of each indicator to the index score" />}
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[640px] text-xs">
                <thead><tr><th className="th">Country</th>{ACCESS_INDICATORS.map(d => <th key={d.id} className="th text-right">{d.label}</th>)}<th className="th text-right">Score</th></tr></thead>
                <tbody>{focusRows.map(r => (
                  <tr key={r.iso3}><td className="td text-steel">{name(r.iso3)}</td>
                    {r.components.map(c => <td key={c.id} className="td num text-right">{c.score === null ? <span className="text-fog">missing</span> : <>{fmt(c.raw)} <span className="text-fog">({c.year})</span></>}</td>)}
                    <td className="td num text-right text-amber">{r.score === null ? "insufficient" : fmt(r.score)}</td></tr>
                ))}</tbody>
              </table>
            </div>
            <p className="mt-2 text-[11px] text-fog">Raw values in their own units (LPI 1–5, others %). Contributions sum to the score.</p>
          </Section>

          <Section title="Ranking" kicker={`Reference year ${refYear}`} aside={<button className="chip" onClick={exportCsv}>CSV</button>}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-sm">
                <thead><tr><th className="th">Rank</th><th className="th">Country</th><th className="th text-right">Score</th><th className="th text-right">Coverage</th><th className="th">Confidence</th><th className="th text-right">Oldest input</th><th className="th text-right">{changed ? "Δ vs equal weights" : "Rank, equal weights"}</th></tr></thead>
                <tbody>{(showAll ? ranked : ranked.slice(0, 30)).map(r => {
                  const br = baseRank.get(r.iso3);
                  return (
                    <tr key={r.iso3} className={focus.includes(r.iso3) ? "bg-volt/8" : ""}>
                      <td className="td num text-fog">{r.rank}</td>
                      <td className="td"><button className="text-left text-steel hover:text-snow" onClick={() => setFocus(f => (f.includes(r.iso3) ? f : [...f.slice(-4), r.iso3]))}>{name(r.iso3)}</button></td>
                      <td className="td num text-right text-snow">{fmt(r.score)}</td>
                      <td className="td num text-right text-fog">{Math.round(r.coverage * 100)}%</td>
                      <td className="td"><span className="inline-flex items-center gap-1.5 text-xs"><span className="h-1.5 w-1.5 rounded-full" style={{ background: CONF_COLOR[r.confidence] }} />{r.confidence}</span></td>
                      <td className="td num text-right text-fog">{r.oldestYear}</td>
                      <td className="td num text-right text-fog">{changed ? (br ? (br - r.rank! > 0 ? `▲${br - r.rank!}` : br - r.rank! < 0 ? `▼${r.rank! - br}` : "–") : "") : br}</td>
                    </tr>
                  );
                })}</tbody>
              </table>
            </div>
            {!showAll && ranked.length > 30 && <button className="btn mt-3" onClick={() => setShowAll(true)}>Show all {ranked.length}</button>}
            {insufficient.length > 0 && <details className="mt-4 text-xs text-fog"><summary className="cursor-pointer text-steel">Not scored – fewer than {minInd} indicators in the window ({insufficient.length})</summary><p className="mt-2 leading-relaxed">{insufficient.map(r => `${name(r.iso3)} (${r.available})`).join(", ")}</p></details>}
            <SourceLine sources={ACCESS_INDICATORS.map(d => byId[d.id]).filter(Boolean).map(i => ({ name: i.title, provider: i.provider, origin_url: i.origin_url }))} extra="Index calculated by AegisGrid in your browser." />
          </Section>
        </div>
      </div>
    </div>
  );
}
