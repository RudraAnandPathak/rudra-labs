import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { fmtNumber, purchasingPower, rankAt, referenceYear, toCsv, valueAt } from '../../shared/stats';
import type { Point } from '../../shared/types';
import { TimeChart } from '../components/Charts';
import { CountryPicker, Loading, Panel, SourceLine } from '../components/ui';
import { download, indicatorById, MAX_COMPARE, useCountries, useMeta, useSeriesMany } from '../lib/data';

const DEFAULT_C = ['IND', 'USA', 'GBR', 'JPN'];

export function InflationPage() {
  const [sp, setSp] = useSearchParams();
  const sel = (sp.get('c') ?? DEFAULT_C.join(',')).split(',').filter((x) => /^[A-Z]{3}$/.test(x)).slice(0, MAX_COMPARE);
  const countries = useCountries();
  const meta = useMeta();
  const data = useSeriesMany(['inflation', 'cpi', 'deflator', 'gdp']);
  const inf = indicatorById('inflation')!, cpiDef = indicatorById('cpi')!, defl = indicatorById('deflator')!;
  const names = useMemo(() => Object.fromEntries((countries.data ?? []).map((c) => [c.iso3, c.name])), [countries.data]);
  const agg = useMemo(() => new Set((countries.data ?? []).filter((c) => c.aggregate).map((c) => c.iso3)), [countries.data]);
  const setC = (s: string[]) => { const n = new URLSearchParams(sp); n.set('c', s.join(',')); setSp(n, { replace: true }); };

  const ranks = useMemo(() => {
    if (!data.data) return null;
    const y = referenceYear(data.data.inflation, agg, 100);
    if (y === null) return null;
    const gy = referenceYear(data.data.gdp, agg, 150)!;
    const only = new Set(Object.entries(data.data.gdp).filter(([i, p]) => !agg.has(i) && (valueAt(p, gy) ?? 0) >= 1e10).map(([i]) => i));
    return { y, high: rankAt(data.data.inflation, y, { only, dir: 'desc', n: 10 }), low: rankAt(data.data.inflation, y, { only, dir: 'asc', n: 10 }) };
  }, [data.data, agg]);

  // ---- purchasing power tool ----
  const [pc, setPc] = useState('IND');
  const [amount, setAmount] = useState('1000');
  const [fromY, setFromY] = useState(2000);
  const [toY, setToY] = useState(2020);
  const cpi = (data.data?.cpi?.[pc] ?? []) as Point[];
  const minY = cpi[0]?.[0], maxY = cpi[cpi.length - 1]?.[0];
  const amt = Number(amount);
  const pp = cpi.length && Number.isFinite(amt) && amt > 0 ? purchasingPower(cpi, fromY, toY, amt) : null;
  const path = pp ? cpi.filter(([y]) => y >= fromY && y <= toY).map(([y, v]): Point => [y, amt * (pp.cpiFrom / v)]) : [];
  const ppDef = { ...cpiDef, id: 'pp', label: 'Value of the amount in constant prices', unit: 'local currency, prices of the start year', kind: 'index' as const, decimals: 0 };
  const nameOf = (i: string) => names[i] ?? i;

  function exportCsv() {
    const rows = new Map<number, Record<string, number>>();
    for (const iso of sel) for (const [y, v] of (data.data?.inflation[iso] ?? [])) { const r = rows.get(y) ?? {}; r[iso] = v; rows.set(y, r); }
    const years = [...rows.keys()].sort((a, b) => a - b);
    download('macrovista-inflation.csv', toCsv([['year', ...sel.map(nameOf)], ...years.map((y) => [y, ...sel.map((i) => rows.get(y)![i] ?? null)])]));
  }

  const list = sel.map((iso3) => ({ iso3, pts: (data.data?.inflation[iso3] ?? []) as Point[] })).filter((s) => s.pts.length);
  const missing = sel.filter((i) => !(data.data?.inflation[i]?.length)).map(nameOf);
  const dc = (data.data?.deflator?.[pc] ?? []) as Point[];
  const ic = (data.data?.inflation?.[pc] ?? []) as Point[];

  if (data.error) return <Loading error={data.error} what="inflation data" />;
  return (
    <div className="space-y-6">
      <header><h1 className="text-3xl font-semibold tracking-tight">Inflation</h1><p className="prose-note mt-1">Inflation is the rate at which prices rise. These pages use the World Bank’s annual consumer-price series. Food, energy and core inflation are not part of this series (see the note at the bottom).</p></header>

      <Panel title="Inflation compared" sub="Annual change in consumer prices, %" actions={<button type="button" className="btn-quiet" onClick={exportCsv} disabled={!list.length}>Download CSV</button>}>
        {!data.data || !countries.data ? <Loading what="inflation data" /> : (
          <div className="space-y-3">
            <CountryPicker countries={countries.data.filter((c) => !c.aggregate)} selected={sel} onChange={setC} />
            {list.length ? <TimeChart ind={inf} list={list} names={names} from={1990} to={ranks?.y ?? 2025} /> : <p className="text-sm text-muted">Select at least one country with data.</p>}
            {missing.length > 0 && <p className="rounded border border-amber/40 bg-amber/5 px-3 py-2 text-sm">No consumer-price inflation series for: {missing.join(', ')}.</p>}
            <p className="text-xs text-muted">Chart starts in 1990. Download the CSV for the full series. Very high values in the data usually reflect crises or currency collapses, not typical conditions.</p>
            <SourceLine ind={inf} meta={meta.data?.inflation} />
          </div>
        )}
      </Panel>

      <Panel title={`Highest and lowest inflation, ${ranks?.y ?? '…'}`} sub="Economies with GDP of at least $10 billion, all in the same year. Small economies are left out because their price series swing more.">
        {!ranks || !countries.data ? <Loading what="rankings" /> : (
          <div className="grid gap-6 md:grid-cols-2">
            {([['Highest', ranks.high], ['Lowest (including falling prices)', ranks.low]] as const).map(([t, rows]) => (
              <div key={t}><h3 className="text-sm font-semibold">{t}</h3>
                <ol className="mt-2 space-y-1">{rows.map((r) => <li key={r.iso3} className="flex justify-between gap-3 text-sm"><Link className="text-cobalt-deep hover:underline" to={`/country/${r.iso3}`}>{nameOf(r.iso3)}</Link><span className="font-semibold">{fmtNumber(r.value, 'pct', 1)}</span></li>)}</ol></div>
            ))}
          </div>
        )}
        <p className="mt-3 text-xs text-muted">The rankings state what the source reports. They do not rank which country is managing prices “better”.</p>
      </Panel>

      <Panel title="Purchasing-power calculator" sub="How much a sum of money loses (or keeps) when prices rise, using the actual consumer price index.">
        {!data.data || !countries.data ? <Loading what="price index" /> : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-end gap-3">
              <div><label className="block text-xs font-medium text-muted" htmlFor="ppc">Country</label>
                <select id="ppc" className="field" value={pc} onChange={(e) => { const next = e.target.value; const c = (data.data!.cpi[next] ?? []) as Point[]; setPc(next); if (c.length) { setFromY((y) => Math.max(c[0][0], Math.min(y, c[c.length - 1][0] - 1))); setToY((y) => Math.min(c[c.length - 1][0], Math.max(y, c[0][0] + 1))); } }}>
                  {countries.data.filter((c) => !c.aggregate && data.data!.cpi[c.iso3]?.length).map((c) => <option key={c.iso3} value={c.iso3}>{c.name}</option>)}</select></div>
              <div><label className="block text-xs font-medium text-muted" htmlFor="ppa">Amount (local currency)</label><input id="ppa" className="field w-32" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
              <div><label className="block text-xs font-medium text-muted" htmlFor="ppf">From year</label><input id="ppf" type="number" className="field w-24" min={minY} max={maxY} value={fromY} onChange={(e) => setFromY(Number(e.target.value))} /></div>
              <div><label className="block text-xs font-medium text-muted" htmlFor="ppt">To year</label><input id="ppt" type="number" className="field w-24" min={minY} max={maxY} value={toY} onChange={(e) => setToY(Number(e.target.value))} /></div>
            </div>
            {minY !== undefined && <p className="text-xs text-muted">Price index available for {nameOf(pc)}: {minY}–{maxY}. Years outside this range, or missing within it, are not estimated.</p>}
            {fromY >= toY ? <p role="alert" className="text-sm text-loss">Choose a start year that is earlier than the end year.</p>
              : !(amt > 0) ? <p role="alert" className="text-sm text-loss">Enter an amount greater than zero.</p>
              : !pp ? <p role="alert" className="text-sm text-loss">The source has no price-index value for {fromY} or {toY} for {nameOf(pc)}.</p>
              : (
                <div className="space-y-3" aria-live="polite">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded border border-rule bg-panel/70 p-3"><div className="text-xs text-muted">What cost {fmtNumber(amt, 'count', 0)} in {fromY} costs in {toY}</div><div className="text-2xl font-semibold">{pp.equivalentCost.toLocaleString('en-US', { maximumFractionDigits: 0 })}</div></div>
                    <div className="rounded border border-rule bg-panel/70 p-3"><div className="text-xs text-muted">{fmtNumber(amt, 'count', 0)} from {fromY} buys, in {toY} terms</div><div className="text-2xl font-semibold">{pp.remainingValue.toLocaleString('en-US', { maximumFractionDigits: 0 })}</div></div>
                  </div>
                  <p className="prose-note">Prices in {nameOf(pc)} rose {pp.cumulativePricePct.toFixed(1)}% between {fromY} and {toY}{pp.annualisedPct !== null ? `, about ${pp.annualisedPct.toFixed(1)}% a year compounded` : ''}. Calculation: {amt.toLocaleString('en-US')} × {pp.cpiTo.toFixed(2)} ÷ {pp.cpiFrom.toFixed(2)}, using the consumer price index values for {toY} and {fromY} (2010 = 100).</p>
                  {path.length > 1 && <TimeChart ind={ppDef} list={[{ iso3: pc, pts: path }]} names={{ [pc]: `${amt.toLocaleString('en-US')} in ${fromY}, in constant prices` }} from={fromY} to={toY} height={240} />}
                  <p className="rounded border border-rule bg-ground px-3 py-2 text-sm">This adjusts for the average rise in consumer prices only. It does not show living standards: incomes, the goods people buy, quality changes and exchange rates all matter, and the price index is an average, not your own spending.</p>
                </div>
              )}
            <SourceLine ind={cpiDef} meta={meta.data?.cpi} />
          </div>
        )}
      </Panel>

      <Panel title="Two ways to measure prices" sub={`${nameOf(pc)}, annual %`}>
        {ic.length && dc.length ? <><TimeChart ind={inf} list={[{ iso3: 'c', pts: ic }, { iso3: 'd', pts: dc }]} names={{ c: `${inf.label}`, d: defl.label }} from={Math.max(ic[0][0], dc[0][0], 1990)} to={Math.min(ic[ic.length - 1][0], dc[dc.length - 1][0])} height={260} />
          <p className="prose-note mt-2">Consumer prices track a household basket. The GDP deflator tracks everything the economy produces, including exports and investment goods, so the two can differ, especially when import or commodity prices move.</p><SourceLine ind={defl} meta={meta.data?.deflator} /></> : <p className="text-sm">One of the two price series is missing for {nameOf(pc)}.</p>}
      </Panel>

      <Panel title="Not included in this version">
        <p className="prose-note">Food inflation, energy inflation and core inflation are not in the World Bank annual series used here. Showing them needs another official source (for example IMF or national statistical agencies), and they will be added only with their own source attribution. Nothing on this page is a substitute for them.</p>
      </Panel>
    </div>
  );
}
