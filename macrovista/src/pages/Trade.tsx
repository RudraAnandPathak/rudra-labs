import { reducedMotion } from '../components/motion';
import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { balanceAt, bilateralWith, FLOW_LABEL, formatUsdThousand, hhi, partnerBreakdown, partnerYears, PRODUCT_GROUPS, productBreakdown, topShare, tradeGrowthPct, totalAt, type Flow, type TradeFile } from '../../shared/trade';
import { toCsv } from '../../shared/stats';
import { Loading, Panel, Stat } from '../components/ui';
import { AskAnalyst } from '../components/Analyst';
import { ModuleLinks } from '../components/ModuleLinks';
import { download, PALETTE, TIP, useCountries } from '../lib/data';
import { useTrade, useTradeIndex, type TradeIndex } from '../lib/trade';
import { GlobeExplorer } from '../components/GlobeExplorer';

export function TradeSource({ idx }: { idx?: TradeIndex | null }) {
  return (
    <p className="mt-3 text-xs leading-5 text-muted">
      Source: World Bank, World Integrated Trade Solution (WITS), TradeStats, data from UN Comtrade (UNSD) · <a className="text-cobalt underline underline-offset-2" href="https://wits.worldbank.org/" target="_blank" rel="noopener noreferrer">wits.worldbank.org</a> · annual, merchandise goods only, US$ thousand at current prices, as reported by the country named{idx && <> · WITS response prepared {idx.prepared?.slice(0, 10) ?? 'n/a'}, downloaded {idx.fetchedAt.slice(0, 10)}</>}.
    </p>
  );
}
const axis = (v: number) => { const u = v * 1000, a = Math.abs(u); return a >= 1e12 ? `${(u / 1e12).toFixed(1)}T` : a >= 1e9 ? `${(u / 1e9).toFixed(0)}B` : a >= 1e6 ? `${(u / 1e6).toFixed(0)}M` : `${u}`; };
const tip = TIP;

export function PartnerTable({ f, flow, year, names, onPick, n = 10 }: { f: TradeFile; flow: Flow; year: number; names: Record<string, string>; onPick?: (iso: string) => void; n?: number }) {
  const b = partnerBreakdown(f, flow, year);
  if (!b) return <p className="text-sm text-muted">No partner breakdown for {year}. Partner detail is stored for {partnerYears(f).join(', ')}.</p>;
  const top = b.rows.slice(0, n);
  const h = hhi(b.rows);
  return (
    <div>
      <div className="overflow-x-auto"><table className="w-full"><thead><tr><th className="th">Partner</th><th className="th text-right">{FLOW_LABEL[flow]}, {year}</th><th className="th text-right">Share of total</th></tr></thead>
        <tbody>{top.map((r) => <tr key={r.iso3}><td className="td">{onPick ? <button type="button" className="text-cobalt-deep hover:underline" onClick={() => onPick(r.iso3)}>{names[r.iso3] ?? r.iso3}</button> : names[r.iso3] ?? r.iso3}</td><td className="td text-right">{formatUsdThousand(r.value)}</td><td className="td text-right">{(r.share * 100).toFixed(1)}%</td></tr>)}
          {b.unattributed !== null && <tr><td className="td text-muted">Other, unspecified and not attributed to a country</td><td className="td text-right text-muted">{formatUsdThousand(b.unattributed)}</td><td className="td text-right text-muted">{b.total ? ((b.unattributed / b.total) * 100).toFixed(1) : '–'}%</td></tr>}</tbody></table></div>
      <p className="mt-2 text-xs text-muted">Top 5 partners: {(topShare(b.rows, 5) * 100).toFixed(0)}% of the total.{h !== null && <> Concentration index (HHI over attributed partners): {Math.round(h).toLocaleString()} of 10,000. Higher means trade is concentrated in fewer partners.</>}</p>
    </div>
  );
}

