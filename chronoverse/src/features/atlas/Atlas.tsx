import { useEffect, useMemo, useState } from 'react';
import { Search, RotateCcw, Layers } from 'lucide-react';
import { CIVS, EVENTS, MONUMENTS, PLACES, DISCOVERIES, ROUTES, civById, placeById, monumentById, eventById, discoveryById, related } from '../../content';
import { REGIONS, type EventCategory, type Extent } from '../../content/types';
import { activeAt, fmtYear } from '../../lib/dates';
import { AtlasMap, type GeoPoint } from '../../components/geo';
import { DateText, PageHeader, RelatedLinks, Tag, cx, inputCls, selectCls } from '../../components/ui';
import { EXTENT_TEXT } from '../civs/Civs';

const LAYERS = [['civs', 'Civilisations & empires'], ['cities', 'Historical cities'], ['monuments', 'Monuments'], ['events', 'Events'], ['sites', 'Archaeological sites'], ['routes', 'Trade routes']] as const;
type LayerId = (typeof LAYERS)[number][0];
const PRESETS = [-2500, -500, 1, 500, 1000, 1300, 1500, 1700, 1900, 2000];
const CATS: EventCategory[] = ['Political', 'Revolution', 'War', 'Treaty', 'Scientific', 'Cultural', 'Religious', 'Economic', 'Independence', 'Technological', 'Constitutional'];

const EXTENT_LEGEND: [Extent, string][] = [['documented', 'Borders are recorded in sources; ChronoVerse has not drawn them yet.'], ['approximate', 'Only a general extent can be inferred (sites, inscriptions, texts).'], ['disputed', 'Sources or scholars disagree about the territory.'], ['unknown', 'The extent cannot be determined from current evidence.']];

