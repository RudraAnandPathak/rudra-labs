import { useMemo, useState } from 'react';
import { CIVS, EVENTS, MONUMENTS, PEOPLE, PLACES } from '../../content';
import type { IndiaEra } from '../../content/types';
import { activeAt, fmtYear } from '../../lib/dates';
import { AtlasMap, type GeoPoint } from '../../components/geo';
import { DateText, Tag, cx } from '../../components/ui';
import { setQuery, go } from '../../app/router';
import { Emblem } from '../monuments/Monuments';

const ERAS: [IndiaEra, string, string][] = [
  ['ancient', 'Ancient India', 'From the Indus cities to the Guptas and the Sangam age'],
  ['early-medieval', 'Early Medieval India', 'Harsha, the Pallavas, Chalukyas, Rashtrakutas, Palas, Cholas and Rajput kingdoms'],
  ['medieval', 'Medieval India', 'The Delhi Sultanate, Vijayanagara, Bahmanis, Mughals, Marathas and the Sikh Empire'],
  ['colonial', 'Colonial India', 'European companies, British expansion, 1857 and the freedom movement'],
  ['modern', 'Modern India', 'Independence, the Constitution and the Republic'],
];
const TABS = [['overview', 'Overview'], ['dynasties', 'Dynasties timeline'], ['map', 'Map of kingdoms'], ['freedom', 'Freedom movement'], ['constitution', 'Constitutional history'], ['monuments', 'Monuments'], ['people', 'Personalities'], ['debates', 'Debates']] as const;
const ERA_COLOR: Record<IndiaEra, string> = { ancient: '#c9a45c', 'early-medieval': '#9c6b3c', medieval: '#c0674a', colonial: '#7d8ca1', modern: '#7fb59a' };

const INDIA_CIVS = CIVS.filter((c) => c.india).sort((a, b) => a.period.start - b.period.start);
const indiaEvents = (k: 'freedom' | 'constitution' | 'dynasties' | 'modern') => EVENTS.filter((e) => e.india?.includes(k)).sort((a, b) => a.date.start - b.date.start || (a.date.md ?? '').localeCompare(b.date.md ?? ''));

