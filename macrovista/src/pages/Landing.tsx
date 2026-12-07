import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { fmtNumber, latest, rankAt, referenceYear, valueAt } from '../../shared/stats';
import type { Country, SeriesMap } from '../../shared/types';
import { Choropleth } from '../components/Choropleth';
import { Loading, Panel, SourceLine } from '../components/ui';
import { GlobeFacts, GlobeView, useGlobeData } from '../components/GlobeExplorer';
import { CountUp, Reveal } from '../components/motion';
import { Freshness, InflationOverview, Journey, NotableChanges, RiskHighlights, TradeRelationships } from '../components/Dashboard';
import { indicatorById, useCountries, useMap, useMeta, useSeries, useSeriesMany } from '../lib/data';

const MAP_INDICATORS = ['growth', 'inflation', 'gdppc', 'unemployment', 'debt', 'cab'];
const FIXED = ['gdp', 'growth', 'inflation', 'pop', 'unemployment', 'cab'];

function Insight({ title, rows, countries, ind, year, note }: { title: string; rows: { iso3: string; value: number }[]; countries: Country[]; ind: string; year: number; note: string }) {
  const def = indicatorById(ind)!;
  return (
    <div>
      <h3 className="text-sm font-semibold">{title}</h3>
      <p className="text-xs text-muted">{def.label}, {year}. {note}</p>
      <ol className="mt-2 space-y-1">
        {rows.map((r) => <li key={r.iso3} className="flex justify-between gap-3 text-sm"><Link className="text-cobalt-deep underline-offset-2 hover:underline" to={`/country/${r.iso3}`}>{countries.find((c) => c.iso3 === r.iso3)?.name ?? r.iso3}</Link><span className="font-semibold">{fmtNumber(r.value, def.kind, def.decimals)}</span></li>)}
      </ol>
    </div>
  );
}