export default function AtlasPage({ query }: { query: URLSearchParams }) {
  const [year, setYear] = useState(300);
  const [allYears, setAllYears] = useState(false);
  const [region, setRegion] = useState('All');
  const [civFilter, setCivFilter] = useState('All');
  const [cat, setCat] = useState('All');
  const [layers, setLayers] = useState<Record<LayerId, boolean>>({ civs: true, cities: true, monuments: true, events: true, sites: false, routes: true });
  const [sel, setSel] = useState<string | null>(null);
  const [focus, setFocus] = useState<[number, number] | null>(null);
  const [q, setQ] = useState('');
  const [mapKey, setMapKey] = useState(0);

  useEffect(() => {
    const f = query.get('focus'); if (!f) return;
    if (f.startsWith('civ:')) { const c = civById.get(f.slice(4)); if (c) { setSel(`civ:${c.id}`); setFocus(c.core); setYear(Math.round(((c.period.start + (c.period.end ?? c.period.start)) / 2)) || 1); } }
    else { const p = placeById.get(f); if (p) { setSel(`place:${p.id}`); setFocus(p.coords); setLayers((l) => ({ ...l, cities: true, sites: true })); setAllYears(true); } }
  }, [query]);

  const win = year < -1000 ? 300 : year < 1000 ? 120 : year < 1800 ? 60 : 30;
  const inYear = (s: number, e?: number) => allYears || (year >= s && year <= (e ?? s));
  const regionOk = (r: string) => region === 'All' || r === region;
  const civOk = (civs?: string[]) => civFilter === 'All' || !!civs?.includes(civFilter);

  const points: GeoPoint[] = useMemo(() => {
    const out: GeoPoint[] = [];
    if (layers.civs) CIVS.filter((c) => regionOk(c.region) && (civFilter === 'All' || c.id === civFilter) && (allYears || activeAt(c.period, year))).forEach((c) => out.push({ id: `civ:${c.id}`, lonlat: c.core, label: c.name.replace(/ \(.*\)/, ''), kind: 'civ', halo: c.extent !== 'documented', size: 28 }));
    if (layers.cities) PLACES.filter((p) => p.kind !== 'archaeological-site' && regionOk(p.region) && civOk(p.civs) && (allYears || !p.founded || p.founded.start <= year)).forEach((p) => out.push({ id: `place:${p.id}`, lonlat: p.coords, label: p.name, kind: 'place' }));
    if (layers.sites) [...PLACES.filter((p) => p.kind === 'archaeological-site'), ...DISCOVERIES].forEach((p) => { const isD = 'finding' in p; if (!regionOk(p.region) || !civOk(p.civs)) return; if (!allYears && isD && p.dates.start > year) return; out.push({ id: `${isD ? 'disc' : 'place'}:${p.id}`, lonlat: p.coords, label: 'title' in p ? p.title : p.name, kind: 'discovery' }); });
    if (layers.monuments) MONUMENTS.filter((m) => regionOk(m.region) && civOk(m.civs) && (allYears || m.period.start <= year)).forEach((m) => out.push({ id: `mon:${m.id}`, lonlat: m.coords, label: m.name, kind: 'monument' }));
    if (layers.events) EVENTS.filter((e) => e.coords && regionOk(e.region) && civOk(e.civs) && (cat === 'All' || e.category === cat) && (allYears || Math.abs(e.date.start - year) <= win || inYear(e.date.start, e.date.end))).forEach((e) => out.push({ id: `event:${e.id}`, lonlat: e.coords!, label: e.title, kind: 'event' }));
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layers, year, allYears, region, civFilter, cat, win]);

  const routes = layers.routes ? ROUTES.filter((r) => allYears || activeAt(r.period, year)).map((r) => ({ id: r.id, label: r.name, points: r.points })) : [];
  const searchHits = q.trim().length > 1 ? [...PLACES.map((p) => ({ key: `place:${p.id}`, label: p.name, sub: p.modern ?? p.region, ll: p.coords })), ...MONUMENTS.map((m) => ({ key: `mon:${m.id}`, label: m.name, sub: m.country, ll: m.coords })), ...CIVS.map((c) => ({ key: `civ:${c.id}`, label: c.name, sub: 'approximate core', ll: c.core }))].filter((x) => x.label.toLowerCase().includes(q.toLowerCase())).slice(0, 6) : [];

  const reset = () => { setYear(300); setAllYears(false); setRegion('All'); setCivFilter('All'); setCat('All'); setSel(null); setFocus(null); setQ(''); setMapKey((k) => k + 1); };
  const [kind, id] = (sel ?? ':').split(':');

  return (
    <>
      <PageHeader kicker="Interactive World History Map" title="The historical atlas">Choose a year and see the civilisations, cities, monuments and events recorded for that moment. Civilisations appear at their approximate centres with a dashed ring for uncertain extent — <strong className="text-parch">ChronoVerse does not invent historical borders.</strong></PageHeader>
      <div className="mx-auto max-w-[1400px] px-4 py-6 md:px-6">
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div>
            <div className="mb-3 flex flex-wrap items-center gap-3 rounded-xl border border-rule2 bg-deep/60 p-3">
              <label className="flex items-center gap-2 text-[13px] text-mist">Year
                <input type="number" className="h-9 w-24 rounded-full border border-rule2 bg-night px-3 text-[14px] text-ivory" value={Math.abs(year)} min={1} max={3500} onChange={(e) => { const v = Math.max(1, Math.abs(Number(e.target.value) || 1)); setYear(year < 0 ? -v : v); setAllYears(false); }} aria-label="Year number" />
                <select className="h-9 rounded-full border border-rule2 bg-night px-2 text-[14px] text-ivory" value={year < 0 ? 'BCE' : 'CE'} onChange={(e) => setYear(e.target.value === 'BCE' ? -Math.abs(year) : Math.abs(year))} aria-label="Era"><option>BCE</option><option>CE</option></select>
              </label>
              <input type="range" min={-3000} max={2025} step={5} value={year} onChange={(e) => { setYear(Number(e.target.value) || 1); setAllYears(false); }} className="min-w-[160px] flex-1" aria-label="Timeline slider" />
              <span className="display w-32 text-right text-[24px] font-semibold text-gold2 tabular">{allYears ? 'All years' : fmtYear(year)}</span>
              <div className="flex w-full flex-wrap gap-1">{PRESETS.map((p) => <button key={p} onClick={() => { setYear(p); setAllYears(false); }} className="rounded-full border border-rule2 px-2.5 py-0.5 text-[12px] text-mist hover:border-gold hover:text-gold">{fmtYear(p)}</button>)}<button onClick={() => setAllYears(!allYears)} className={cx('rounded-full border px-2.5 py-0.5 text-[12px]', allYears ? 'border-gold bg-gold/15 text-gold2' : 'border-rule2 text-mist')}>All years</button></div>
            </div>
            <AtlasMap key={mapKey} height={600} points={points} routes={routes} selected={sel} focus={focus} onPick={(p) => setSel(p.id)} />
            <p className="mt-2 text-[12px] text-fog">{allYears ? 'Showing every record regardless of date.' : `Civilisations active in ${fmtYear(year)}; cities and monuments existing by then; events within ±${win} years.`} {points.length} markers.</p>
          </div>

          <aside className="space-y-4">
            <div className="relative">
              <Search size={15} className="absolute left-3.5 top-3 text-fog" />
              <input className={cx(inputCls, 'pl-10')} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search location" aria-label="Search location" />
              {searchHits.length > 0 && <ul className="absolute left-0 right-0 top-11 z-20 overflow-hidden rounded-xl border border-rule2 bg-navy shadow-xl">{searchHits.map((h) => <li key={h.key}><button onClick={() => { setSel(h.key); setFocus(h.ll); setQ(''); setAllYears(true); }} className="w-full px-4 py-2 text-left text-[14px] hover:bg-deep">{h.label}<span className="block text-[12px] text-fog">{h.sub}</span></button></li>)}</ul>}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select className={selectCls} value={region} onChange={(e) => setRegion(e.target.value)} aria-label="Region filter"><option value="All">All regions</option>{REGIONS.map((r) => <option key={r}>{r}</option>)}</select>
              <select className={selectCls} value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Historical event filter"><option value="All">All events</option>{CATS.map((c) => <option key={c}>{c}</option>)}</select>
              <select className={cx(selectCls, 'col-span-2')} value={civFilter} onChange={(e) => setCivFilter(e.target.value)} aria-label="Civilisation filter"><option value="All">All civilisations</option>{[...CIVS].sort((a, b) => a.name.localeCompare(b.name)).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
            </div>
            <fieldset className="rounded-xl border border-rule2 p-3"><legend className="flex items-center gap-1.5 px-1 text-[12px] font-semibold text-gold"><Layers size={13} />Map layers</legend>
              <div className="grid grid-cols-2 gap-1.5">{LAYERS.map(([k, l]) => <label key={k} className="flex items-center gap-2 text-[13px] text-mist"><input type="checkbox" checked={layers[k]} onChange={() => setLayers({ ...layers, [k]: !layers[k] })} />{l}</label>)}</div>
            </fieldset>
            <button onClick={reset} className="flex items-center gap-1.5 text-[13px] text-gold hover:underline"><RotateCcw size={14} />Reset view and filters</button>
            <InfoPanel kind={kind} id={id} />
            <div className="rounded-xl border border-rule2 p-3 text-[12px] text-mist">
              <p className="mb-1 font-semibold text-gold">How territory is represented</p>
              <ul className="space-y-1">{EXTENT_LEGEND.map(([k, t]) => <li key={k}><span className="text-ivory">{EXTENT_TEXT[k].split(' (')[0]}:</span> {t}</li>)}</ul>
              <p className="mt-2">Trade routes are schematic lines through key cities, not surveyed paths.</p>
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}

function InfoPanel({ kind, id }: { kind: string; id: string }) {
  if (kind === 'civ') {
    const c = civById.get(id); if (!c) return null;
    const rel = related('civ', c.id, c);
    return (
      <div className="parchment rounded-xl p-4 text-ink">
        <p className="text-[11px] font-semibold uppercase text-bronze">Empire / civilisation</p>
        <h2 className="display text-[26px] font-semibold leading-tight">{c.name}</h2>
        <dl className="mt-2 space-y-1.5 text-[13.5px]">
          <div><dt className="inline font-semibold">Historical period: </dt><dd className="inline"><DateText r={c.period} /></dd></div>
          <div><dt className="inline font-semibold">Geographical extent: </dt><dd className="inline">{EXTENT_TEXT[c.extent]}. {c.extentNote}</dd></div>
          {c.capitals && <div><dt className="inline font-semibold">Capital: </dt><dd className="inline">{c.capitals.join(' · ')}</dd></div>}
          {c.rulers && <div><dt className="inline font-semibold">Important rulers: </dt><dd className="inline">{c.rulers.slice(0, 4).join(' · ')}</dd></div>}
          <div><dt className="inline font-semibold">Major developments: </dt><dd className="inline">{c.profile?.riseDecline ?? c.summary}</dd></div>
        </dl>
        <div className="mt-3 space-y-2"><RelatedLinks light title="Related events" items={rel.filter((r) => r.type === 'event')} /><RelatedLinks light title="Related personalities" items={rel.filter((r) => r.type === 'person')} /></div>
        <a href={`#/civilisations/${c.id}`} className="mt-3 inline-block text-[14px] font-medium text-bronze underline">Open full profile</a>
      </div>
    );
  }
  const x = kind === 'place' ? placeById.get(id) : kind === 'mon' ? monumentById.get(id) : kind === 'event' ? eventById.get(id) : kind === 'disc' ? discoveryById.get(id) : undefined;
  if (!x) return <p className="rounded-xl border border-dashed border-rule2 p-4 text-[13px] text-mist">Select a marker to see its details here.</p>;
  const title = 'name' in x ? x.name : x.title;
  const href = kind === 'mon' ? `#/monuments/${id}` : kind === 'event' ? `#/events/${id}` : kind === 'disc' ? `#/discoveries/${id}` : undefined;
  const date = 'date' in x ? x.date : 'period' in x ? x.period : 'founded' in x ? x.founded : 'found' in x ? x.dates : undefined;
  return (
    <div className="rounded-xl border border-rule2 bg-deep/70 p-4">
      <Tag gold>{{ place: 'Historical place', mon: 'Monument', event: 'Event', disc: 'Archaeological site' }[kind]}</Tag>
      <h2 className="display mt-1 text-[24px] font-semibold leading-tight">{title}</h2>
      {date && <p className="text-[13px] text-gold2"><DateText r={date} /></p>}
      <p className="mt-1 text-[14px] text-mist">{x.summary}</p>
      {'civs' in x && x.civs?.length ? <div className="mt-2 flex flex-wrap gap-1">{x.civs.map((c) => <a key={c} href={`#/civilisations/${c}`}><Tag>{civById.get(c)?.name ?? c}</Tag></a>)}</div> : null}
      {href && <a href={href} className="mt-2 inline-block text-[14px] text-gold underline">Open full record</a>}
    </div>
  );
}