export function TradeCharts({ f, year }: { f: TradeFile; year: number }) {
  const rows = useMemo(() => {
    const m = new Map<number, { year: number; X?: number; M?: number; B?: number }>();
    for (const [y, v] of f.totals.X) m.set(y, { ...(m.get(y) ?? { year: y }), X: v });
    for (const [y, v] of f.totals.M) m.set(y, { ...(m.get(y) ?? { year: y }), M: v });
    for (const r of m.values()) if (r.X !== undefined && r.M !== undefined) r.B = r.X - r.M;
    return [...m.values()].sort((a, b) => a.year - b.year);
  }, [f]);
  const prods = (['X', 'M'] as Flow[]).map((fl) => ({ fl, b: productBreakdown(f, fl, year) }));
  return (
    <div className="space-y-6">
      <div role="img" aria-label="Exports and imports over time" style={{ height: 300 }}>
        <ResponsiveContainer width="100%" height="100%"><LineChart data={rows} margin={{ top: 8, right: 16, bottom: 4, left: 4 }}>
          <CartesianGrid stroke="#1b2a47" vertical={false} /><XAxis dataKey="year" tick={{ fontSize: 12, fill: '#a0adc6' }} tickLine={false} />
          <YAxis tick={{ fontSize: 12, fill: '#a0adc6' }} tickLine={false} axisLine={false} width={56} tickFormatter={axis} />
          <Tooltip formatter={(v: number, k: string) => [formatUsdThousand(v), k === 'X' ? 'Exports' : k === 'M' ? 'Imports' : 'Balance']} labelFormatter={(y) => `Year ${y}`} contentStyle={tip} />
          <Legend formatter={(k: string) => (k === 'X' ? 'Exports' : k === 'M' ? 'Imports' : 'Balance')} wrapperStyle={{ fontSize: 13 }} />
          <Line type="linear" dataKey="X" stroke={PALETTE[0]} strokeWidth={2} dot={false} isAnimationActive={!reducedMotion()} animationDuration={700} />
          <Line type="linear" dataKey="M" stroke={PALETTE[1]} strokeWidth={2} dot={false} isAnimationActive={!reducedMotion()} animationDuration={700} />
          <Line type="linear" dataKey="B" stroke={PALETTE[2]} strokeWidth={1.5} strokeDasharray="4 3" dot={false} isAnimationActive={!reducedMotion()} animationDuration={700} />
        </LineChart></ResponsiveContainer>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        {prods.map(({ fl, b }) => (
          <div key={fl}>
            <h3 className="text-sm font-semibold">{FLOW_LABEL[fl]} by product group, {year}</h3>
            {!b ? <p className="mt-2 text-sm text-muted">No product breakdown for {year}.</p> : (
              <>
                <div role="img" aria-label={`${FLOW_LABEL[fl]} by product group`} style={{ height: Math.max(160, Math.min(8, b.rows.length) * 34) }}>
                  <ResponsiveContainer width="100%" height="100%"><BarChart data={b.rows.slice(0, 8)} layout="vertical" margin={{ top: 4, right: 16, bottom: 4, left: 4 }}>
                    <CartesianGrid stroke="#1b2a47" horizontal={false} /><XAxis type="number" tick={{ fontSize: 12, fill: '#a0adc6' }} tickFormatter={axis} />
                    <YAxis type="category" dataKey="label" width={170} tick={{ fontSize: 11, fill: '#e8edf7' }} tickLine={false} />
                    <Tooltip formatter={(v: number) => formatUsdThousand(v)} contentStyle={tip} />
                    <Bar dataKey="value" isAnimationActive={!reducedMotion()} animationDuration={700}>{b.rows.slice(0, 8).map((r, i) => <Cell key={r.code} fill={PALETTE[fl === 'X' ? 0 : 1]} fillOpacity={1 - i * 0.07} />)}</Bar>
                  </BarChart></ResponsiveContainer>
                </div>
                <p className="text-xs text-muted">Largest group: {b.rows[0].label} ({(b.rows[0].share * 100).toFixed(0)}% of {FLOW_LABEL[fl].toLowerCase()}).{b.unclassified !== null && Math.abs(b.unclassified) > 0.005 * (b.total ?? 1) && <> Not classified into these groups: {formatUsdThousand(b.unclassified)}.</>}</p>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function TradeExplorer() {
  const [sp, setSp] = useSearchParams();
  const iso = (sp.get('c') ?? 'IND').toUpperCase();
  const partnerIso = (sp.get('p') ?? '').toUpperCase();
  const flow: Flow = sp.get('f') === 'M' ? 'M' : 'X';
  const countries = useCountries(); const idx = useTradeIndex(); const t = useTrade(/^[A-Z]{3}$/.test(iso) ? iso : null);
  const pt = useTrade(/^[A-Z]{3}$/.test(partnerIso) ? partnerIso : null);
  const set = (k: string, v: string) => { const n = new URLSearchParams(sp); if (v) n.set(k, v); else n.delete(k); setSp(n, { replace: true }); };
  const names = useMemo(() => ({ ...(idx.data?.partnerNames ?? {}), ...Object.fromEntries((countries.data ?? []).map((c) => [c.iso3, c.name])) }), [idx.data, countries.data]);
  const available = useMemo(() => (countries.data ?? []).filter((c) => !c.aggregate && idx.data?.reporters[c.iso3]?.available), [countries.data, idx.data]);

  const f = t.data;
  const year = Number(sp.get('y')) || f?.latestYear || 0;
  const pYears = f ? partnerYears(f) : [];
  const useYear = pYears.includes(year) ? year : pYears.at(-1) ?? year;
  const bl = f && partnerIso ? bilateralWith(f, partnerIso, pt.data ?? null, useYear) : null;

  function exportCsv() {
    if (!f) return;
    const years = [...new Set([...f.totals.X, ...f.totals.M].map((p) => p[0]))].sort((a, b) => a - b);
    download(`macrovista-trade-${f.iso3}.csv`, toCsv([['year', 'exports_usd_thousand', 'imports_usd_thousand', 'balance_usd_thousand'], ...years.map((y) => [y, totalAt(f, 'X', y), totalAt(f, 'M', y), balanceAt(f, y)])]));
  }
  function exportPartners() {
    if (!f) return;
    const rows: (string | number | null)[][] = [['year', 'flow', 'partner_iso3', 'partner', 'value_usd_thousand', 'share_of_total']];
    for (const y of pYears) for (const fl of ['X', 'M'] as Flow[]) for (const r of partnerBreakdown(f, fl, y)?.rows ?? []) rows.push([y, FLOW_LABEL[fl], r.iso3, names[r.iso3] ?? r.iso3, r.value, Number(r.share.toFixed(5))]);
    download(`macrovista-trade-partners-${f.iso3}.csv`, toCsv(rows));
  }

  if (countries.error || idx.error) return <Loading error={countries.error ?? idx.error} what="trade data" />;
  return (
    <div className="space-y-6">
      <header><h1 className="text-3xl font-semibold tracking-tight">Trade explorer</h1><p className="prose-note mt-1">Goods exports and imports, main partners and product groups for one country. Values are what the country itself reported to the United Nations, in US dollars at current prices. Services are not included.</p></header>
      {iso && <ModuleLinks iso={iso} name={names[iso] ?? iso} skip="trade" />}
      <AskAnalyst topic={f ? { type: 'trade', iso3: iso, partner: /^[A-Z]{3}$/.test(partnerIso) ? partnerIso : undefined } : null} suggestions={['Who are the main trading partners?', 'How concentrated is trade, and what does that mean?', 'Is there a difference between the two countries’ reported figures?']} />
      <Panel>
        <div className="flex flex-wrap items-end gap-4">
          <div><label className="block text-xs font-medium text-muted" htmlFor="tc">Country</label>
            <select id="tc" className="field" value={iso} onChange={(e) => { const n = new URLSearchParams(sp); n.set('c', e.target.value); n.delete('p'); n.delete('y'); setSp(n, { replace: true }); }}>
              {!available.length && <option value={iso}>{iso}</option>}
              {available.map((c) => <option key={c.iso3} value={c.iso3}>{c.name}</option>)}</select></div>
          <div><label className="block text-xs font-medium text-muted" htmlFor="tf">Flow</label>
            <select id="tf" className="field" value={flow} onChange={(e) => set('f', e.target.value)}><option value="X">Exports (who buys)</option><option value="M">Imports (who sells)</option></select></div>
          <div><label className="block text-xs font-medium text-muted" htmlFor="ty">Year</label>
            <select id="ty" className="field" value={useYear} onChange={(e) => set('y', e.target.value)}>{pYears.map((y) => <option key={y} value={y}>{y}{y === f?.latestYear ? ' (latest)' : ''}</option>)}</select></div>
          <div className="flex gap-2"><button type="button" className="btn-quiet" onClick={exportCsv} disabled={!f}>Download totals CSV</button><button type="button" className="btn-quiet" onClick={exportPartners} disabled={!f}>Download partners CSV</button></div>
        </div>
      </Panel>
      <Panel title="Global trade network" sub="Arcs join the selected country to its largest reported goods-trade partners: blue for exports, amber for imports. Select a country on the globe to switch.">
        <GlobeExplorer iso={/^[A-Z]{3}$/.test(iso) ? iso : 'IND'} onIso={(i) => { const n = new URLSearchParams(sp); n.set('c', i); n.delete('p'); n.delete('y'); setSp(n, { replace: true }); }} />
      </Panel>
      {t.error ? <Panel><p role="alert" className="text-sm text-loss">No trade data is available for {names[iso] ?? iso}: {t.error}. Nothing is shown in its place.</p></Panel> : !f ? <Loading what="trade data" /> : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label={`Exports, ${f.latestYear}`} value={formatUsdThousand(totalAt(f, 'X', f.latestYear) ?? 0)} note="goods, as reported" />
            <Stat label={`Imports, ${f.latestYear}`} value={formatUsdThousand(totalAt(f, 'M', f.latestYear) ?? 0)} note="goods, as reported" />
            <Stat label="Goods trade balance" value={balanceAt(f, f.latestYear) === null ? 'not available' : formatUsdThousand(balanceAt(f, f.latestYear)!)} note={`${f.latestYear}; exports minus imports`} />
            <Stat label="Export growth, last 10 years" value={tradeGrowthPct(f, 'X', f.latestYear - 10, f.latestYear) === null ? 'not available' : `${tradeGrowthPct(f, 'X', f.latestYear - 10, f.latestYear)!.toFixed(1)}% a year`} note={`${f.latestYear - 10}–${f.latestYear}, current US$`} />
          </div>
          <Panel title={`${FLOW_LABEL[flow]}: main partners in ${useYear}`} sub="Click a partner to look at the trade between the two countries.">
            <PartnerTable f={f} flow={flow} year={useYear} names={names} onPick={(p) => set('p', p)} />
            <TradeSource idx={idx.data} />
          </Panel>
          {bl && (
            <Panel title={`${names[iso] ?? iso} and ${names[partnerIso] ?? partnerIso}, ${bl.year}`} actions={<><Link className="btn-quiet" to={`/network?c=${iso}&p=${partnerIso}`}>Open in relationship map</Link><button type="button" className="btn-quiet" onClick={() => set('p', '')}>Close</button></>}>
              <div className="grid gap-3 sm:grid-cols-3">
                <Stat label={`${names[iso] ?? iso} exports to ${names[partnerIso] ?? partnerIso}`} value={bl.reportedByA.exportsToB === null ? 'n/a' : formatUsdThousand(bl.reportedByA.exportsToB)} note="reported by the exporter" />
                <Stat label={`${names[iso] ?? iso} imports from ${names[partnerIso] ?? partnerIso}`} value={bl.reportedByA.importsFromB === null ? 'n/a' : formatUsdThousand(bl.reportedByA.importsFromB)} note="reported by the importer" />
                <Stat label="Bilateral goods balance" value={bl.reportedByA.balance === null ? 'n/a' : formatUsdThousand(bl.reportedByA.balance)} note="as reported by the first country" />
              </div>
              {bl.reportedByB ? (
                <p className="prose-note mt-3">The partner reports its own side too: it records imports of {formatUsdThousand(bl.reportedByB.importsFromA)} from {names[iso] ?? iso} and exports of {formatUsdThousand(bl.reportedByB.exportsToA)} to it. The two sides rarely match exactly because of shipping and insurance valuation, timing, re-exports and classification.{bl.mirrorRatioAtoB !== null && <> Reported exports are {(bl.mirrorRatioAtoB * 100).toFixed(0)}% of what the partner records as imports.</>}</p>
              ) : pt.error ? <p className="prose-note mt-3">The partner’s own trade report is not available in this dataset, so only the figures reported by {names[iso] ?? iso} are shown.</p> : <Loading what="the partner's report" />}
              <TradeSource idx={idx.data} />
            </Panel>
          )}
          <Panel title="History and product mix" sub={`Totals ${f.firstYear}–${f.latestYear}; product groups for ${useYear}`}>
            <TradeCharts f={f} year={useYear} />
            <p className="prose-note mt-3">Product groups are the 16 World Bank WITS groups built from HS 2-digit chapters. “Fuels” combines crude oil, refined products, gas and coal. Splitting crude from refined petroleum, or electronics from other machinery, needs finer product codes that this version does not hold.</p>
            <TradeSource idx={idx.data} />
          </Panel>
          <p className="text-xs text-muted">Product groups available: {PRODUCT_GROUPS.map((g) => g.label).join('; ')}.</p>
        </>
      )}
    </div>
  );
}

/** Compact trade summary for a country profile. Shows a limitation message instead of guesses when the country has no trade file. */
export function TradeProfileCard({ iso, name }: { iso: string; name: string }) {
  const t = useTrade(iso); const idx = useTradeIndex(); const countries = useCountries();
  const names = useMemo(() => ({ ...(idx.data?.partnerNames ?? {}), ...Object.fromEntries((countries.data ?? []).map((c) => [c.iso3, c.name])) }), [idx.data, countries.data]);
  if (t.error) return <p className="prose-note">No merchandise trade data for {name} is available in this version of the dataset ({t.error}). Partners and product groups are not estimated.</p>;
  const f = t.data;
  if (!f) return <Loading what="trade data" />;
  const y = f.latestYear, py = partnerYears(f).at(-1)!;
  const pb = (fl: Flow) => partnerBreakdown(f, fl, py)?.rows.slice(0, 5) ?? [];
  const prb = (fl: Flow) => productBreakdown(f, fl, y)?.rows.slice(0, 3) ?? [];
  const bal = balanceAt(f, y);
  return (
    <div className="space-y-4">
      <p className="prose-note">Goods trade in {y}: exports {formatUsdThousand(totalAt(f, 'X', y) ?? 0)}, imports {formatUsdThousand(totalAt(f, 'M', y) ?? 0)}{bal === null ? '' : `, balance ${formatUsdThousand(bal)}`}.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        {(['X', 'M'] as Flow[]).map((fl) => (
          <div key={fl}>
            <h3 className="text-sm font-semibold">{fl === 'X' ? 'Main export destinations' : 'Main import origins'}</h3>
            <ol className="mt-1 space-y-0.5 text-sm">{pb(fl).map((r) => <li key={r.iso3} className="flex justify-between gap-2"><span>{names[r.iso3] ?? r.iso3}</span><span className="text-muted">{(r.share * 100).toFixed(1)}%</span></li>)}</ol>
            <h3 className="mt-3 text-sm font-semibold">{fl === 'X' ? 'Main export groups' : 'Main import groups'}</h3>
            <ol className="mt-1 space-y-0.5 text-sm">{prb(fl).map((r) => <li key={r.code} className="flex justify-between gap-2"><span>{r.label}</span><span className="text-muted">{(r.share * 100).toFixed(1)}%</span></li>)}</ol>
          </div>
        ))}
      </div>
      <p className="text-xs text-muted">Partner shares use {py}; product shares use {y}. Shares are of the country’s own reported world total.</p>
      <div className="flex flex-wrap gap-2"><Link className="btn" to={`/trade?c=${iso}`}>Open trade explorer</Link><Link className="btn-quiet" to={`/network?c=${iso}`}>Open relationship map</Link></div>
      <TradeSource idx={idx.data} />
    </div>
  );
}
