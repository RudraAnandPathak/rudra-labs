import { useEffect, useMemo, useRef, useState } from 'react';
import { ZoomIn, ZoomOut, Rows3, GanttChart, ChevronLeft, ChevronRight, X as XIcon } from 'lucide-react';
import { CIVS, EVENTS, PERIODS, civById, eventById, periodById, related } from '../../content';
import { REGIONS, type EventCategory, type HistEvent, type Region } from '../../content/types';
import { activeAt, fmtRange, fmtYear, isApprox, overlap, yearsBetween } from '../../lib/dates';
import { DateText, PageHeader, RelatedLinks, Tag, cx, selectCls } from '../../components/ui';
import { setQuery } from '../../app/router';

const ERA_SPANS = [
  { id: 'all', label: 'All recorded history', d: [-3600, 2030] },
  { id: 'Prehistory', label: 'Prehistory', d: [-350000, -2500] },
  { id: 'Ancient', label: 'Ancient', d: [-3500, 600] },
  { id: 'Medieval', label: 'Medieval', d: [400, 1550] },
  { id: 'Early Modern', label: 'Early Modern', d: [1400, 1820] },
  { id: 'Modern', label: 'Modern', d: [1750, 1995] },
  { id: 'Contemporary', label: 'Contemporary', d: [1940, 2030] },
] as const;
const REGION_COLOR: Record<Region, string> = { 'South Asia': '#c9a45c', Europe: '#7d9cc7', 'East Asia': '#c0674a', Africa: '#7fb59a', Americas: '#b48ad1', 'Middle East': '#d9a441', 'Central Asia': '#9c6b3c', 'Southeast Asia': '#5fb3b3', Global: '#a9b6c7' };
const CATS: EventCategory[] = ['Political', 'Revolution', 'War', 'Treaty', 'Scientific', 'Cultural', 'Religious', 'Economic', 'Independence', 'Technological', 'Constitutional'];

function niceTicks(a: number, b: number, n = 8) {
  const raw = (b - a) / n, mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? mag * 10;
  const out: number[] = [];
  for (let t = Math.ceil(a / step) * step; t <= b; t += step) out.push(t === 0 ? 1 : t);
  return out;
}
const tickLabel = (y: number) => (Math.abs(y) >= 10000 ? `${Math.round(Math.abs(y) / 1000).toLocaleString()}k ${y < 0 ? 'BCE' : 'CE'}` : y < 0 ? `${-y} BCE` : `${y}`);

type Sel = { kind: 'event' | 'civ' | 'period'; id: string } | null;

function pack<T>(items: T[], x0: (t: T) => number, x1: (t: T) => number, gap = 4) {
  const rows: number[] = [];
  return items.map((it) => {
    const s = x0(it);
    let r = rows.findIndex((end) => end + gap <= s);
    if (r === -1) { r = rows.length; rows.push(-Infinity); }
    rows[r] = Math.max(x1(it), s + 2);
    return { it, row: r };
  });
}

