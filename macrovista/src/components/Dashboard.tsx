import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { scanGrowth, scanInflation } from '../../shared/insights';
import { METRICS } from '../../shared/risk';
import { fmtNumber, latest, referenceYear, valueAt } from '../../shared/stats';
import { partnerBreakdown, partnerYears, formatUsdThousand } from '../../shared/trade';
import type { Country, IndicatorMeta, SeriesMap } from '../../shared/types';
import { indicatorById } from '../lib/data';
import { useRiskModel } from '../lib/risk';
import { useTrade, useTradeSummary } from '../lib/trade';
import { InsightCards } from './Insights';
import { Loading, Panel } from './ui';

const DAY = 86400000;
/** When the data were published and fetched, and a plain warning when the copy is old. Nothing is presented as "live". */
export function Freshness({ meta, now = Date.now() }: { meta: Record<string, IndicatorMeta> | null; now?: number }) {
  if (!meta) return null;
  const ms = Object.values(meta); const dl = ms.map((m) => m.fetchedAt).sort().at(-1)!; const api = ms.map((m) => m.apiLastUpdated).sort().at(-1)!;
  const ly = ms.map((m) => m.lastYear); const age = Math.floor((now - Date.parse(dl)) / DAY);
  return (
    <p className="glass rounded-lg px-3 py-2 text-sm" role="note" aria-label="Data freshness">
      <b>Data freshness.</b> Annual World Bank data; the newest year in this copy is {Math.max(...ly)}, and the typical indicator’s latest year is {[...ly].sort((a, b) => a - b)[Math.floor(ly.length / 2)]}. The World Bank last updated its API on {api}; this copy was downloaded on {dl.slice(0, 10)} ({age <= 0 ? 'today' : `${age} day${age === 1 ? '' : 's'} ago`}). Every figure on this page carries the year it refers to.
      {age > 60 && <span className="text-amber"> This copy is more than 60 days old, so newer figures may exist at the source.</span>}
    </p>
  );
}

const STEPS: [string, string, string, string][] = [
  ['/explorer', 'Explore', 'Economy explorer', 'Compare countries on 21 indicators.'],
  ['/trade', 'Understand trade', 'Trade explorer', 'Partners and product groups for 190 countries.'],
  ['/risk', 'Investigate exposure', 'Risk monitor', 'Indicators by category, with no single score.'],
  ['/scenarios', 'Simulate', 'Scenario engine', 'Oil, currency, rates, recession, disruption. Not forecasts.'],
  ['/analyst', 'Analyse with AI', 'Economic analyst', 'Questions answered from the platform’s data and checked against it.'],
  ['/reports', 'Generate reports', 'Research reports', 'PDF, CSV and print-ready HTML.'],
];
export function Journey() {
  // One lead module and five supporting ones: hierarchy, not six identical tiles.
  return (
    <nav aria-label="Workflow" className="grid gap-3 lg:grid-cols-12">
      {STEPS.map(([to, step, title, text], i) => (
        <Link key={to} to={to} className={`lit surface group flex flex-col justify-between rounded-xl border border-rule p-4 ${i === 0 ? 'lg:col-span-6 lg:p-6' : i < 3 ? 'lg:col-span-3' : 'lg:col-span-4'}`}>
          <span className="eyebrow">{step}</span>
          <span><b className={`display block ${i === 0 ? 'text-3xl' : 'text-lg'}`}>{title}</b><span className={`mt-1 block text-muted ${i === 0 ? 'max-w-sm' : 'text-sm'}`}>{text}</span></span>
          <span aria-hidden="true" className="mt-3 text-cobalt-deep transition-transform group-hover:translate-x-1">Open →</span>
        </Link>
      ))}
    </nav>
  );
}

function PartnerCell({ iso, countries }: { iso: string; countries: Country[] }) {
  const t = useTrade(iso); const f = t.data; const py = f ? partnerYears(f).at(-1) : undefined; const pb = f && py ? partnerBreakdown(f, 'X', py) : null; const top = pb?.rows[0];
  if (t.error) return <span className="text-muted">not available</span>; if (!f) return <span className="text-muted">…</span>;
  return top ? <>{countries.find((c) => c.iso3 === top.iso3)?.name ?? top.iso3}, {(top.share * 100).toFixed(1)}% of its goods exports ({py})</> : <span className="text-muted">no partner data</span>;
}
export function TradeRelationships({ countries }: { countries: Country[] }) {
  const sum = useTradeSummary();
  const rows = useMemo(() => (sum.data ? Object.entries(sum.data.rows).filter(([, r]) => r.X !== null).sort((a, b) => (b[1].X as number) - (a[1].X as number)).slice(0, 6) : null), [sum.data]);
  return (
    <Panel title="Major trade relationships" sub="The six largest goods exporters in the data and the biggest single destination for each. Goods only; each country’s latest reported year.">
      {sum.error ? <Loading error={sum.error} what="trade summary" /> : !rows ? <Loading what="trade summary" /> : (
        <div className="overflow-x-auto"><table className="w-full"><thead><tr><th className="th">Exporter</th><th className="th">Goods exports</th><th className="th">Year</th><th className="th">Largest destination</th></tr></thead>
          <tbody>{rows.map(([iso, r]) => <tr key={iso}><td className="td"><Link className="text-cobalt-deep underline-offset-2 hover:underline" to={`/trade?c=${iso}`}>{countries.find((c) => c.iso3 === iso)?.name ?? iso}</Link></td><td className="td">{formatUsdThousand(r.X as number)}</td><td className="td">{r.year}</td><td className="td"><PartnerCell iso={iso} countries={countries} /></td></tr>)}</tbody></table></div>
      )}
      <p className="mt-3 text-xs text-muted">Source: World Bank WITS TradeStats (UN Comtrade data). Values in US dollars at current prices. <Link className="underline" to="/network">Open the relationship map</Link>.</p>
    </Panel>
  );
}

