import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { buildComparison, commonRealBase, realGdpIndex } from '../../shared/compare';
import { scenarioResult } from '../../shared/context-build';
import { METRICS } from '../../shared/risk';
import { RANGE, type Result } from '../../shared/scenarios';
import { fmtNumber, rebase, toCsv } from '../../shared/stats';
import type { IndicatorDef, Point } from '../../shared/types';
import { AskAnalyst } from '../components/Analyst';
import { TimeChart } from '../components/Charts';
import { CountryPicker, Loading, Panel } from '../components/ui';
import { download, useCountries, useSeriesMany } from '../lib/data';
import { useRiskModel } from '../lib/risk';
import { webSource } from '../lib/source';
import { useTradeMany } from '../lib/trade';

const IDS = ['gdp', 'gdppc', 'growth', 'inflation', 'unemployment', 'pop'];
const IDX: IndicatorDef = { id: 'idx', code: '', label: 'Index', unit: 'index, base year = 100', kind: 'num', decimals: 0, group: '', basis: '' } as unknown as IndicatorDef;
const show = (v: number | null, unit: string) => (v === null ? 'n/a' : unit === 'US$' ? fmtNumber(v, 'usd', 1) : Number(v.toPrecision(4)).toLocaleString('en-US'));
const HEADLINE = ['debt.level', 'cab.level', 'infl.sd15', 'fuelimp.share', 'growth.sd20'];

