import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { fmtNumber, latest, perCapita, rebase, toCsv } from '../../shared/stats';
import type { Point } from '../../shared/types';
import { BarCompare, mergeByYear, TimeChart } from '../components/Charts';
import type { IndicatorDef } from '../../shared/types';
import { AskAnalyst } from '../components/Analyst';
import { ModuleLinks } from '../components/ModuleLinks';
import { CountryPicker, IndicatorSelect, Loading, Panel, SourceLine, Stat } from '../components/ui';
import { download, indicatorById, indicatorUrl, MAX_COMPARE, useCountries, useMeta, useSeries } from '../lib/data';

const DEFAULT_C = ['IND', 'CHN', 'USA', 'BRA'];

type Live = { state: 'idle' | 'busy' } | { state: 'done'; rows: { iso3: string; text: string; ok: boolean }[] } | { state: 'error'; msg: string };

export function Explorer() {
  const [sp, setSp] = useSearchParams();
  const ind = indicatorById(sp.get('i') ?? '') ?? indicatorById('gdppc')!;
  const sel = (sp.get('c') ?? DEFAULT_C.join(',')).split(',').filter((x) => /^[A-Z]{3}$/.test(x)).slice(0, MAX_COMPARE);
  const countries = useCountries();
  const meta = useMeta();
  const series = useSeries(ind.id);
  const popSeries = useSeries('pop');
  const mode = (['index', 'percap'].includes(sp.get('m') ?? '') ? sp.get('m') : 'levels') as 'levels' | 'index' | 'percap';
  const canPerCapita = ind.id === 'gdp';
  const m = meta.data?.[ind.id];
  const [log, setLog] = useState(false);
  const [more, setMore] = useState(false);
  const [live, setLive] = useState<Live>({ state: 'idle' });

  const first = m?.firstYear ?? 1960, last = m?.lastYear ?? 2025;
  const from = Math.max(first, Math.min(Number(sp.get('from')) || Math.max(first, 1990), last));
  const to = Math.min(last, Math.max(Number(sp.get('to')) || last, from));
  const set = (k: string, v: string) => { const n = new URLSearchParams(sp); n.set(k, v); setSp(n, { replace: true }); setLive({ state: 'idle' }); };
  const names = useMemo(() => Object.fromEntries((countries.data ?? []).map((c) => [c.iso3, c.name])), [countries.data]);
  const raw = sel.map((iso3) => ({ iso3, pts: (series.data?.[iso3] ?? []) as Point[] }));
  const pc = mode === 'percap' && canPerCapita ? raw.map((s) => ({ ...s, pts: perCapita(s.pts, popSeries.data?.[s.iso3]) })) : raw;
  const rb = mode === 'index' ? rebase(pc, from, to) : null;
  const list = rb ? rb.out : pc;
  const shownInd: IndicatorDef = mode === 'index' ? { ...ind, kind: 'index', unit: `index, ${rb?.baseYear ?? '…'} = 100`, decimals: 1 } : mode === 'percap' && canPerCapita ? { ...ind, label: `${ind.label} per person`, unit: 'current US$ per person', decimals: 0 } : ind;
  const dropped = mode === 'index' ? sel.filter((i) => !list.some((s) => s.iso3 === i)) : [];
  const withData = list.filter((s) => s.pts.some(([y]) => y >= from && y <= to));
  const noData = raw.filter((s) => !s.pts.length).map((s) => names[s.iso3] ?? s.iso3);
  const bars = list.map((s) => ({ iso3: s.iso3, l: latest(s.pts) })).filter((x) => x.l).map((x) => ({ iso3: x.iso3, value: x.l!.value, year: x.l!.year }));
  const canLog = mode !== 'index' && (ind.kind === 'usd' || ind.kind === 'count') && list.every((s) => s.pts.every(([, v]) => v > 0));
  const years = Array.from({ length: last - first + 1 }, (_, i) => first + i);

  function exportCsv() {
    const rows = mergeByYear(list, from, to);
    download(`macrovista-${ind.id}-${from}-${to}.csv`, toCsv([['year', ...sel.map((i) => names[i] ?? i)], ...rows.map((r) => [r.year, ...sel.map((i) => (r[i] === undefined ? null : r[i]))])]));
  }
  async function liveCheck() {
    setLive({ state: 'busy' });
    try {
      const out = [];
      for (const iso3 of sel) {
        const res = await fetch(`/api/wb?country=${iso3}&indicator=${ind.id}`);
        if (!res.ok) throw new Error(res.status === 404 ? 'the live-check service is only available on the deployed site' : `service returned ${res.status}`);
        const j = (await res.json()) as { points: Point[] };
        const a = latest(j.points), b = latest(series.data?.[iso3]);
        const same = a && b ? a.year === b.year && Math.abs(a.value - b.value) <= Math.abs(b.value) * 1e-6 + 1e-9 : !a && !b;
        out.push({ iso3, ok: same, text: same ? (b ? `matches (${b.year})` : 'no data in either') : `differs: this copy ${b ? `${b.year}: ${fmtNumber(b.value, ind.kind, ind.decimals)}` : 'none'}; live ${a ? `${a.year}: ${fmtNumber(a.value, ind.kind, ind.decimals)}` : 'none'}` });
      }
      setLive({ state: 'done', rows: out });
    } catch (e) { setLive({ state: 'error', msg: (e as Error).message }); }
  }

  return (
    <div className="space-y-6">
      <header><h1 className="text-3xl font-semibold tracking-tight">Economy explorer</h1><p className="prose-note mt-1">Choose an indicator and up to six countries. Charts use only observed values; gaps stay gaps.</p></header>
      {sel[0] && <ModuleLinks iso={sel[0]} name={names[sel[0]] ?? sel[0]} skip="explorer" />}
      <AskAnalyst topic={sel.length ? { type: 'indicator', indicator: ind.id, iso3s: sel } : null} label="Explain this chart with the AI analyst" suggestions={['What does this indicator measure?', 'What does the recent trend show?', 'How does this compare with other countries?', 'What are the limitations of this indicator?']} />

      <Panel>
        <div className="grid gap-5 md:grid-cols-[minmax(0,18rem)_1fr]">
          <div className="space-y-3">
            <div><label className="block text-xs font-medium text-muted" htmlFor="ind">Indicator</label><IndicatorSelect id="ind" value={ind.id} onChange={(v) => set('i', v)} /></div>
            <div className="flex gap-2">
              <div><label className="block text-xs font-medium text-muted" htmlFor="from">From</label><select id="from" className="field" value={from} onChange={(e) => set('from', e.target.value)}>{years.filter((y) => y < to).map((y) => <option key={y}>{y}</option>)}</select></div>
              <div><label className="block text-xs font-medium text-muted" htmlFor="to">To</label><select id="to" className="field" value={to} onChange={(e) => set('to', e.target.value)}>{years.filter((y) => y > from).map((y) => <option key={y}>{y}</option>)}</select></div>
            </div>
            <div><label className="block text-xs font-medium text-muted" htmlFor="mode">Show as</label><select id="mode" className="field" value={mode} onChange={(e) => set('m', e.target.value)}><option value="levels">Values as published</option><option value="index">Index (common start year = 100)</option>{canPerCapita && <option value="percap">Per person (divided by population)</option>}</select></div>
            {canLog && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={log} onChange={(e) => setLog(e.target.checked)} /> Logarithmic scale</label>}
          </div>
          {countries.data ? <CountryPicker countries={countries.data.filter((c) => !c.aggregate)} selected={sel} onChange={(s) => set('c', s.join(','))} /> : <Loading error={countries.error} what="countries" />}
        </div>
      </Panel>

      <Panel title={`${shownInd.label} over time`} sub={`${shownInd.unit} · ${from}–${to}`} actions={<><button type="button" className="btn-quiet" onClick={exportCsv} disabled={!withData.length}>Download CSV</button></>}>
        {series.error ? <Loading error={series.error} what="the series" /> : !series.data || !countries.data ? <Loading what="the series" /> : (
          <>
            {sel.length === 0 ? <p className="text-sm text-muted">Add a country to see its history.</p> : <TimeChart ind={shownInd} list={withData} names={names} from={from} to={to} log={log && canLog} />}
            {mode === 'index' && rb?.baseYear === null && <p role="status" className="mt-2 rounded border border-amber/40 bg-amber/5 px-3 py-2 text-sm">No year in this range has a value for every selected country, so an index cannot be built. Remove a country or change the years.</p>}
            {dropped.length > 0 && rb?.baseYear !== null && <p className="mt-2 rounded border border-amber/40 bg-amber/5 px-3 py-2 text-sm">Left out of the index because they have no value in {rb?.baseYear}: {dropped.map((i) => names[i] ?? i).join(', ')}.</p>}
            <p className="mt-2 text-sm"><b>Basis:</b> {ind.basis ?? ind.unit}.{mode === 'index' && ' An index shows relative change from the start year, not size or living standards.'}{mode === 'percap' && ' Per-person values divide nominal GDP by mid-year population in the same year; they are not adjusted for price differences between countries.'}</p>
            {noData.length > 0 && <p className="mt-2 rounded border border-amber/40 bg-amber/5 px-3 py-2 text-sm">No World Bank data for this indicator: {noData.join(', ')}. They are left out rather than estimated.</p>}
            <SourceLine ind={ind} meta={m} />
          </>
        )}
      </Panel>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Latest value by country" sub="Each bar is that country's most recent observation, and its year is shown. Years can differ, so compare with care.">
          {series.data && bars.length ? <BarCompare ind={ind} rows={bars} countries={countries.data ?? []} /> : <p className="text-sm text-muted">Nothing to compare yet.</p>}
        </Panel>
        <Panel title="About this indicator">
          {m ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2"><Stat label="Unit" value={ind.unit} /><Stat label="Frequency" value="Annual" /><Stat label="Coverage" value={`${m.countries} countries`} note={`${m.firstYear}–${m.lastYear}`} /><Stat label="Latest data year" value={String(m.lastYear)} /></div>
              <div>
                <h3 className="text-sm font-semibold">Definition (World Bank)</h3>
                <p className="prose-note mt-1">{more || m.sourceNote.length < 420 ? m.sourceNote : `${m.sourceNote.slice(0, 420)}…`}</p>
                {m.sourceNote.length >= 420 && <button type="button" className="mt-1 text-sm text-cobalt underline underline-offset-2" onClick={() => setMore(!more)}>{more ? 'Show less' : 'Read the full definition'}</button>}
              </div>
              <div><h3 className="text-sm font-semibold">Reading note (Rudra Labs)</h3><p className="prose-note mt-1">{ind.tip}</p></div>
              <p className="text-sm text-muted">Compiled from: {m.sourceOrganization.replace(/\s*\n\s*/g, ' ')} · <a className="text-cobalt underline" href={indicatorUrl(ind.code)} target="_blank" rel="noopener noreferrer">View on World Bank Data</a></p>
            </div>
          ) : <Loading error={meta.error} what="indicator details" />}
        </Panel>
      </div>

      <Panel title="Data table" sub="Values for the selected countries." actions={<button type="button" className="btn-quiet" onClick={liveCheck} disabled={live.state === 'busy' || !sel.length}>{live.state === 'busy' ? 'Checking…' : 'Check against live World Bank API'}</button>}>
        <div className="overflow-x-auto"><table className="w-full"><thead><tr><th className="th">Country</th><th className="th">Latest value</th><th className="th">Observation year</th><th className="th">Observations in range</th><th className="th">Live check</th></tr></thead>
          <tbody>{list.map((s) => {
            const l = latest((raw.find((r) => r.iso3 === s.iso3) ?? s).pts); const lr = live.state === 'done' ? live.rows.find((r) => r.iso3 === s.iso3) : null;
            return <tr key={s.iso3}><td className="td"><Link className="text-cobalt-deep underline-offset-2 hover:underline" to={`/country/${s.iso3}`}>{names[s.iso3] ?? s.iso3}</Link></td><td className="td font-semibold">{l ? fmtNumber(l.value, ind.kind, ind.decimals) : 'No data'}</td><td className="td">{l?.year ?? '—'}</td><td className="td">{s.pts.filter(([y]) => y >= from && y <= to).length}</td><td className={`td ${lr && !lr.ok ? 'text-loss' : ''}`}>{lr ? lr.text : '—'}</td></tr>;
          })}</tbody></table></div>
        {live.state === 'error' && <p role="alert" className="mt-2 text-sm text-loss">Live check unavailable: {live.msg}.</p>}
        {live.state === 'done' && <p className="mt-2 text-xs text-muted">Live results come from the World Bank API through this site's server, cached for up to six hours.</p>}
      </Panel>
    </div>
  );
}