function DynastyChart() {
  const lo = -700, hi = 1960;
  const pct = (y: number) => ((Math.max(lo, Math.min(hi, y)) - lo) / (hi - lo)) * 100;
  const ticks = [-600, -300, 1, 300, 600, 900, 1200, 1500, 1800];
  return (
    <div className="overflow-x-auto scroll-thin">
      <div className="min-w-[760px]">
        <div className="relative ml-56 h-6 border-b border-rule2">{ticks.map((t) => <span key={t} className="absolute -translate-x-1/2 text-[11px] text-fog" style={{ left: `${pct(t)}%` }}>{fmtYear(t, false)}</span>)}</div>
        <ul>
          {INDIA_CIVS.filter((c) => c.india !== 'modern').map((c) => {
            const s = c.period.start, e = c.period.end ?? 1950;
            const clipped = s < lo;
            return (
              <li key={c.id} className="flex items-center border-b border-rule/60">
                <a href={`#/civilisations/${c.id}`} className="w-56 shrink-0 truncate py-1.5 pr-3 text-[13px] text-mist hover:text-gold">{c.name}</a>
                {e < lo ? <div className="flex-1 py-1.5 text-[12px] text-fog">◀ {fmtYear(s)} – {fmtYear(e)} (before the chart's range){c.period.approx ? ', approximate' : ''}</div> : <div className="relative h-7 flex-1">
                  {ticks.map((t) => <span key={t} className="absolute top-0 h-full w-px bg-rule/50" style={{ left: `${pct(t)}%` }} />)}
                  <a href={`#/civilisations/${c.id}`} title={`${c.name}: ${fmtYear(s)} – ${fmtYear(e)}${c.period.approx ? ' (approximate)' : ''}`}
                    className="absolute top-1.5 h-4 rounded-sm" style={{ left: `${pct(s)}%`, width: `${Math.max(pct(e) - pct(s), 0.6)}%`, background: c.period.approx ? `linear-gradient(90deg, ${ERA_COLOR[c.india!]}55, ${ERA_COLOR[c.india!]} 20%, ${ERA_COLOR[c.india!]} 80%, ${ERA_COLOR[c.india!]}55)` : ERA_COLOR[c.india!] }}>
                    {clipped && <span className="absolute -left-1 top-0 text-[11px] leading-4 text-night">◀</span>}
                  </a>
                </div>}
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-[12px] text-fog">Faded ends mark approximate dates. ◀ marks records that begin before 700 BCE (e.g. the Indus civilisation, c. 3300 BCE). Overlapping bars reflect real coexistence of regional powers.</p>
      </div>
    </div>
  );
}

function YearRail({ items }: { items: typeof EVENTS }) {
  return (
    <ol className="relative space-y-4 border-l border-gold/40 pl-6">
      {items.map((e) => (
        <li key={e.id} className="relative">
          <span className="absolute -left-[31px] top-1.5 h-3 w-3 rounded-full border-2 border-gold bg-night" />
          <p className="display text-[20px] font-semibold text-gold2"><DateText r={e.date} /></p>
          <a href={`#/events/${e.id}`} className="text-[17px] font-semibold hover:text-gold">{e.title}</a>
          <p className="mt-0.5 max-w-[70ch] text-[14px] text-mist">{e.summary}</p>
        </li>
      ))}
    </ol>
  );
}

function KingdomMap() {
  const [year, setYear] = useState(1000);
  const pts: GeoPoint[] = useMemo(() => [
    ...INDIA_CIVS.filter((c) => c.india !== 'modern' && activeAt(c.period, year)).map((c) => ({ id: c.id, lonlat: c.core, label: c.name.replace(/ \(.*\)/, ''), kind: 'civ', halo: true, size: 24 })),
    ...PLACES.filter((p) => p.region === 'South Asia').map((p) => ({ id: `p-${p.id}`, lonlat: p.coords, label: p.name, kind: 'place' })),
  ], [year]);
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-3 text-[14px] text-mist">Year <input type="range" min={-700} max={1947} value={year} onChange={(e) => setYear(Number(e.target.value) || 1)} className="w-64" aria-label="Year" /></label>
        <span className="display text-[26px] font-semibold text-gold2 tabular">{fmtYear(year || 1)}</span>
        <span className="text-[13px] text-fog">{pts.filter((p) => p.kind === 'civ').length} polities active</span>
      </div>
      <AtlasMap height={520} points={pts} focus={[79, 22]} onPick={(p) => go(p.id.startsWith('p-') ? `#/atlas?focus=${p.id.slice(2)}` : `#/civilisations/${p.id}`)} />
      <p className="mt-2 text-[12px] text-fog">Each ring marks a polity's approximate core region — the dashed circle is deliberately not a border. Several polities often coexisted.</p>
    </div>
  );
}

export function IndiaPage({ query }: { query: URLSearchParams }) {
  const tab = (query.get('tab') ?? 'overview') as (typeof TABS)[number][0];
  const debates = [...INDIA_CIVS.flatMap((c) => (c.interpretations ?? []).map((i) => ({ ...i, href: `#/civilisations/${c.id}`, where: c.name }))), ...EVENTS.filter((e) => e.region === 'South Asia').flatMap((e) => (e.interpretations ?? []).map((i) => ({ ...i, href: `#/events/${e.id}`, where: e.title }))), ...PEOPLE.filter((p) => p.region === 'South Asia').flatMap((p) => (p.interpretations ?? []).map((i) => ({ ...i, href: `#/people/${p.id}`, where: p.name })))];
  return (
    <>
      <header className="parchment border-b border-sepia/20 px-5 pb-8 pt-10 md:px-10">
        <div className="mx-auto max-w-[1240px]">
          <p className="text-[13px] font-semibold text-bronze">Indian History</p>
          <h1 className="display mt-1 text-[clamp(38px,6vw,64px)] font-semibold leading-[1.02] text-ink">Five thousand years of the Indian subcontinent</h1>
          <p className="mt-3 max-w-[70ch] text-[17px] text-sepia">From the planned cities of the Indus to the Republic of India — dynasties, the freedom movement, the Constitution, monuments and the people behind them, with the debates historians still have.</p>
          <nav className="mt-6 flex flex-wrap gap-1.5" aria-label="Indian History sections">
            {TABS.map(([id, label]) => <button key={id} onClick={() => setQuery({ tab: id === 'overview' ? null : id })} className={cx('rounded-full border px-3.5 py-1.5 text-[14px]', tab === id ? 'border-bronze bg-bronze text-ivory' : 'border-sepia/30 text-sepia hover:border-bronze')}>{label}</button>)}
          </nav>
        </div>
      </header>
      <div className="mx-auto max-w-[1240px] px-5 py-10">
        {tab === 'overview' && (
          <div className="space-y-10">
            {ERAS.map(([era, title, blurb]) => (
              <section key={era}>
                <h2 className="display text-[32px] font-semibold text-parch">{title}</h2>
                <p className="text-mist">{blurb}</p>
                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {INDIA_CIVS.filter((c) => c.india === era).map((c) => (
                    <a key={c.id} href={`#/civilisations/${c.id}`} className="rounded-xl border border-rule2 bg-deep/50 p-4 hover:border-gold" style={{ borderLeft: `4px solid ${ERA_COLOR[era]}` }}>
                      <p className="font-semibold">{c.name}</p><p className="text-[13px] text-gold2"><DateText r={c.period} /></p><p className="mt-1 line-clamp-2 text-[13px] text-mist">{c.summary}</p>
                    </a>
                  ))}
                  {era === 'colonial' && indiaEvents('freedom').slice(0, 2).map((e) => <a key={e.id} href={`#/events/${e.id}`} className="rounded-xl border border-rule2 bg-deep/50 p-4 hover:border-gold"><p className="font-semibold">{e.title}</p><p className="text-[13px] text-gold2"><DateText r={e.date} /></p></a>)}
                </div>
              </section>
            ))}
          </div>
        )}
        {tab === 'dynasties' && <><h2 className="display mb-4 text-[32px] font-semibold text-parch">Indian dynasties timeline</h2><DynastyChart /><div className="mt-8"><h3 className="display text-[24px] font-semibold text-gold2">Dynastic turning points</h3><div className="mt-3"><YearRail items={indiaEvents('dynasties')} /></div></div></>}
        {tab === 'map' && <><h2 className="display mb-4 text-[32px] font-semibold text-parch">Interactive map of historical Indian kingdoms</h2><KingdomMap /></>}
        {tab === 'freedom' && <><h2 className="display mb-1 text-[32px] font-semibold text-parch">Freedom movement timeline</h2><p className="mb-6 text-mist">From the first battles of Company expansion to independence and partition.</p><YearRail items={indiaEvents('freedom')} /></>}
        {tab === 'constitution' && (
          <>
            <h2 className="display mb-1 text-[32px] font-semibold text-parch">Indian constitutional history</h2>
            <p className="mb-6 max-w-[70ch] text-mist">From colonial legislation to the Constituent Assembly, the Republic and landmark amendments and judgments. The authoritative current text is published by the <a className="text-gold underline" href="https://legislative.gov.in/constitution-of-india/" target="_blank" rel="noreferrer">Legislative Department, Government of India</a>.</p>
            <YearRail items={indiaEvents('constitution')} />
            <a href="#/archive/doc-constitution-india" className="mt-6 inline-block text-gold underline">The original calligraphed Constitution — archive record</a>
          </>
        )}
        {tab === 'monuments' && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {MONUMENTS.filter((m) => m.country === 'India').map((m) => <a key={m.id} href={`#/monuments/${m.id}`} className="overflow-hidden rounded-xl border border-rule2 bg-deep/50 hover:border-gold"><Emblem id={m.id} className="h-32 w-full" /><div className="p-4"><p className="display text-[22px] font-semibold">{m.name}</p><p className="text-[13px] text-mist"><DateText r={m.period} /> · {m.location}</p></div></a>)}
          </div>
        )}
        {tab === 'people' && (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {PEOPLE.filter((p) => p.region === 'South Asia').sort((a, b) => (a.born?.y ?? a.reign?.start ?? 0) - (b.born?.y ?? b.reign?.start ?? 0)).map((p) => <a key={p.id} href={`#/people/${p.id}`} className="rounded-xl border border-rule2 bg-deep/50 p-4 hover:border-gold"><p className="text-[12px] text-gold">{p.roles.slice(0, 2).join(' · ')}</p><p className="display text-[22px] font-semibold">{p.name}</p><p className="line-clamp-2 text-[13px] text-mist">{p.summary}</p></a>)}
          </div>
        )}
        {tab === 'debates' && (
          <div className="space-y-4">
            <p className="max-w-[70ch] text-mist">Areas where historians' interpretations differ. ChronoVerse presents the main positions rather than a single verdict.</p>
            {debates.map((d, i) => <section key={i} className="rounded-xl border border-rule2 bg-deep/50 p-5"><p className="text-[12px] text-gold"><a href={d.href} className="hover:underline">{d.where}</a></p><h3 className="text-[18px] font-semibold">{d.topic}</h3><ul className="mt-2 list-disc space-y-1 pl-5 text-[15px] text-mist">{d.views.map((v) => <li key={v}>{v}</li>)}</ul></section>)}
          </div>
        )}
        <div className="mt-10 flex flex-wrap gap-2"><Tag>{INDIA_CIVS.length} polities and periods</Tag><Tag>{EVENTS.filter((e) => e.region === 'South Asia').length} events</Tag><Tag>{PEOPLE.filter((p) => p.region === 'South Asia').length} personalities</Tag></div>
      </div>
    </>
  );
}