export function ComparePage() {
  const [sp, setSp] = useSearchParams();
  const sel = (sp.get('c') ?? 'IND,DEU,BRA').toUpperCase().split(',').filter((x) => /^[A-Z]{3}$/.test(x)).slice(0, 6);
  const setSel = (s: string[]) => { const n = new URLSearchParams(sp); s.length ? n.set('c', s.join(',')) : n.delete('c'); setSp(n, { replace: true }); };
  const countries = useCountries(); const series = useSeriesMany(IDS); const trade = useTradeMany(sel); const risk = useRiskModel();
  const names = useMemo(() => Object.fromEntries((countries.data ?? []).map((c) => [c.iso3, c.name])), [countries.data]);
  const agg = useMemo(() => new Set((countries.data ?? []).filter((c) => c.aggregate).map((c) => c.iso3)), [countries.data]);
  const rows = useMemo(() => (series.data && trade.data && sel.length ? buildComparison({ isos: sel, series: series.data, trade: trade.data, aggregates: agg }) : null), [series.data, trade.data, agg, sel.join(',')]); // eslint-disable-line react-hooks/exhaustive-deps

  const norm = useMemo(() => {
    if (!series.data || sel.length < 1) return null;
    const pc = rebase(sel.map((iso) => ({ iso3: iso, pts: (series.data!.gdppc[iso] ?? []) as Point[] })), 1990, 3000);
    const base = commonRealBase(series.data.growth, sel, 10);
    const real = base === null ? null : { base, list: sel.map((iso) => ({ iso3: iso, pts: realGdpIndex(series.data!.growth[iso], base) })) };
    return { pc, real };
  }, [series.data, sel.join(',')]); // eslint-disable-line react-hooks/exhaustive-deps

  const [oil, setOil] = useState(30); const oilOk = Number.isFinite(oil) && oil >= RANGE.o1[0] && oil <= RANGE.o1[1];
  const [scen, setScen] = useState<Record<string, { res?: Result; err?: string }> | null>(null);
  useEffect(() => {
    if (!oilOk || !sel.length) { setScen(null); return; } let live = true; setScen(null);
    Promise.all(sel.map(async (iso) => { try { return [iso, { res: (await scenarioResult('oil', iso, { priceChangePct: oil }, webSource)).res }] as const; } catch (e) { return [iso, { err: (e as Error).message }] as const; } }))
      .then((r) => live && setScen(Object.fromEntries(r)));
    return () => { live = false; };
  }, [sel.join(','), oil, oilOk]); // eslint-disable-line react-hooks/exhaustive-deps

  const csv = () => { if (!rows) return; download('macrovista-comparison.csv', toCsv([['Indicator', 'Value basis', ...sel.flatMap((i) => [`${names[i] ?? i}: value`, `${names[i] ?? i}: year`, `${names[i] ?? i}: rank in selection`, `${names[i] ?? i}: position among reporting economies (0-100)`])], ...rows.map((r) => [r.label, r.basis, ...sel.flatMap((i) => [r.cells[i].value, r.cells[i].year, r.rankInSelection[i] ?? null, r.worldPosition[i]])])])); };
  const ranked = sel.length >= 2;
  const oilRows = useMemo(() => { const first = Object.values(scen ?? {}).find((x) => x.res)?.res; return first ? first.rows.filter((r) => r.origin === 'model').map((r) => r.label) : []; }, [scen]);

  return (
    <div className="space-y-6">
      <header className="settle">
        <h1 className="text-3xl font-semibold tracking-tight">Comparison workspace</h1>
        <p className="prose-note mt-1 max-w-3xl">Put economies side by side on indicators, trade, exposure and one scenario. Every row says what kind of number it is (nominal or real, per person or percent of GDP), because those cannot be compared with each other. Ranks apply only to the countries selected here.</p>
      </header>
      {(countries.error || series.error || trade.error) && <Loading error={countries.error ?? series.error ?? trade.error} what="comparison data" />}
      <Panel title="Countries" sub="Pick up to six." actions={<><Link className="btn-quiet" to={`/reports?type=comparison&countries=${sel.join(',')}`}>Build a report</Link><button type="button" className="btn-quiet" onClick={csv} disabled={!rows}>Download CSV</button></>}>
        <CountryPicker countries={(countries.data ?? []).filter((c) => !c.aggregate)} selected={sel} onChange={setSel} />
        {!ranked && <p role="status" className="mt-2 text-sm text-muted">Select at least two countries to compare. One country shows its own values.</p>}
      </Panel>
      {ranked && <AskAnalyst topic={{ type: 'compare', iso3s: sel }} suggestions={['Which of these countries has the highest per-person income, and in which year?', 'How do growth and inflation differ between them?', 'What should I be careful about when comparing these numbers?']} />}

      <Panel title="Indicators and trade" sub="Latest value with its year. “Rank” orders the selected countries from highest to lowest value and says nothing about better or worse. “Position” is the share of reporting economies with a lower value (0 to 100).">
        {!rows ? <Loading what="indicators" /> : (
          <div className="overflow-x-auto"><table className="w-full"><thead><tr><th className="th">Indicator</th><th className="th">Value basis</th>{sel.map((i) => <th key={i} className="th">{names[i] ?? i}</th>)}</tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id}><td className="td font-medium">{r.label}</td><td className="td text-xs text-muted">{r.basis}</td>
                {sel.map((i) => { const c = r.cells[i]; return <td key={i} className="td align-top">{c.text}{c.why && <span className="block text-xs text-muted">{c.why}</span>}
                  {c.value !== null && <span className="block text-xs text-muted">{ranked && r.rankInSelection[i] ? `rank ${r.rankInSelection[i]} of ${Object.keys(r.rankInSelection).length}` : ''}{r.worldPosition[i] !== null ? `${ranked ? '; ' : ''}position ${r.worldPosition[i]}` : ''}</span>}</td>; })}</tr>))}</tbody></table></div>
        )}
        <p className="mt-3 text-xs text-muted">GDP and trade values are nominal US dollars at current prices; growth is real. Trade is goods only (World Bank WITS). A ratio uses GDP or population from the trade year, or one year earlier if that is missing; the year is shown.</p>
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Normalised: GDP per person (nominal)" sub={norm?.pc.baseYear ? `Index, common base year ${norm.pc.baseYear} = 100. Shows relative change, not levels. Current US dollars.` : undefined}>
          {!norm ? <Loading what="history" /> : norm.pc.baseYear ? <TimeChart ind={IDX} list={norm.pc.out} names={names} from={norm.pc.baseYear} to={2100} height={280} /> : <p className="text-sm text-muted">These countries have no common starting year for GDP per person.</p>}
        </Panel>
        <Panel title="Normalised: real GDP" sub={norm?.real ? `Index, ${norm.real.base} = 100, chained from published annual real growth rates. Constant prices.` : undefined}>
          {!norm ? <Loading what="history" /> : norm.real ? <TimeChart ind={IDX} list={norm.real.list} names={names} from={norm.real.base} to={2100} height={280} /> : <p className="text-sm text-muted">The growth series for these countries do not share an unbroken run of at least ten years, so no real index is drawn.</p>}
        </Panel>
      </div>

      <Panel title="Exposure indicators" sub="Position among reporting economies for five indicators (0 to 100; higher means more exposed by that indicator). No overall score.">
        {risk.error ? <Loading error={risk.error} what="risk data" /> : !risk.model ? <Loading what="risk data" /> : (
          <div className="overflow-x-auto"><table className="w-full"><thead><tr><th className="th">Indicator</th>{sel.map((i) => <th key={i} className="th">{names[i] ?? i}</th>)}</tr></thead>
            <tbody>{HEADLINE.map((id) => { const def = METRICS.find((m) => m.id === id)!; return (
              <tr key={id}><td className="td font-medium">{def.label}</td>{sel.map((i) => { const x = risk.model!.assess(i).categories.flatMap((c) => c.results).find((r) => r.def.id === id); return <td key={i} className="td">{x?.value ? <>{x.value.value.toFixed(def.decimals)}{def.unit === 'pct' ? '%' : ' pp'} <span className="text-xs text-muted">({x.value.basis.slice(0, 40)}){x.percentile !== null ? `, position ${Math.round(x.percentile)}` : ''}</span></> : <span className="text-muted">not reported</span>}</td>; })}</tr>); })}</tbody></table></div>
        )}
        <p className="mt-3 text-xs text-muted">Open the <Link className="underline" to={`/risk?c=${sel.join(',')}`}>Risk monitor</Link> for all 19 indicators, methods and caveats.</p>
      </Panel>

      <Panel title="Scenario: oil price shock" sub="The same simplified calculation for each country. Not a forecast; the other assumptions are the engine’s labelled defaults.">
        <div className="mb-3"><label htmlFor="oilv" className="block text-xs font-medium text-muted">Oil price change (%), allowed {RANGE.o1[0]} to {RANGE.o1[1]}</label>
          <input id="oilv" type="number" className="field w-40" value={Number.isFinite(oil) ? oil : ''} onChange={(e) => setOil(e.target.value === '' ? NaN : Number(e.target.value))} aria-invalid={!oilOk} />
          {!oilOk && <p role="alert" className="mt-1 text-xs text-loss">Enter a value from {RANGE.o1[0]} to {RANGE.o1[1]}.</p>}</div>
        {!oilOk ? null : !scen ? <Loading what="scenario results" /> : (
          <div className="overflow-x-auto"><table className="w-full"><thead><tr><th className="th">Model result</th>{sel.map((i) => <th key={i} className="th">{names[i] ?? i}</th>)}</tr></thead>
            <tbody>{oilRows.map((label) => <tr key={label}><td className="td font-medium">{label}</td>{sel.map((i) => { const r = scen[i]?.res?.rows.find((x) => x.label === label); return <td key={i} className="td">{scen[i]?.err ? <span className="text-xs text-muted">{scen[i].err}</span> : r ? `${show(r.before, r.unit)} to ${show(r.after, r.unit)}${r.unit === 'US$' ? '' : ` ${r.unit}`}` : <span className="text-muted">n/a</span>}</td>; })}</tr>)}
              {!oilRows.length && <tr><td className="td" colSpan={sel.length + 1}>No scenario could be built for these countries.{Object.values(scen).map((x) => x.err).filter(Boolean).join(' ')}</td></tr>}</tbody></table></div>
        )}
        <p className="mt-3 text-xs text-muted">Open the <Link className="underline" to={`/scenarios?c=${sel[0] ?? 'IND'}`}>Scenario engine</Link> to change the assumptions and see the formulas.</p>
      </Panel>
    </div>
  );
}
