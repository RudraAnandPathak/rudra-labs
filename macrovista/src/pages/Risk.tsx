import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CATEGORY_LABEL, CATEGORY_ORDER, HIGH_QUARTILE, METRICS, MISSING_TEXT, STALE_YEARS, riskCsv, rollingSd, sourceOf, type CountryRisk, type MetricResult } from '../../shared/risk';
import type { IndicatorDef, Point } from '../../shared/types';
import { TimeChart } from '../components/Charts';
import { AskAnalyst } from '../components/Analyst';
import { ModuleLinks } from '../components/ModuleLinks';
import { CountryPicker, Loading, Panel } from '../components/ui';
import { download, registry } from '../lib/data';
import { useRiskModel } from '../lib/risk';

const fmt = (r: MetricResult) => {
  if (!r.value) return 'n/a';
  const v = r.value.value.toFixed(r.def.decimals);
  return r.def.unit === 'pct' ? `${v}%` : r.def.unit === 'pp' ? `${v} pp` : `${Number(v).toLocaleString('en-US')}`;
};
const synth = (id: string, label: string, unit: string): IndicatorDef => ({ id, code: id, label, group: 'Risk', unit, kind: 'pct', decimals: 1, tip: '' });

function PositionBar({ pct }: { pct: number }) {
  return (
    <div className="flex items-center gap-2" role="img" aria-label={`More exposed than about ${Math.round(pct)}% of reporting countries on this indicator`}>
      <div className="relative h-2 w-24 rounded bg-rule"><div className="absolute left-0 top-0 h-2 rounded bg-cobalt" style={{ width: `${pct}%` }} /><div className="absolute top-[-2px] h-3 w-px bg-ink/60" style={{ left: `${HIGH_QUARTILE}%` }} title="Top quartile boundary" /></div>
      <span className="w-9 text-xs tabular-nums text-muted">{Math.round(pct)}</span>
    </div>
  );
}

function CategoryTable({ cat }: { cat: CountryRisk['categories'][number] }) {
  return (
    <Panel title={cat.label} sub={cat.statement}>
      <div className="overflow-x-auto"><table className="w-full min-w-[34rem] text-sm">
        <thead><tr className="border-b border-rule text-left text-xs text-muted"><th className="py-1 pr-3 font-medium">Indicator</th><th className="pr-3 font-medium">Latest / window</th><th className="pr-3 font-medium">Type</th><th className="font-medium">Exposure position (0–100)</th></tr></thead>
        <tbody>{cat.results.map((r) => (
          <tr key={r.def.id} className="border-b border-rule/60 align-top">
            <td className="py-2 pr-3"><details><summary className="cursor-pointer">{r.def.label}</summary>
              <div className="mt-1 max-w-prose space-y-1 text-xs leading-5 text-muted"><p><b>How it is calculated.</b> {r.def.how}</p><p><b>Why it is shown.</b> {r.def.why}</p><p><b>Caution.</b> {r.def.caveat}</p><p><b>Source.</b> {sourceOf(r.def)}</p></div></details></td>
            <td className="pr-3">{r.value ? <><span className="font-medium tabular-nums">{fmt(r)}</span><span className="block text-xs text-muted">{r.value.basis}</span></> : <span className="text-xs text-muted">{MISSING_TEXT[r.missing!]}</span>}</td>
            <td className="pr-3 text-xs text-muted">{r.def.derived ? 'Derived by MacroVista' : 'Observed'}</td>
            <td>{r.percentile !== null ? <><PositionBar pct={r.percentile} />{r.highQuartile && <span className="text-xs text-amber">In the highest-exposure quartile ({r.peers} countries)</span>}</> : r.value ? <span className="text-xs text-muted">{r.def.direction === 'none' ? 'Context only: no direction assumed' : 'Too few peers'}</span> : null}</td>
          </tr>))}
        </tbody></table></div>
    </Panel>
  );
}