export default function TimelinePage({ query }: { query: URLSearchParams }) {
  const view = query.get('view') === 'vertical' ? 'vertical' : 'horizontal';
  const [region, setRegion] = useState<string>('All');
  const [civ, setCiv] = useState<string>('All');
  const [cat, setCat] = useState<string>('All');
  const [layers, setLayers] = useState({ periods: true, civs: true, events: true });
  const [dom, setDom] = useState<[number, number]>([-3600, 2030]);
  const [sel, setSel] = useState<Sel>(null);
  const [cmp, setCmp] = useState<[string, string]>(['p-rome', 'p-china']);
  const wrap = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(1000);
  const dragRef = useRef<{ x: number; d: [number, number] } | null>(null);

  useEffect(() => { const el = wrap.current; if (!el) return; const ro = new ResizeObserver(() => setW(el.clientWidth)); ro.observe(el); return () => ro.disconnect(); }, [view]);
  useEffect(() => {
    const f = query.get('focus'), p = query.get('period');
    if (f && eventById.has(f)) { const e = eventById.get(f)!; setSel({ kind: 'event', id: f }); const y = e.date.start; setDom([y - 150, y + 150]); }
    else if (p && periodById.has(p)) { const r = periodById.get(p)!.range; const e = r.ongoing ? 2030 : r.end ?? r.start; const pad = (e - r.start) * 0.15 + 20; setDom([r.start - pad, e + pad]); setSel({ kind: 'period', id: p }); }
  }, [query]);
  useEffect(() => {
    const el = wrap.current; if (!el || view !== 'horizontal') return;
    const wheel = (ev: WheelEvent) => {
      ev.preventDefault();
      const r = el.getBoundingClientRect(), fx = (ev.clientX - r.left) / r.width;
      setDom(([a, b]) => { const span = b - a, ns = Math.min(Math.max(span * Math.exp(ev.deltaY * 0.0015), 10), 4_000_000), c = a + span * fx; return [c - ns * fx, c + ns * (1 - fx)]; });
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [view]);

  const civFilter = civ === 'All' ? null : civById.get(civ);
  const events = useMemo(() => EVENTS.filter((e) => (region === 'All' || e.region === region) && (cat === 'All' || e.category === cat) && (!civFilter || e.civs?.includes(civFilter.id))).sort((a, b) => a.date.start - b.date.start), [region, cat, civFilter]);
  const civs = useMemo(() => CIVS.filter((c) => (region === 'All' || c.region === region) && (!civFilter || c.id === civFilter.id)), [region, civFilter]);
  const periods = useMemo(() => PERIODS.filter((p) => region === 'All' || p.region === region || p.region === 'Global'), [region]);

  const [d0, d1] = dom;
  const X = (y: number) => ((y - d0) / (d1 - d0)) * w;
  const zoom = (f: number) => setDom(([a, b]) => { const c = (a + b) / 2, s = Math.min(Math.max((b - a) * f, 10), 4_000_000); return [c - s / 2, c + s / 2]; });
  const ticks = niceTicks(d0, d1, Math.max(3, Math.floor(w / 110)));

  const pRows = pack(periods.filter((p) => (p.range.ongoing ? 2030 : p.range.end ?? p.range.start) >= d0 && p.range.start <= d1).sort((a, b) => a.range.start - b.range.start), (p) => X(p.range.start), (p) => Math.max(X(p.range.ongoing ? 2030 : p.range.end ?? p.range.start), X(p.range.start) + p.name.length * 6.5 + 10));
  const cRows = pack(civs.filter((c) => (c.period.end ?? 2030) >= d0 && c.period.start <= d1).sort((a, b) => a.period.start - b.period.start), (c) => X(c.period.start), (c) => Math.max(X(c.period.ongoing ? 2030 : c.period.end ?? c.period.start), X(c.period.start) + c.name.length * 6 + 10));
  const eVisible = events.filter((e) => e.date.start >= d0 && e.date.start <= d1);
  const eRows = pack(eVisible, (e) => X(e.date.start) - 5, (e) => X(e.date.start) + Math.min(e.title.length * 6.2, 200) + 14, 2);
  const nP = Math.max(...pRows.map((r) => r.row + 1), 0), nC = Math.max(...cRows.map((r) => r.row + 1), 0), nE = Math.min(Math.max(...eRows.map((r) => r.row + 1), 0), 9);
  const H_AX = 30, H_ROW = 24;
  const yP = H_AX + 16, yC = yP + (layers.periods ? nP * H_ROW + 22 : 0), yE = yC + (layers.civs ? nC * H_ROW + 22 : 0);
  const height = yE + (layers.events ? nE * H_ROW + 24 : 0) + 10;

  const selEvent = sel?.kind === 'event' ? eventById.get(sel.id) : undefined;
  const selCiv = sel?.kind === 'civ' ? civById.get(sel.id) : undefined;
  const selPeriod = sel?.kind === 'period' ? periodById.get(sel.id) : undefined;
  const step = (dir: 1 | -1) => { if (!selEvent) return; const list = events.length ? events : EVENTS; const i = list.findIndex((e) => e.id === selEvent.id); const n = list[i + dir]; if (n) { setSel({ kind: 'event', id: n.id }); if (n.date.start < d0 || n.date.start > d1) { const s = d1 - d0; setDom([n.date.start - s / 2, n.date.start + s / 2]); } } };

  const [pa, pb] = [periodById.get(cmp[0]), periodById.get(cmp[1])];
  const inPeriod = (pid?: typeof pa) => pid ? { civs: CIVS.filter((c) => overlap(c.period, { ...pid.range, end: pid.range.ongoing ? 2030 : pid.range.end })), events: EVENTS.filter((e) => activeAt({ ...pid.range, end: pid.range.ongoing ? 2030 : pid.range.end }, e.date.start)) } : { civs: [], events: [] };

  return (
    <>
      <PageHeader kicker="Interactive Historical Timeline" title="Move through time">Zoom from the Paleolithic to the present, filter by region, civilisation and category, and open any event, civilisation or period. Dotted underlines and faded bar ends mark approximate dates.</PageHeader>
      <div className="mx-auto max-w-[1400px] px-4 py-6 md:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-full border border-rule2 p-0.5" role="group" aria-label="Timeline view">
            <button onClick={() => setQuery({ view: null })} className={cx('flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px]', view === 'horizontal' ? 'bg-gold/20 text-gold2' : 'text-mist')}><GanttChart size={15} />Horizontal</button>
            <button onClick={() => setQuery({ view: 'vertical' })} className={cx('flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px]', view === 'vertical' ? 'bg-gold/20 text-gold2' : 'text-mist')}><Rows3 size={15} />Vertical</button>
          </div>
          <select className={selectCls} value={region} onChange={(e) => setRegion(e.target.value)} aria-label="Filter by region"><option value="All">All regions</option>{REGIONS.map((r) => <option key={r}>{r}</option>)}</select>
          <select className={cx(selectCls, 'max-w-[220px]')} value={civ} onChange={(e) => setCiv(e.target.value)} aria-label="Filter by civilisation"><option value="All">All civilisations</option>{[...CIVS].sort((a, b) => a.name.localeCompare(b.name)).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          <select className={selectCls} value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Filter by category"><option value="All">All categories</option>{CATS.map((c) => <option key={c}>{c}</option>)}</select>
          {view === 'horizontal' && (['periods', 'civs', 'events'] as const).map((k) => <label key={k} className="flex items-center gap-1.5 text-[13px] text-mist"><input type="checkbox" checked={layers[k]} onChange={() => setLayers({ ...layers, [k]: !layers[k] })} />{k === 'civs' ? 'Civilisations' : k[0].toUpperCase() + k.slice(1)}</label>)}
        </div>

        {view === 'horizontal' && (
          <>
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {ERA_SPANS.map((e) => <button key={e.id} onClick={() => { setDom([e.d[0], e.d[1]]); }} className="rounded-full border border-rule2 px-3 py-1 text-[12.5px] text-mist hover:border-gold hover:text-gold">{e.label}</button>)}
              <span className="ml-auto flex items-center gap-1">
                <button onClick={() => zoom(1 / 1.6)} className="grid h-8 w-8 place-items-center rounded-full border border-rule2 text-parch hover:border-gold" aria-label="Zoom in"><ZoomIn size={15} /></button>
                <button onClick={() => zoom(1.6)} className="grid h-8 w-8 place-items-center rounded-full border border-rule2 text-parch hover:border-gold" aria-label="Zoom out"><ZoomOut size={15} /></button>
                <span className="ml-2 font-mono text-[12px] text-fog">{tickLabel(Math.round(d0))} – {tickLabel(Math.round(d1))}</span>
              </span>
            </div>
            <div ref={wrap} className="relative mt-3 select-none overflow-hidden rounded-xl border border-rule2 bg-navy" style={{ height, cursor: dragRef.current ? 'grabbing' : 'grab' }}
              onPointerDown={(e) => { if ((e.target as Element).closest('[data-hit]')) return; (e.currentTarget as Element).setPointerCapture(e.pointerId); dragRef.current = { x: e.clientX, d: dom }; }}
              onPointerMove={(e) => { const d = dragRef.current; if (!d) return; const dy = ((e.clientX - d.x) / w) * (d.d[1] - d.d[0]); setDom([d.d[0] - dy, d.d[1] - dy]); }}
              onPointerUp={() => { dragRef.current = null; }} role="application" aria-label="Timeline. Drag to pan, scroll to zoom.">
              <svg width={w} height={height} className="absolute inset-0">
                {ticks.map((t) => <g key={t}><line x1={X(t)} x2={X(t)} y1={H_AX - 6} y2={height} stroke="#24364d" /><text x={X(t) + 4} y={18} fontSize={11} fill="#a9b6c7" fontFamily="Inter">{tickLabel(t)}</text></g>)}
                {d0 < 1 && d1 > 1 && <line x1={X(1)} x2={X(1)} y1={H_AX - 6} y2={height} stroke="#c9a45c55" strokeDasharray="3 3" />}
                {layers.periods && <text x={8} y={yP - 4} fontSize={10.5} fill="#c9a45c" fontFamily="Inter" fontWeight={600}>PERIODS</text>}
                {layers.periods && pRows.map(({ it: p, row }) => { const x0 = Math.max(X(p.range.start), -2), x1 = Math.min(X(p.range.ongoing ? 2030 : p.range.end ?? p.range.start), w + 2); const on = sel?.kind === 'period' && sel.id === p.id; return (
                  <g key={p.id} data-hit className="cursor-pointer" onClick={() => setSel({ kind: 'period', id: p.id })}>
                    <rect x={x0} y={yP + row * H_ROW} width={Math.max(x1 - x0, 3)} height={H_ROW - 6} rx={4} fill={on ? '#c9a45c55' : '#c9a45c22'} stroke={on ? '#e0c48a' : '#c9a45c66'} strokeDasharray={isApprox(p.range) ? '4 3' : undefined} />
                    <text x={Math.max(x0, 0) + 6} y={yP + row * H_ROW + 13} fontSize={11.5} fill="#efe4cf" fontFamily="Inter">{p.name}</text>
                  </g>
                ); })}
                {layers.civs && <text x={8} y={yC - 4} fontSize={10.5} fill="#c9a45c" fontFamily="Inter" fontWeight={600}>CIVILISATIONS & POLITIES</text>}
                {layers.civs && cRows.map(({ it: c, row }) => { const x0 = Math.max(X(c.period.start), -2), x1 = Math.min(X(c.period.ongoing ? 2030 : c.period.end ?? c.period.start), w + 2); const col = REGION_COLOR[c.region]; const on = sel?.kind === 'civ' && sel.id === c.id; return (
                  <g key={c.id} data-hit className="cursor-pointer" onClick={() => setSel({ kind: 'civ', id: c.id })}>
                    <rect x={x0} y={yC + row * H_ROW} width={Math.max(x1 - x0, 3)} height={H_ROW - 6} rx={3} fill={col} fillOpacity={on ? 0.95 : 0.55} stroke={on ? '#fff' : 'none'} />
                    {isApprox(c.period) && <rect x={x0} y={yC + row * H_ROW} width={Math.min(14, Math.max(x1 - x0, 3))} height={H_ROW - 6} fill="#0e1a2b" fillOpacity={0.45} />}
                    <text x={Math.max(x0, 0) + 6} y={yC + row * H_ROW + 13} fontSize={11.5} fill="#f7f2e8" stroke="#0b1522" strokeWidth={3} paintOrder="stroke" fontFamily="Inter" fontWeight={600}>{c.name}</text>
                  </g>
                ); })}
                {layers.events && <text x={8} y={yE - 4} fontSize={10.5} fill="#c9a45c" fontFamily="Inter" fontWeight={600}>EVENTS ({eVisible.length})</text>}
                {layers.events && eRows.filter((r) => r.row < 9).map(({ it: e, row }) => { const x = X(e.date.start), y = yE + row * H_ROW + 8; const on = sel?.kind === 'event' && sel.id === e.id; return (
                  <g key={e.id} data-hit className="cursor-pointer" onClick={() => setSel({ kind: 'event', id: e.id })}>
                    <path d={`M${x} ${y - 6} L${x + 6} ${y} L${x} ${y + 6} L${x - 6} ${y} Z`} fill={on ? '#fff' : REGION_COLOR[e.region]} stroke="#0b1522" strokeDasharray={isApprox(e.date) ? '2 1.5' : undefined} />
                    <text x={x + 10} y={y + 4} fontSize={11.5} fill={on ? '#fff' : '#efe4cf'} fontFamily="Inter">{e.title.length > 32 ? `${e.title.slice(0, 31)}…` : e.title}</text>
                  </g>
                ); })}
              </svg>
            </div>
            <div className="mt-2 flex flex-wrap gap-3 text-[12px] text-fog">{Object.entries(REGION_COLOR).map(([r, c]) => <span key={r} className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm" style={{ background: c }} />{r}</span>)}<span>· dashed outlines = approximate dates</span>{eRows.some((r) => r.row >= 9) && <span>· some events hidden at this zoom — zoom in</span>}</div>
          </>
        )}

        {view === 'vertical' && <Vertical events={events} civs={civs} onPick={(id) => setSel({ kind: 'event', id })} sel={sel} />}

        {/* detail drawer */}
        {sel && (selEvent || selCiv || selPeriod) && (
          <section className="rise parchment relative mt-5 rounded-2xl p-6 text-ink" aria-live="polite">
            <button className="absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-full hover:bg-ink/10" onClick={() => setSel(null)} aria-label="Close details"><XIcon size={16} /></button>
            {selEvent && <EventDetail e={selEvent} onStep={step} onRelated={(id) => { const n = eventById.get(id); if (n) { setSel({ kind: 'event', id }); const s = d1 - d0; setDom([n.date.start - s / 2, n.date.start + s / 2]); } }} />}
            {selCiv && (<div><p className="text-[12px] font-semibold uppercase text-bronze">{selCiv.region} · {selCiv.kind}</p><h2 className="display text-[32px] font-semibold">{selCiv.name}</h2><p className="text-sepia"><DateText r={selCiv.period} /></p><p className="mt-2 max-w-[75ch]">{selCiv.summary}</p><div className="mt-3 flex gap-3 text-[14px]"><a className="font-medium text-bronze underline" href={`#/civilisations/${selCiv.id}`}>Open profile</a><button className="font-medium text-bronze underline" onClick={() => setCiv(selCiv.id)}>Show only its events</button></div></div>)}
            {selPeriod && (<div><p className="text-[12px] font-semibold uppercase text-bronze">{selPeriod.era} · {selPeriod.region}</p><h2 className="display text-[32px] font-semibold">{selPeriod.name}</h2><p className="text-sepia"><DateText r={selPeriod.range} /></p><p className="mt-2 max-w-[75ch]">{selPeriod.note}</p>{selPeriod.civs?.length ? <div className="mt-3"><RelatedLinks light title="Civilisations" items={selPeriod.civs.map((c) => ({ type: 'civ' as const, id: c, title: civById.get(c)?.name ?? c, subtitle: '', href: `#/civilisations/${c}` }))} /></div> : null}<button className="mt-3 text-[14px] font-medium text-bronze underline" onClick={() => { const r = selPeriod.range; const e = r.ongoing ? 2030 : r.end ?? r.start; const pad = (e - r.start) * 0.15 + 20; setDom([r.start - pad, e + pad]); }}>Zoom to this period</button></div>)}
          </section>
        )}

        {/* compare periods */}
        <section className="mt-10 rounded-2xl border border-rule2 bg-deep/50 p-5">
          <h2 className="display text-[28px] font-semibold text-gold2">Compare historical periods</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {[0, 1].map((i) => <select key={i} className={selectCls} value={cmp[i]} onChange={(e) => setCmp(i === 0 ? [e.target.value, cmp[1]] : [cmp[0], e.target.value])} aria-label={`Period ${i + 1}`}>{PERIODS.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.era})</option>)}</select>)}
          </div>
          {pa && pb && (() => { const o = overlap({ ...pa.range, end: pa.range.ongoing ? 2026 : pa.range.end }, { ...pb.range, end: pb.range.ongoing ? 2026 : pb.range.end }); const A = inPeriod(pa), B = inPeriod(pb); return (
            <div className="mt-4">
              <p className="text-[15px] text-mist">{o ? <>These periods overlap for about <strong className="text-ivory">{yearsBetween(o[0], o[1]).toLocaleString()} years</strong> ({fmtYear(o[0])} – {fmtYear(o[1])}).</> : 'These periods do not overlap.'}</p>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                {[[pa, A], [pb, B]].map(([p, s]) => { const pp = p as typeof pa; const ss = s as typeof A; return (
                  <div key={pp!.id} className="rounded-xl border border-rule2 p-4">
                    <p className="display text-[22px] font-semibold">{pp!.name}</p>
                    <p className="text-[13px] text-gold2">{fmtRange(pp!.range)} · {(pp!.range.ongoing ? 2026 : pp!.range.end ?? pp!.range.start) - pp!.range.start > 0 ? `${yearsBetween(pp!.range.start, pp!.range.ongoing ? 2026 : pp!.range.end ?? pp!.range.start).toLocaleString()} years` : ''}</p>
                    <p className="mt-2 text-[13px] text-fog">{ss.civs.length} civilisations and {ss.events.length} events in the archive fall within it.</p>
                    <div className="mt-2 flex flex-wrap gap-1">{ss.civs.slice(0, 10).map((c) => <a key={c.id} href={`#/civilisations/${c.id}`}><Tag>{c.name}</Tag></a>)}</div>
                  </div>
                ); })}
              </div>
            </div>
          ); })()}
        </section>
      </div>
    </>
  );
}

function EventDetail({ e, onStep, onRelated }: { e: HistEvent; onStep: (d: 1 | -1) => void; onRelated: (id: string) => void }) {
  const rel = related('event', e.id, e);
  return (
    <div>
      <p className="text-[12px] font-semibold uppercase text-bronze">{e.category} · {e.region} · {e.location}</p>
      <h2 className="display text-[32px] font-semibold leading-tight">{e.title}</h2>
      <p className="text-sepia"><DateText r={e.date} />{e.date.debated && <span className="block text-[13px]">{e.date.debated}</span>}</p>
      <p className="mt-2 max-w-[75ch] text-[15px]">{e.summary}</p>
      <div className="mt-3 grid gap-4 md:grid-cols-2 text-[14px]">
        <div><p className="font-semibold text-bronze">Causes</p><ul className="list-disc pl-5">{e.causes.map((c) => <li key={c}>{c}</li>)}</ul></div>
        <div><p className="font-semibold text-bronze">Consequences</p><ul className="list-disc pl-5">{e.consequences.map((c) => <li key={c}>{c}</li>)}</ul></div>
      </div>
      {rel.some((r) => r.type === 'event') && <div className="mt-3"><p className="text-[11px] font-semibold uppercase tracking-wide text-bronze">Navigate to related events</p><div className="mt-1 flex flex-wrap gap-1.5">{rel.filter((r) => r.type === 'event').map((r) => <button key={r.id} onClick={() => onRelated(r.id)} className="rounded-full border border-sepia/30 px-2.5 py-1 text-[13px] hover:border-bronze hover:text-bronze">{r.title}</button>)}</div></div>}
      <div className="mt-4 flex flex-wrap items-center gap-3 text-[14px]">
        <button onClick={() => onStep(-1)} className="flex items-center gap-1 font-medium text-bronze"><ChevronLeft size={16} />Earlier event</button>
        <button onClick={() => onStep(1)} className="flex items-center gap-1 font-medium text-bronze">Later event<ChevronRight size={16} /></button>
        <a href={`#/events/${e.id}`} className="ml-auto font-medium text-bronze underline">Full event page with sources</a>
      </div>
    </div>
  );
}

function Vertical({ events, civs, onPick, sel }: { events: HistEvent[]; civs: typeof CIVS; onPick: (id: string) => void; sel: Sel }) {
  type Row = { y: number; key: string; node: React.ReactNode };
  const rows: Row[] = [
    ...events.map((e) => ({ y: e.date.start, key: `e${e.id}`, node: <button onClick={() => onPick(e.id)} className={cx('w-full rounded-xl border p-3 text-left', sel?.id === e.id ? 'border-gold bg-deep' : 'border-rule2 bg-deep/50 hover:border-gold')}><span className="text-[12px] text-gold"><DateText r={e.date} /> · {e.category}</span><span className="block font-semibold">{e.title}</span><span className="block text-[13px] text-mist">{e.summary}</span></button> })),
    ...civs.map((c) => ({ y: c.period.start, key: `c${c.id}`, node: <a href={`#/civilisations/${c.id}`} className="block rounded-xl border border-dashed border-rule2 p-3 hover:border-gold"><span className="text-[12px]" style={{ color: REGION_COLOR[c.region] }}>Begins · <DateText r={{ ...c.period, end: undefined }} /></span><span className="block font-semibold">{c.name}</span><span className="block text-[12px] text-fog">{c.region} · {fmtRange(c.period)}</span></a> })),
  ].sort((a, b) => a.y - b.y);
  const eraOf = (y: number) => (y < -3000 ? 'Prehistory' : y < 500 ? 'Ancient' : y < 1500 ? 'Medieval' : y < 1800 ? 'Early Modern' : y < 1991 ? 'Modern' : 'Contemporary');
  let last = '';
  return (
    <ol className="mt-6 space-y-3 border-l border-gold/40 pl-6">
      {rows.length === 0 && <li className="text-mist">Nothing matches these filters.</li>}
      {rows.map((r) => { const era = eraOf(r.y); const head = era !== last; last = era; return (
        <li key={r.key} className="relative">
          {head && <h3 className="display -ml-6 mb-2 mt-6 border-b border-rule pb-1 text-[26px] font-semibold text-gold2">{era}</h3>}
          <span className="absolute -left-[31px] top-4 h-3 w-3 rounded-full border-2 border-gold bg-night" aria-hidden />
          {r.node}
        </li>
      ); })}
    </ol>
  );
}
