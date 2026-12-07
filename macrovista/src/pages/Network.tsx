import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { bilateralWith, egoNetwork, formatUsdThousand, hhi, partnerBreakdown, partnerYears, totalAt } from '../../shared/trade';
import { toCsv } from '../../shared/stats';
import { Loading, Panel, Stat } from '../components/ui';
import { download, useCountries } from '../lib/data';
import { layoutEgo } from '../lib/layout';
import { useTrade, useTradeIndex } from '../lib/trade';
import { TradeSource } from './Trade';

const W = 820, H = 560;

export function NetworkPage() {
  const [sp, setSp] = useSearchParams();
  const iso = (sp.get('c') ?? 'IND').toUpperCase();
  const sel = (sp.get('p') ?? '').toUpperCase();
  const topN = [8, 12, 16, 24].includes(Number(sp.get('n'))) ? Number(sp.get('n')) : 12;
  const countries = useCountries(); const idx = useTradeIndex();
  const t = useTrade(/^[A-Z]{3}$/.test(iso) ? iso : null); const pt = useTrade(/^[A-Z]{3}$/.test(sel) ? sel : null);
  const set = (o: Record<string, string>) => { const n = new URLSearchParams(sp); for (const [k, v] of Object.entries(o)) v ? n.set(k, v) : n.delete(k); setSp(n, { replace: true }); };
  const names = useMemo(() => ({ ...(idx.data?.partnerNames ?? {}), ...Object.fromEntries((countries.data ?? []).map((c) => [c.iso3, c.name])) }), [idx.data, countries.data]);
  const available = useMemo(() => (countries.data ?? []).filter((c) => !c.aggregate && idx.data?.reporters[c.iso3]?.available), [countries.data, idx.data]);
  const f = t.data;
  const year = f ? partnerYears(f).at(-1)! : 0;
  const net = useMemo(() => (f ? egoNetwork(f, year, topN) : null), [f, year, topN]);
  const nodes = useMemo(() => (net && f ? layoutEgo(net.nodes.map((n) => n.id), net.nodes.map((n) => n.value), f.iso3, W, H) : []), [net, f]);
  const pos = new Map(nodes.map((n) => [n.id, n]));
  const maxLink = Math.max(...(net?.links.map((l) => l.total) ?? [1]), 1);
  const bl = f && sel ? bilateralWith(f, sel, pt.data ?? null, year) : null;
  const xb = f ? partnerBreakdown(f, 'X', year) : null, mb = f ? partnerBreakdown(f, 'M', year) : null;
  const nm = (i: string) => names[i] ?? i;

  function exportCsv() {
    if (!net || !f) return;
    download(`macrovista-network-${f.iso3}-${year}.csv`, toCsv([['country', 'partner_iso3', 'partner', 'year', 'exports_usd_thousand', 'imports_usd_thousand', 'share_of_total_goods_trade'], ...net.nodes.map((n) => [f.iso3, n.id, nm(n.id), year, n.exports, n.imports, Number(n.share.toFixed(5))])]));
  }
  if (countries.error || idx.error) return <Loading error={countries.error ?? idx.error} what="trade data" />;
  return (
    <div className="space-y-6">
      <header><h1 className="text-3xl font-semibold tracking-tight">Relationship map</h1><p className="prose-note mt-1">Pick a country to see its largest goods-trade partners. Every line is a reported trade value; line width shows exports plus imports. Select a partner to see the underlying figures, or re-centre the map on it.</p></header>
      <Panel>
        <div className="flex flex-wrap items-end gap-4">
          <div><label className="block text-xs font-medium text-muted" htmlFor="nc">Centre country</label>
            <select id="nc" className="field" value={iso} onChange={(e) => set({ c: e.target.value, p: '' })}>{!available.length && <option value={iso}>{iso}</option>}{available.map((c) => <option key={c.iso3} value={c.iso3}>{c.name}</option>)}</select></div>
          <div><label className="block text-xs font-medium text-muted" htmlFor="nn">Partners shown</label>
            <select id="nn" className="field" value={topN} onChange={(e) => set({ n: e.target.value })}>{[8, 12, 16, 24].map((n) => <option key={n} value={n}>{n}</option>)}</select></div>
          <button type="button" className="btn-quiet" onClick={exportCsv} disabled={!net}>Download CSV</button>
        </div>
      </Panel>
      {t.error ? <Panel><p role="alert" className="text-sm text-loss">No trade data is available for {nm(iso)}: {t.error}. No connections are drawn.</p></Panel> : !f || !net ? <Loading what="trade network" /> : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <Panel title={`${nm(iso)}: top ${net.nodes.length} partners, ${year}`} sub="Blue lines: exports exceed imports with that partner. Amber: imports exceed exports.">
            <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="group" aria-label={`Trade relationship map for ${nm(iso)}`}>
              {net.links.map((l) => { const a = pos.get(l.source), b = pos.get(l.target); if (!a || !b) return null;
                return <line key={l.target} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={l.exports >= l.imports ? '#38d3f5' : '#f5b544'} strokeOpacity={sel && sel !== l.target ? 0.25 : 0.7} strokeWidth={1 + 9 * (l.total / maxLink)} />; })}
              {nodes.map((n) => { const isC = n.center; const sel_ = n.id === sel; const nn = net.nodes.find((x) => x.id === n.id);
                return (
                  <g key={n.id} transform={`translate(${n.x},${n.y})`} tabIndex={isC ? -1 : 0} role={isC ? 'img' : 'button'} aria-label={isC ? `${nm(n.id)}, centre` : `${nm(n.id)}: ${nn ? `${(nn.share * 100).toFixed(1)}% of ${nm(iso)}'s goods trade` : ''}. Select to see details`} aria-pressed={isC ? undefined : sel_}
                    className={isC ? '' : 'cursor-pointer outline-none focus-visible:[&>circle]:stroke-[3px]'} onClick={() => !isC && set({ p: sel_ ? '' : n.id })} onKeyDown={(e) => { if (!isC && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); set({ p: sel_ ? '' : n.id }); } }}>
                    <circle r={n.r} fill={isC ? '#0e7490' : sel_ ? '#1e3a8a' : '#14233f'} stroke={sel_ ? '#f5b544' : '#38d3f5'} strokeWidth={sel_ ? 3 : 1.5} />
                    <text y={isC ? 4 : n.r + 13} textAnchor="middle" fontSize={isC ? 15 : 14} fill="#e8edf7" fontWeight={isC ? 600 : 400} style={{ pointerEvents: 'none' }}>{isC ? n.id : nm(n.id).length > 18 ? n.id : nm(n.id)}</text>
                  </g>); })}
            </svg>
            <TradeSource idx={idx.data} />
          </Panel>
          <div className="space-y-6">
            <Panel title="Concentration" sub="How dependent is trade on a few partners?">
              <div className="grid gap-3 sm:grid-cols-2">
                <Stat label="Export partners, top 5 share" value={xb ? `${(xb.rows.slice(0, 5).reduce((s, r) => s + r.share, 0) * 100).toFixed(0)}%` : 'n/a'} note={xb && hhi(xb.rows) !== null ? `HHI ${Math.round(hhi(xb.rows)!).toLocaleString()}` : ''} />
                <Stat label="Import partners, top 5 share" value={mb ? `${(mb.rows.slice(0, 5).reduce((s, r) => s + r.share, 0) * 100).toFixed(0)}%` : 'n/a'} note={mb && hhi(mb.rows) !== null ? `HHI ${Math.round(hhi(mb.rows)!).toLocaleString()}` : ''} />
              </div>
              <p className="mt-2 text-xs text-muted">Goods exports {formatUsdThousand(totalAt(f, 'X', year) ?? 0)}, imports {formatUsdThousand(totalAt(f, 'M', year) ?? 0)} in {year}. HHI is the sum of squared partner shares (0–10,000) among partners attributed to a country; it measures concentration, not risk.</p>
            </Panel>
            <Panel title={sel ? `${nm(iso)} ↔ ${nm(sel)}` : 'Partner details'} actions={sel ? <><button type="button" className="btn" onClick={() => set({ c: sel, p: '' })} disabled={!idx.data?.reporters[sel]?.available}>Re-centre on {nm(sel)}</button><Link className="btn-quiet" to={`/trade?c=${iso}&p=${sel}`}>Trade explorer</Link></> : undefined}>
              {!bl ? <p className="text-sm text-muted">Select a partner on the map or from the table below.</p> : (
                <div className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Stat label="Exports to partner" value={bl.reportedByA.exportsToB === null ? 'n/a' : formatUsdThousand(bl.reportedByA.exportsToB)} note={`${year}, reported by ${nm(iso)}`} />
                    <Stat label="Imports from partner" value={bl.reportedByA.importsFromB === null ? 'n/a' : formatUsdThousand(bl.reportedByA.importsFromB)} note={`${year}, reported by ${nm(iso)}`} />
                  </div>
                  <p className="prose-note">{bl.reportedByA.balance === null ? '' : `Goods balance with ${nm(sel)}: ${formatUsdThousand(bl.reportedByA.balance)}. `}{bl.reportedByB ? `${nm(sel)} records ${formatUsdThousand(bl.reportedByB.importsFromA)} of imports from ${nm(iso)} and ${formatUsdThousand(bl.reportedByB.exportsToA)} of exports to it${bl.mirrorRatioAtoB !== null ? ` (reported exports are ${(bl.mirrorRatioAtoB * 100).toFixed(0)}% of the partner's recorded imports)` : ''}.` : pt.error ? `${nm(sel)}'s own report is not in this dataset.` : 'Loading the partner’s own report…'}</p>
                </div>
              )}
            </Panel>
          </div>
          <Panel title="The same connections as a table" className="lg:col-span-2" sub="A text alternative to the map; each partner can be selected here.">
            <div className="overflow-x-auto"><table className="w-full"><thead><tr><th className="th">Partner</th><th className="th text-right">Exports</th><th className="th text-right">Imports</th><th className="th text-right">Share of goods trade</th><th className="th" /></tr></thead>
              <tbody>{net.nodes.map((n) => <tr key={n.id} className={n.id === sel ? 'bg-cobalt-wash' : ''}><td className="td">{nm(n.id)}</td><td className="td text-right">{formatUsdThousand(n.exports)}</td><td className="td text-right">{formatUsdThousand(n.imports)}</td><td className="td text-right">{(n.share * 100).toFixed(1)}%</td><td className="td text-right"><button type="button" className="btn-quiet" aria-pressed={n.id === sel} onClick={() => set({ p: n.id === sel ? '' : n.id })}>{n.id === sel ? 'Selected' : 'Select'}</button></td></tr>)}</tbody></table></div>
          </Panel>
        </div>
      )}
    </div>
  );
}