export function RiskPage() {
  const [sp, setSp] = useSearchParams();
  const sel = (sp.get('c') ?? 'IND,BRA,DEU').toUpperCase().split(',').filter((x) => /^[A-Z]{3}$/.test(x)).slice(0, 6);
  const [view, setView] = useState<'profile' | 'compare'>('profile');
  const { model, countries, meta, error, tradeMissing } = useRiskModel();
  const names = useMemo(() => Object.fromEntries((countries.data ?? []).map((c) => [c.iso3, c.name])), [countries.data]);
  const setSel = (s: string[]) => { const n = new URLSearchParams(sp); s.length ? n.set('c', s.join(',')) : n.delete('c'); setSp(n, { replace: true }); };
  const risks = useMemo(() => (model ? sel.map((iso) => ({ iso, country: names[iso] ?? iso, risk: model.assess(iso) })) : []), [model, sel.join(','), names]);
  const focus = risks[0];
  const g = (id: string) => (model?.input.series[id] ?? {});
  const ctxYear = (id: string) => model?.ctx.ref[id];

  return (
    <div className="space-y-6">
      <header className="settle">
        <h1 className="text-3xl font-semibold tracking-tight">Global Risk Monitor</h1>
        <p className="prose-note mt-1 max-w-3xl">Where an economy is exposed, shown indicator by indicator. There is no overall score and no verdict on whether a country is in difficulty: an economy’s condition cannot be summed into one number. “Exposure position” compares a country with all others that report the same indicator; it is relative, not a threshold.</p>
      </header>
      {error && <Loading error={error} what="risk data" />}
      {!model && !error && <Loading what="risk data" />}
      {model && (<>
        {tradeMissing && <p role="status" className="rounded border border-amber/40 bg-amber/5 px-3 py-2 text-sm">Trade snapshot files are missing, so fuel-import share and import concentration are reported as not available.</p>}
        <Panel title="Countries" sub="Pick up to six. The first is shown in detail; all are compared side by side.">
          <CountryPicker countries={(countries.data ?? []).filter((c) => !c.aggregate)} selected={sel} onChange={setSel} />
          <div className="mt-3 flex items-center gap-2">
            <div className="flex gap-2" role="tablist" aria-label="View">
              {(['profile', 'compare'] as const).map((v) => <button key={v} role="tab" aria-selected={view === v} className={`rounded border px-3 py-1.5 text-sm ${view === v ? 'border-cobalt bg-cobalt/15 text-cobalt-deep' : 'border-rule bg-panel/70'}`} onClick={() => setView(v)}>{v === 'profile' ? 'Country risk profile' : 'Compare countries'}</button>)}
            </div>
              <button type="button" className="btn-quiet ml-auto" disabled={!risks.length} onClick={() => download('macrovista-risk-indicators.csv', riskCsv(risks.map((r) => ({ country: r.country, risk: r.risk }))))}>Download CSV</button>
          </div>
        </Panel>

        {sel[0] && <ModuleLinks iso={sel[0]} name={names[sel[0]] ?? sel[0]} skip="risk" />}
        <AskAnalyst topic={sel.length ? { type: 'risk', iso3s: sel.slice(0, 3) } : null} suggestions={['Which indicators are in the highest-exposure quartile?', 'Explain the exposure indicators for this country in plain language.', 'Which indicators are missing and why does that matter?']} />

        {!focus && <p className="text-sm text-muted">Select at least one country to see its indicators.</p>}

        {focus && view === 'profile' && (<>
          <h2 className="text-2xl font-semibold">{focus.country}</h2>
          {CATEGORY_ORDER.map((c) => <CategoryTable key={c} cat={focus.risk.categories.find((x) => x.category === c)!} />)}
          <Panel title="History: how instability has varied over time" sub="Rolling 10-year standard deviation (needs 8 observations in the window). Years without enough data are left blank, not filled.">
            {(() => {
              const list = (id: string) => risks.map((r) => ({ iso3: r.iso, pts: rollingSd(g(id)[r.iso] as Point[] | undefined) as Point[] }));
              return (<div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <div><h3 className="mb-1 text-sm font-semibold">GDP growth volatility</h3><TimeChart ind={synth('gv', 'Rolling 10-year standard deviation of GDP growth', 'percentage points')} list={list('growth')} names={names} from={1980} to={2030} height={240} /></div>
                <div><h3 className="mb-1 text-sm font-semibold">Inflation volatility</h3><TimeChart ind={synth('iv', 'Rolling 10-year standard deviation of inflation', 'percentage points')} list={list('inflation')} names={names} from={1980} to={2030} height={240} /></div>
              </div>);
            })()}
          </Panel>
        </>)}

        {focus && view === 'compare' && (<>
          <Panel title="Category comparison" sub="Highest-exposure-quartile count out of comparable indicators. A count, not a rating. “–” means too few comparable indicators.">
            <div className="overflow-x-auto"><table className="w-full min-w-[30rem] text-sm"><thead><tr className="border-b border-rule text-left text-xs text-muted"><th className="py-1 pr-3 font-medium">Category</th>{risks.map((r) => <th key={r.iso} className="pr-3 font-medium">{r.country}</th>)}</tr></thead>
              <tbody>{CATEGORY_ORDER.map((c) => <tr key={c} className="border-b border-rule/60"><td className="py-1.5 pr-3">{CATEGORY_LABEL[c]}</td>{risks.map((r) => { const s = r.risk.categories.find((x) => x.category === c)!; return <td key={r.iso} className="pr-3 tabular-nums">{s.sufficient ? `${s.highCount} of ${s.comparable}` : '–'}</td>; })}</tr>)}</tbody></table></div>
          </Panel>
          <Panel title="Indicator comparison" sub="Latest observed or derived values with the observation year or window.">
            <div className="overflow-x-auto"><table className="w-full min-w-[34rem] text-sm"><thead><tr className="border-b border-rule text-left text-xs text-muted"><th className="py-1 pr-3 font-medium">Indicator</th>{risks.map((r) => <th key={r.iso} className="pr-3 font-medium">{r.country}</th>)}</tr></thead>
              <tbody>{METRICS.map((m) => <tr key={m.id} className="border-b border-rule/60 align-top"><td className="py-1.5 pr-3">{m.label}<span className="block text-xs text-muted">{CATEGORY_LABEL[m.category]} · {m.derived ? 'derived' : 'observed'}</span></td>
                {risks.map((r) => { const x = r.risk.categories.flatMap((c) => c.results).find((q) => q.def.id === m.id)!; return <td key={r.iso} className="pr-3">{x.value ? <><span className="tabular-nums">{fmt(x)}</span><span className="block text-xs text-muted">{x.value.year}{x.highQuartile ? ' · top quartile' : ''}</span></> : <span className="text-xs text-muted">no data</span>}</td>; })}</tr>)}</tbody></table></div>
          </Panel>
          <Panel title="Historical series" sub="Selected countries on the underlying observed series.">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {([['debt', 'Central government debt, % of GDP'], ['cab', 'Current account balance, % of GDP'], ['inflation', 'Consumer price inflation, %'], ['growth', 'Real GDP growth, %']] as const).map(([id, label]) => (
                <div key={id}><h3 className="mb-1 text-sm font-semibold">{label}</h3><TimeChart ind={synth(id, label, '%')} list={risks.map((r) => ({ iso3: r.iso, pts: (g(id)[r.iso] ?? []) as Point[] }))} names={names} from={1980} to={2030} height={230} /></div>))}
            </div>
          </Panel>
        </>)}

        <Panel title="Methodology">
          <div className="space-y-3 text-sm leading-6">
            <p><b>What this is.</b> A set of {METRICS.length} indicators in five categories, each taken from the World Bank WDI snapshot or the WITS trade snapshot already used elsewhere in MacroVista. Indicators marked “derived” are calculated by MacroVista from those observations with the formula shown under each indicator. Nothing is estimated or filled in.</p>
            <p><b>Exposure position.</b> For indicators where a higher (or lower) value plausibly means more exposure, a country’s position is the mid-rank share of reporting countries with a less exposed value (0 to 100). “Highest-exposure quartile” means position ≥ {HIGH_QUARTILE}. Indicators with no clear direction (real interest rate, change in average inflation, the external-debt proxy repeated under currency exposure) are shown for context and never counted.</p>
            <p><b>Category summary.</b> The count of comparable indicators in the highest-exposure quartile, shown only when at least three are comparable. It is not a score, there are no weights, and the categories are never added together.</p>
            <p><b>Missing and stale data.</b> An indicator is excluded when it is not reported, when its last observation is more than {STALE_YEARS} years before the latest year with broad reporting for that indicator (at least 100 countries, or half the best-covered year for thinly reported series), or when too few observations fall in its window. The reason is shown beside the indicator. Absence is never read as a favourable value.</p>
            <p><b>What this cannot tell you.</b> Relative position is not an absolute level of danger. Debt held domestically in local currency differs from debt owed abroad; central bank reserves, exchange-rate regime, banking-sector health, debt maturity and political factors are not in this dataset. The foreign-currency share of debt is not available, so total external debt is shown as an upper-bound proxy. Use this page to ask where to look, not to conclude that a country is in difficulty.</p>
            <p className="text-xs text-muted">Sources: {registry.source.organisation} {registry.source.dataset} (CC BY 4.0), reference years — debt {ctxYear('debt') ?? 'n/a'}, inflation {ctxYear('inflation') ?? 'n/a'}, growth {ctxYear('growth') ?? 'n/a'}; World Bank WITS TradeStats (UN Comtrade data), goods only. Snapshot downloaded {meta.data?.growth?.fetchedAt?.slice(0, 10) ?? 'n/a'}.</p>
          </div>
        </Panel>
      </>)}
    </div>
  );
}