export function InflationOverview({ infl, countries }: { infl: SeriesMap; countries: Country[] }) {
  const agg = useMemo(() => new Set(countries.filter((c) => c.aggregate).map((c) => c.iso3)), [countries]);
  const d = useMemo(() => {
    const y = referenceYear(infl, agg, 100); if (y === null) return null;
    const vals = Object.entries(infl).filter(([iso]) => !agg.has(iso)).map(([, p]) => valueAt(p, y)).filter((v): v is number => v !== null).sort((a, b) => a - b);
    return { y, n: vals.length, median: vals[Math.floor(vals.length / 2)], above10: vals.filter((v) => v >= 10).length, above5: vals.filter((v) => v >= 5).length, world: latest(infl.WLD) };
  }, [infl, agg]);
  const def = indicatorById('inflation')!;
  return (
    <Panel title="Inflation overview" sub={d ? `Consumer price inflation, ${d.y}: the latest year with at least 100 reporting economies.` : undefined}>
      {!d ? <Loading what="inflation" /> : (
        <dl className="grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
          <div><dt className="text-muted">World aggregate</dt><dd className="text-lg font-semibold">{d.world ? fmtNumber(d.world.value, def.kind, def.decimals) : 'n/a'}</dd><dd className="text-xs text-muted">{d.world ? d.world.year : ''}</dd></div>
          <div><dt className="text-muted">Median economy</dt><dd className="text-lg font-semibold">{d.median.toFixed(1)}%</dd><dd className="text-xs text-muted">{d.n} economies, {d.y}</dd></div>
          <div><dt className="text-muted">At or above 5%</dt><dd className="text-lg font-semibold">{d.above5} of {d.n}</dd><dd className="text-xs text-muted">{d.y}</dd></div>
          <div><dt className="text-muted">At or above 10%</dt><dd className="text-lg font-semibold">{d.above10} of {d.n}</dd><dd className="text-xs text-muted">{d.y}</dd></div>
        </dl>
      )}
      <p className="mt-3 text-xs text-muted">Source: World Bank WDI FP.CPI.TOTL.ZG. Counts include every reporting economy, large or small. <Link className="underline" to="/inflation">Open the inflation page</Link>.</p>
    </Panel>
  );
}

const RISK_PICK = ['infl.sd15', 'fuelimp.share', 'extdebt.level'];
/** Highest single-indicator values. A ranking of one indicator, not a verdict on a country's condition. */
export function RiskHighlights({ countries, big }: { countries: Country[]; big: Set<string> }) {
  const { model, error } = useRiskModel();
  return (
    <Panel title="Risk highlights" sub="Highest value of each indicator among economies with GDP above $10 billion. One indicator at a time: none of these says a country is unsafe, and an economy’s condition is not one number.">
      {error ? <Loading error={error} what="risk data" /> : !model ? <Loading what="risk data" /> : (
        <div className="grid gap-6 md:grid-cols-3">
          {RISK_PICK.map((id) => {
            const def = METRICS.find((m) => m.id === id)!; const t = model.tables.get(id)!;
            const top = [...t.values.entries()].filter(([iso]) => big.has(iso)).sort((a, b) => b[1].value - a[1].value).slice(0, 5);
            return <div key={id}><h3 className="text-sm font-semibold">{def.label}</h3><ol className="mt-2 space-y-1">{top.map(([iso, v]) => <li key={iso} className="flex justify-between gap-3 text-sm"><Link className="text-cobalt-deep underline-offset-2 hover:underline" to={`/risk?c=${iso}`}>{countries.find((c) => c.iso3 === iso)?.name ?? iso}</Link><span><b>{v.value.toFixed(def.decimals)}{def.unit === 'pct' ? '%' : ' pp'}</b> <span className="text-xs text-muted">{v.year}</span></span></li>)}</ol></div>;
          })}
        </div>
      )}
      <p className="mt-3 text-xs text-muted">Method, caveats and missing-data notes are on the <Link className="underline" to="/risk">Risk monitor</Link>.</p>
    </Panel>
  );
}

export function NotableChanges({ infl, growth, countries, big }: { infl: SeriesMap; growth: SeriesMap; countries: Country[]; big: Set<string> }) {
  const data = useMemo(() => {
    const names = Object.fromEntries(countries.filter((c) => !c.aggregate && big.has(c.iso3)).map((c) => [c.iso3, c.name]));
    return { i: scanInflation(infl, names, 4), g: scanGrowth(growth, names, 4) };
  }, [infl, growth, countries, big]);
  return (
    <Panel title="Latest observations: notable changes" sub="Economies above $10 billion GDP where the latest figure differs clearly from the country’s own recent past. Fixed rules, no model.">
      <h3 className="mb-2 text-sm font-semibold">Inflation</h3><InsightCards insights={data.i} showCountry empty="No economy met the inflation threshold." />
      <h3 className="mb-2 mt-5 text-sm font-semibold">Real GDP growth</h3><InsightCards insights={data.g} showCountry empty="No economy met the growth threshold." />
    </Panel>
  );
}
