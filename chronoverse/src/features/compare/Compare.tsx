import { CIVS, civById } from '../../content';
import type { Civilisation } from '../../content/types';
import { fmtRange, fmtYear, overlap, yearsBetween } from '../../lib/dates';
import { AtlasMap, kmBetween } from '../../components/geo';
import { DateText, PageHeader, Sources, cx, selectCls } from '../../components/ui';
import { setQuery } from '../../app/router';

const DIMS: [string, (c: Civilisation) => string | undefined][] = [
  ['Historical period', (c) => fmtRange(c.period)],
  ['Geography', (c) => c.location],
  ['Political structure', (c) => c.profile?.political],
  ['Economy', (c) => c.profile?.economy],
  ['Military organisation', (c) => c.profile?.military],
  ['Architecture', (c) => c.profile?.architecture],
  ['Science', (c) => c.profile?.science],
  ['Technology', (c) => c.profile?.technology],
  ['Culture', (c) => c.profile?.culture],
  ['Trade', (c) => c.profile?.trade],
  ['Social organisation', (c) => c.profile?.society],
  ['Historical legacy', (c) => c.profile?.legacy],
];
const COLORS = ['#c9a45c', '#7fb59a', '#c0674a'];

export function ComparePage({ query }: { query: URLSearchParams }) {
  const ids = (query.get('ids') ?? 'maurya,roman-empire').split(',').filter((x) => civById.has(x)).slice(0, 3);
  const civs = ids.map((i) => civById.get(i)!);
  const setIds = (next: string[]) => setQuery({ ids: next.join(',') });
  const options = [...CIVS].sort((a, b) => a.name.localeCompare(b.name));
  const lo = Math.min(...civs.map((c) => c.period.start)) , hi = Math.max(...civs.map((c) => c.period.end ?? 2025));
  const span = Math.max(hi - lo, 1);
  const pairs = civs.flatMap((a, i) => civs.slice(i + 1).map((b) => ({ a, b, o: overlap(a.period, b.period), km: kmBetween(a.core, b.core) })));

  return (
    <>
      <PageHeader kicker="Civilisation Comparison" title="Compare civilisations">Set two or three civilisations side by side across eleven dimensions. Comparisons describe differences in context; ChronoVerse does not rank civilisations.</PageHeader>
      <div className="mx-auto max-w-[1300px] px-5 py-8">
        <div className="flex flex-wrap items-center gap-2">
          {[0, 1, 2].map((slot) => (
            <select key={slot} className={cx(selectCls, 'max-w-[260px]')} value={ids[slot] ?? ''} aria-label={`Civilisation ${slot + 1}`}
              onChange={(e) => { const next = [...ids]; if (e.target.value) next[slot] = e.target.value; else next.splice(slot, 1); setIds([...new Set(next.filter(Boolean))]); }}>
              <option value="">{slot < 2 ? 'Choose…' : '+ Add a third (optional)'}</option>
              {options.map((c) => <option key={c.id} value={c.id}>{c.name}{c.profile ? '' : ' (short entry)'}</option>)}
            </select>
          ))}
        </div>
        {civs.length < 2 ? <p className="mt-8 text-mist">Choose at least two civilisations.</p> : (
          <>
            <section className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
              <div className="rounded-xl border border-rule2 bg-deep/50 p-5">
                <h2 className="display text-[24px] font-semibold text-gold2">Historical timeline</h2>
                <div className="relative mt-4 space-y-3">
                  {civs.map((c, i) => (
                    <div key={c.id}>
                      <p className="text-[13px]"><span className="font-semibold" style={{ color: COLORS[i] }}>{c.name}</span> <span className="text-fog"><DateText r={c.period} /></span></p>
                      <div className="relative mt-1 h-3 rounded-full bg-night"><div className="absolute top-0 h-3 rounded-full" style={{ left: `${((c.period.start - lo) / span) * 100}%`, width: `${Math.max((((c.period.end ?? 2025) - c.period.start) / span) * 100, 1)}%`, background: COLORS[i] }} /></div>
                    </div>
                  ))}
                  <div className="flex justify-between text-[11px] text-fog"><span>{fmtYear(lo)}</span><span>{fmtYear(hi)}</span></div>
                </div>
                <ul className="mt-4 space-y-1 text-[14px] text-mist">
                  {pairs.map(({ a, b, o, km }) => <li key={a.id + b.id}>{a.name} and {b.name}: {o ? <>contemporaries for about <strong className="text-ivory">{yearsBetween(o[0], o[1]).toLocaleString()} years</strong> ({fmtYear(o[0])} – {fmtYear(o[1])})</> : 'never contemporaries'}; cores about <strong className="text-ivory">{Math.round(km / 100) * 100} km</strong> apart.</li>)}
                </ul>
                <p className="mt-2 text-[11px] text-fog">Overlaps use the approximate dates in each record.</p>
              </div>
              <div><AtlasMap height={320} points={civs.map((c, i) => ({ id: c.id, lonlat: c.core, label: c.name, kind: 'civ', color: COLORS[i], halo: true, size: 26 }))} /></div>
            </section>

            <div className="mt-8 overflow-x-auto rounded-xl border border-rule2 scroll-thin">
              <table className="w-full min-w-[760px] text-[14px]">
                <thead className="bg-navy text-left"><tr><th className="w-44 px-4 py-3 text-[12px] font-semibold uppercase tracking-wide text-fog">Dimension</th>{civs.map((c, i) => <th key={c.id} className="px-4 py-3"><a href={`#/civilisations/${c.id}`} className="display text-[22px] font-semibold hover:underline" style={{ color: COLORS[i] }}>{c.name}</a></th>)}</tr></thead>
                <tbody>
                  <tr className="border-t border-rule align-top"><td className="px-4 py-3 font-semibold text-gold">Major rulers</td>{civs.map((c) => <td key={c.id} className="px-4 py-3 text-mist">{c.rulers?.join(' · ') ?? <span className="italic text-fog">Not recorded</span>}</td>)}</tr>
                  <tr className="border-t border-rule align-top"><td className="px-4 py-3 font-semibold text-gold">Capitals</td>{civs.map((c) => <td key={c.id} className="px-4 py-3 text-mist">{c.capitals?.join(' · ') ?? <span className="italic text-fog">Not recorded</span>}</td>)}</tr>
                  {DIMS.map(([label, get]) => (
                    <tr key={label} className="border-t border-rule align-top">
                      <td className="px-4 py-3 font-semibold text-gold">{label}</td>
                      {civs.map((c) => { const v = get(c); return <td key={c.id} className="px-4 py-3 leading-relaxed text-mist">{v ?? <span className="italic text-fog">Not yet documented in ChronoVerse (short entry)</span>}</td>; })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-8 grid gap-6 md:grid-cols-3">{civs.map((c, i) => <div key={c.id}><p className="mb-2 text-[13px] font-semibold" style={{ color: COLORS[i] }}>Sources — {c.name}</p><Sources keys={c.sources} /></div>)}</div>
          </>
        )}
      </div>
    </>
  );
}