export function Landing() {
  const nav = useNavigate();
  const [mapInd, setMapInd] = useState('growth');
  const countries = useCountries();
  const meta = useMeta();
  const shapes = useMap();
  const mapSeries = useSeries(mapInd);
  const fixed = useSeriesMany(FIXED);
  const agg = useMemo(() => new Set((countries.data ?? []).filter((c) => c.aggregate).map((c) => c.iso3)), [countries.data]);
  const def = indicatorById(mapInd)!;

  const map = useMemo(() => {
    if (!mapSeries.data) return null;
    const year = referenceYear(mapSeries.data, agg, 100);
    if (year === null) return null;
    const values: Record<string, number> = {};
    for (const [iso, pts] of Object.entries(mapSeries.data)) { if (agg.has(iso)) continue; const v = valueAt(pts, year); if (v !== null) values[iso] = v; }
    return { year, values };
  }, [mapSeries.data, agg]);

  const insights = useMemo(() => {
    if (!fixed.data) return null;
    const s = fixed.data as Record<string, SeriesMap>;
    const gy = referenceYear(s.gdp, agg, 150);
    if (gy === null) return null;
    const big = (min: number) => new Set(Object.entries(s.gdp).filter(([iso, p]) => !agg.has(iso) && (valueAt(p, gy) ?? 0) >= min).map(([iso]) => iso));
    const b100 = big(1e11), b10 = big(1e10);
    const yG = referenceYear(s.growth, agg, 100), yI = referenceYear(s.inflation, agg, 100), yC = referenceYear(s.cab, agg, 100);
    return {
      gy, yG, yI, yC,
      size: rankAt(s.gdp, gy, { exclude: agg, dir: 'desc', n: 5 }),
      fast: yG ? rankAt(s.growth, yG, { only: b100, dir: 'desc', n: 5 }) : [],
      infl: yI ? rankAt(s.inflation, yI, { only: b10, dir: 'desc', n: 5 }) : [],
      deficit: yC ? rankAt(s.cab, yC, { only: b100, dir: 'asc', n: 5 }) : [],
    };
  }, [fixed.data, agg]);

  const big10 = useMemo(() => {
    const g = (fixed.data as Record<string, SeriesMap> | null)?.gdp; if (!g) return new Set<string>(); const y = referenceYear(g, agg, 150); if (y === null) return new Set<string>();
    return new Set(Object.entries(g).filter(([iso, p]) => !agg.has(iso) && (valueAt(p, y) ?? 0) >= 1e10).map(([iso]) => iso));
  }, [fixed.data, agg]);
  const world = (id: string) => { const p = (fixed.data as Record<string, SeriesMap> | null)?.[id]?.WLD; return latest(p); };

  const [iso, setIso] = useState('IND'); const gd = useGlobeData(iso);
  const floats: [string, string, string][] = [['growth', 'lg:left-0 lg:top-[8%]', '0s'], ['inflation', 'lg:right-0 lg:top-[30%]', '-2s'], ['unemployment', 'lg:left-[4%] lg:bottom-[6%]', '-4s']];

  return (
    <div className="space-y-10">
      <section aria-labelledby="hero" className="relative grid items-center gap-8 pt-2 lg:min-h-[34rem] lg:grid-cols-[minmax(0,1fr)_minmax(0,34rem)]">
        <div className="settle">
          <p className="eyebrow flex items-center gap-2"><span className="pulse-dot" aria-hidden="true" />MacroVista · a Rudra Labs project</p>
          <h1 id="hero" className="display mt-3 text-5xl leading-[1.02] sm:text-6xl xl:text-7xl">Understand the<br /><span className="bg-gradient-to-r from-cobalt-deep via-cobalt to-violet bg-clip-text text-transparent">World Economy.</span></h1>
          <p className="prose-note mt-5 max-w-xl text-[1.08rem]">Compare countries, follow prices and trade, test scenarios and read the evidence behind every number. Every value is a real World Bank observation, shown with its year. Where a country has no value, the page says so.</p>
          <div className="mt-6 flex flex-wrap gap-3"><Link to="/explorer" className="btn px-5 py-2.5 text-base">Explore the economy</Link><Link to="/analyst" className="btn-quiet px-5 py-2.5 text-base">Ask the analyst</Link><Link to="/risk" className="btn-quiet px-5 py-2.5 text-base">Risk monitor</Link></div>
        </div>
        <div className="relative">
          <GlobeView iso={iso} onIso={setIso} d={gd} />
          {floats.map(([id, pos, delay]) => { const d = indicatorById(id)!; const l = world(id); return l && (
            <div key={id} className={`glass float-chip pointer-events-none mt-2 rounded-lg px-3 py-2 lg:absolute lg:mt-0 ${pos}`} style={{ animationDelay: delay }}>
              <p className="eyebrow">World: {d.label}</p>
              <p className="display num text-2xl leading-tight"><CountUp value={l.value} format={(v) => fmtNumber(v, d.kind, d.decimals)} /></p>
              <p className="text-xs text-muted">{l.year}, {d.unit}</p>
            </div>); })}
        </div>
      </section>

      <Reveal><section aria-label="Trade briefing" className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="display text-2xl">Trade briefing</h2><p className="text-sm text-muted">Pick a country on the globe or from the list. The arcs are its largest reported goods-trade partners.</p></div>
          <label className="text-sm">Country <select className="field ml-1" value={iso} onChange={(e) => setIso(e.target.value)} aria-label="Globe country">{(countries.data ?? []).filter((c) => !c.aggregate).map((c) => <option key={c.iso3} value={c.iso3}>{c.name}</option>)}</select></label></div>
        <GlobeFacts iso={iso} onIso={setIso} d={gd} wide />
      </section></Reveal>

      <Freshness meta={meta.data} />
      <Journey />

      <Reveal><section aria-label="World totals" className="glass grid grid-cols-2 divide-rule rounded-xl md:grid-cols-5 md:divide-x">
        {FIXED.slice(0, 5).map((id) => {
          const d = indicatorById(id)!; const l = world(id);
          return <div key={id} className="px-4 py-3"><p className="eyebrow">World: {d.label}</p><p className="display num text-2xl leading-tight">{l ? <CountUp value={l.value} format={(v) => fmtNumber(v, d.kind, d.decimals)} /> : '…'}</p>{l && <p className="text-xs text-muted">{l.year}, {d.unit}</p>}</div>;
        })}
      </section></Reveal>

      <Reveal><Panel title="World map" sub="Pick an indicator. Colours show where each country falls among the countries with a value in the same year."
        actions={<label className="text-sm">Indicator <select className="field ml-1" value={mapInd} onChange={(e) => setMapInd(e.target.value)} aria-label="Map indicator">{MAP_INDICATORS.map((i) => <option key={i} value={i}>{indicatorById(i)!.label}</option>)}</select></label>}>
        {(shapes.error || mapSeries.error || countries.error) ? <Loading error={shapes.error ?? mapSeries.error ?? countries.error} what="the map" />
          : !shapes.data || !map || !countries.data ? <Loading what="the map" />
          : <>
              <Choropleth shapes={shapes.data} values={map.values} ind={def} year={map.year} countries={countries.data} onPick={(iso) => nav(`/country/${iso}`)} />
              <p className="mt-2 text-xs text-muted">Year shown: {map.year}, the latest year with at least 100 reporting countries. Countries without a value that year are grey, even if they reported earlier. The scale is by quantile, not by fixed thresholds.</p>
              <SourceLine ind={def} meta={meta.data?.[mapInd]} />
            </>}
      </Panel></Reveal>

      <Panel title="What stands out" sub="Computed directly from the downloaded data. Rankings use one common year per indicator and, where noted, only economies above a GDP size.">
        {!insights || !countries.data ? <Loading error={fixed.error} what="rankings" /> : (
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
            <Insight title="Largest economies" rows={insights.size} countries={countries.data} ind="gdp" year={insights.gy} note="Market exchange rates." />
            <Insight title="Fastest real growth" rows={insights.fast} countries={countries.data} ind="growth" year={insights.yG!} note="Economies with GDP of at least $100 billion." />
            <Insight title="Highest inflation" rows={insights.infl} countries={countries.data} ind="inflation" year={insights.yI!} note="Economies with GDP of at least $10 billion." />
            <Insight title="Largest current-account deficits" rows={insights.deficit} countries={countries.data} ind="cab" year={insights.yC!} note="Economies with GDP of at least $100 billion. Negative means net borrowing from abroad." />
          </div>
        )}
        <p className="mt-4 text-xs text-muted">These are observations, not explanations. A high or low value says what happened, not why. Open a country profile or the explorer to see the history behind a number.</p>
      </Panel>

      {countries.data && fixed.data && <>
        <InflationOverview infl={(fixed.data as Record<string, SeriesMap>).inflation} countries={countries.data} />
        <TradeRelationships countries={countries.data} />
        <RiskHighlights countries={countries.data} big={big10} />
        <NotableChanges infl={(fixed.data as Record<string, SeriesMap>).inflation} growth={(fixed.data as Record<string, SeriesMap>).growth} countries={countries.data} big={big10} />
      </>}

      <Panel title="Latest data updates" sub="When each indicator was last published by the World Bank API and when this copy was downloaded.">
        {!meta.data ? <Loading error={meta.error} what="source metadata" /> : (
          <div className="overflow-x-auto"><table className="w-full"><thead><tr><th className="th">Indicator</th><th className="th">Latest year in data</th><th className="th">API last updated</th><th className="th">Downloaded</th></tr></thead>
            <tbody>{Object.values(meta.data).map((m) => <tr key={m.id}><td className="td">{indicatorById(m.id)?.label ?? m.id}</td><td className="td">{m.lastYear}</td><td className="td">{m.apiLastUpdated}</td><td className="td">{m.fetchedAt.slice(0, 10)}</td></tr>)}</tbody></table></div>
        )}
      </Panel>

      <Reveal><nav aria-label="More of the platform"><h2 className="display mb-2 text-2xl">Keep exploring</h2>
        <ul className="grid gap-x-10 md:grid-cols-2">
          {[
            ['/countries', 'Look up', 'Country profiles', 'One page per economy, with trade partners and gaps in the data marked.'],
            ['/compare', 'Compare', 'Comparison workspace', 'Indicators, trade, exposure and scenario results side by side, with the value basis stated.'],
            ['/network', 'Investigate', 'Relationship map', 'A country’s largest trading partners, drawn only from reported trade values.'],
            ['/timeline', 'Understand', 'Economic timeline', 'Historical events with sources, next to the statistics around them.'],
            ['/inflation', 'Follow prices', 'Inflation', 'Price levels, purchasing power and inflation history.'],
            ['/sources', 'Check', 'Data sources', 'Where every figure comes from, with licences and update dates.'],
          ].map(([to, step, title, text]) => (
            <li key={to} className="border-b border-rule/70"><Link to={to} className="group flex items-baseline justify-between gap-4 py-3"><span><span className="eyebrow block">{step}</span><b className="text-lg transition-colors group-hover:text-cobalt-deep">{title}</b><span className="block text-sm text-muted">{text}</span></span><span aria-hidden="true" className="text-xl text-muted transition-transform group-hover:translate-x-1 group-hover:text-cobalt-deep">→</span></Link></li>
          ))}
        </ul></nav></Reveal>
    </div>
  );
}
