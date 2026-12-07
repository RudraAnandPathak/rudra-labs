import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { eventWindow, fmtNumber, toCsv } from '../../shared/stats';
import type { Point } from '../../shared/types';
import { TimeChart } from '../components/Charts';
import { CountryPicker, IndicatorSelect, Loading, Panel, SourceLine } from '../components/ui';
import { download, indicatorById, useCountries, useMeta, useSeries } from '../lib/data';
import { EVENTS, KIND_LABEL } from '../lib/events';

const IND_CHOICES = ['growth', 'inflation', 'unemployment', 'exports', 'imports', 'cab', 'debt', 'realrate'];

export function TimelinePage() {
  const [sp, setSp] = useSearchParams();
  const ev = EVENTS.find((e) => e.id === sp.get('e')) ?? EVENTS[EVENTS.length - 2];
  const ind = indicatorById(IND_CHOICES.includes(sp.get('i') ?? '') ? sp.get('i')! : 'growth')!;
  const sel = (sp.get('c') ?? 'WLD,USA').split(',').filter((x) => /^[A-Z]{3}$/.test(x)).slice(0, 5);
  const span = [3, 5, 10].includes(Number(sp.get('w'))) ? Number(sp.get('w')) : 5;
  const set = (o: Record<string, string>) => { const n = new URLSearchParams(sp); for (const [k, v] of Object.entries(o)) n.set(k, v); setSp(n, { replace: true }); };
  const countries = useCountries(); const meta = useMeta(); const series = useSeries(ind.id);
  const cs = countries.data ?? [];
  const names = useMemo(() => ({ ...Object.fromEntries(cs.map((c) => [c.iso3, c.name])) }), [cs]);
  const from = ev.focus - span, to = ev.focus + span;
  const first = meta.data?.[ind.id]?.firstYear ?? 1960;
  const list = sel.map((iso3) => ({ iso3, pts: (series.data?.[iso3] ?? []) as Point[] }));
  const win = list.map((s) => ({ ...s, w: eventWindow(s.pts, ev.focus, span) }));
  const anyData = win.some((s) => s.w.covered);
  const evEnd = ev.end ?? ev.start;

  function exportCsv() {
    const years = Array.from({ length: to - from + 1 }, (_, i) => from + i);
    download(`macrovista-timeline-${ev.id}-${ind.id}.csv`, toCsv([['year', ...sel.map((i) => names[i] ?? i)], ...years.map((y) => [y, ...win.map((s) => s.w.rows.find((p) => p[0] === y)?.[1] ?? null)])]));
  }
  if (countries.error) return <Loading error={countries.error} what="countries" />;
  return (
    <div className="space-y-6">
      <header><h1 className="text-3xl font-semibold tracking-tight">Economic timeline</h1><p className="prose-note mt-1">Pick a historical event and look at how an indicator moved around it. The event description is a historical record with a source. The chart shows statistics. The two are kept apart on purpose.</p></header>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
        <Panel title="Events" className="self-start">
          <ol className="space-y-1" aria-label="Events in date order">
            {EVENTS.map((e) => (
              <li key={e.id}><button type="button" aria-current={e.id === ev.id} onClick={() => set({ e: e.id })} className={`flex w-full items-baseline gap-3 rounded px-2 py-1.5 text-left text-sm ${e.id === ev.id ? 'bg-cobalt-wash font-semibold' : 'hover:bg-ground'}`}>
                <span className="w-20 shrink-0 text-xs text-muted">{e.start}{e.end ? `–${e.end}` : ''}</span><span>{e.name}</span></button></li>
            ))}
          </ol>
        </Panel>
        <div className="space-y-6">
          <Panel title={ev.name} sub={<>{KIND_LABEL[ev.kind]} · {ev.start}{ev.end ? `–${ev.end}` : ''} · <span className="font-semibold">Historical record</span></>}>
            <p className="prose-note">{ev.record}</p>
            <p className="mt-2 text-xs text-muted">Source: <a className="text-cobalt underline underline-offset-2" href={ev.source.url} target="_blank" rel="noopener noreferrer">{ev.source.label}</a></p>
          </Panel>
          <Panel title="What the statistics show" sub={<span className="font-semibold">Statistics around the event, not a measure of its effect</span>}
            actions={<button type="button" className="btn-quiet" onClick={exportCsv} disabled={!anyData}>Download CSV</button>}>
            <div className="mb-3 flex flex-wrap items-end gap-4">
              <div><label className="block text-xs font-medium text-muted" htmlFor="ti">Indicator</label><IndicatorSelect id="ti" value={ind.id} onChange={(v) => set({ i: v })} only={IND_CHOICES} /></div>
              <div><label className="block text-xs font-medium text-muted" htmlFor="tw">Years either side</label><select id="tw" className="field" value={span} onChange={(e) => set({ w: e.target.value })}>{[3, 5, 10].map((n) => <option key={n}>{n}</option>)}</select></div>
            </div>
            {cs.length > 0 && <CountryPicker countries={cs} selected={sel} max={5} onChange={(s) => set({ c: s.join(',') })} label="Add a country or the World" />}
            <div className="mt-4">
              {!series.data ? <Loading error={series.error} what="the series" /> : ev.focus + span < first ? (
                <p role="status" className="rounded border border-amber/50 bg-amber/10 px-3 py-2 text-sm">The World Bank series for {ind.label.toLowerCase()} starts in {first}, which is after this event. There are no statistics to show for this period, and none are estimated.</p>
              ) : !anyData ? (
                <p role="status" className="rounded border border-amber/50 bg-amber/10 px-3 py-2 text-sm">None of the selected countries has {ind.label.toLowerCase()} data between {from} and {to}.</p>
              ) : (
                <>
                  <TimeChart ind={ind} list={list} names={names} from={from} to={to} mark={{ x1: ev.start, x2: evEnd, label: ev.end ? `${ev.start}–${ev.end}` : String(ev.start) }} height={300} />
                  <div className="mt-4 overflow-x-auto"><table className="w-full"><thead><tr><th className="th">Country</th><th className="th text-right">{ev.focus - 1}</th><th className="th text-right">{ev.focus}</th><th className="th text-right">{ev.focus + 1}</th><th className="th text-right">Lowest in window</th><th className="th text-right">Highest in window</th></tr></thead>
                    <tbody>{win.map((s) => { const f = (p: Point | null) => (p ? fmtNumber(p[1], ind.kind, ind.decimals) : 'no data'); const g = (p: Point | null) => (p ? `${fmtNumber(p[1], ind.kind, ind.decimals)} (${p[0]})` : 'no data');
                      return <tr key={s.iso3}><td className="td">{names[s.iso3] ?? s.iso3}</td><td className="td text-right">{f(s.w.before)}</td><td className="td text-right font-semibold">{f(s.w.at)}</td><td className="td text-right">{f(s.w.after)}</td><td className="td text-right">{g(s.w.low)}</td><td className="td text-right">{g(s.w.high)}</td></tr>; })}</tbody></table></div>
                  <SourceLine ind={ind} meta={meta.data?.[ind.id]} />
                </>
              )}
            </div>
            <p className="mt-3 rounded border border-rule bg-ground px-3 py-2 text-sm"><b>Facts versus correlation.</b> The shaded band or line marks when the event took place. Indicators often change around major events, but many things happen at once, so these numbers do not show that the event caused the change.</p>
          </Panel>
        </div>
      </div>
    </div>
  );
}
