import { useEffect, useMemo, useState } from 'react';
import { Search, Scale, Sparkles, MapPin } from 'lucide-react';
import { CIVS, civById, ref, related } from '../../content';
import { REGIONS, type Civilisation, type Extent } from '../../content/types';
import { AtlasMap } from '../../components/geo';
import { Btn, ConfidenceBadge, DateText, Empty, Interpretations, PageHeader, RelatedLinks, ReviewNote, Sources, Tag, cx, inputCls, selectCls } from '../../components/ui';
import { setQuery } from '../../app/router';
import { useApp } from '../../store/app';
import { NotFound } from '../misc/NotFound';

export const EXTENT_TEXT: Record<Extent, string> = {
  documented: 'Documented territory (borders known from records; not drawn yet)',
  approximate: 'Approximate territorial extent',
  disputed: 'Disputed territory',
  unknown: 'Unknown boundaries',
};

export function useVisit(type: Parameters<typeof ref>[0], id: string) {
  const visit = useApp((s) => s.visit);
  useEffect(() => { const r = ref(type, id); if (r) visit(r); }, [type, id, visit]);
}

const KINDS = ['civilisation', 'empire', 'dynasty', 'kingdom', 'sultanate', 'confederacy', 'period'];

export function CivList({ query }: { query: URLSearchParams }) {
  const [q, setQ] = useState(query.get('q') ?? '');
  const region = query.get('region') ?? 'All', kind = query.get('kind') ?? 'All';
  const list = useMemo(() => CIVS.filter((c) => (region === 'All' || c.region === region) && (kind === 'All' || c.kind === kind) && `${c.name} ${c.summary} ${c.location}`.toLowerCase().includes(q.toLowerCase())).sort((a, b) => a.period.start - b.period.start), [q, region, kind]);
  const regions = REGIONS.filter((r) => CIVS.some((c) => c.region === r));
  return (
    <>
      <PageHeader kicker="Civilisation Explorer" title="Civilisations, empires and kingdoms">
        {CIVS.length} records, ordered by start date. {CIVS.filter((c) => c.profile).length} have full fourteen-part profiles; the rest are shorter entries clearly marked as such.
      </PageHeader>
      <div className="mx-auto max-w-[1240px] px-5 py-8">
        <div className="mb-6 flex flex-wrap gap-2">
          <div className="relative w-full max-w-sm"><Search size={16} className="absolute left-3.5 top-3 text-fog" /><input className={cx(inputCls, 'pl-10')} placeholder="Filter by name, place or keyword" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Filter civilisations" /></div>
          <select className={selectCls} value={region} onChange={(e) => setQuery({ region: e.target.value === 'All' ? null : e.target.value })} aria-label="Region"><option value="All">All regions</option>{regions.map((r) => <option key={r}>{r}</option>)}</select>
          <select className={selectCls} value={kind} onChange={(e) => setQuery({ kind: e.target.value === 'All' ? null : e.target.value })} aria-label="Type"><option>All</option>{KINDS.map((k) => <option key={k} value={k}>{k[0].toUpperCase() + k.slice(1)}</option>)}</select>
          <p className="ml-auto self-center text-[13px] text-fog">{list.length} shown</p>
        </div>
        {list.length === 0 ? <Empty title="Nothing matches" body="Try another region, type or keyword." /> : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((c) => (
              <a key={c.id} href={`#/civilisations/${c.id}`} className="group flex flex-col rounded-xl border border-rule2 bg-deep/50 p-5 transition-colors hover:border-gold">
                <div className="flex items-center justify-between gap-2"><span className="text-[12px] font-semibold uppercase tracking-wide text-gold">{c.region}</span>{c.profile ? <Tag gold>Full profile</Tag> : <Tag>Short entry</Tag>}</div>
                <h2 className="display mt-1 text-[24px] font-semibold leading-tight group-hover:text-gold2">{c.name}</h2>
                <p className="text-[13px] text-mist"><DateText r={c.period} /> · {c.kind}</p>
                <p className="mt-2 line-clamp-3 text-[14px] text-mist">{c.summary}</p>
              </a>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

const SECTIONS: [keyof NonNullable<Civilisation['profile']>, string][] = [
  ['intro', 'Introduction'], ['political', 'Political organisation'], ['economy', 'Economy'], ['society', 'Society'], ['culture', 'Culture'],
  ['architecture', 'Architecture'], ['science', 'Scientific achievements'], ['technology', 'Technology'], ['military', 'Military organisation'], ['trade', 'Trade'],
  ['riseDecline', 'Rise and decline'], ['legacy', 'Historical legacy'],
];

export function CivProfilePage({ id }: { id: string }) {
  const c = civById.get(id);
  useVisit('civ', id);
  if (!c) return <NotFound what="civilisation" />;
  const rel = related('civ', c.id, c);
  const people = rel.filter((r) => r.type === 'person'), events = rel.filter((r) => r.type === 'event'), others = rel.filter((r) => r.type !== 'person' && r.type !== 'event');
  return (
    <article>
      <header className="night-grain border-b border-rule px-5 pb-8 pt-10 md:px-10">
        <div className="mx-auto max-w-[1240px]">
          <a href="#/civilisations" className="text-[13px] text-gold hover:underline">← Civilisation Explorer</a>
          <p className="mt-4 text-[13px] font-medium uppercase tracking-wide text-gold">{c.region} · {c.kind}</p>
          <h1 className="display mt-1 text-[clamp(38px,6vw,64px)] font-semibold leading-[1.02] text-parch [text-wrap:balance]">{c.name}</h1>
          <p className="mt-3 max-w-[70ch] text-[17px] text-mist">{c.summary}</p>
          <div className="mt-4 flex flex-wrap items-center gap-2"><ConfidenceBadge c={c.confidence} /><Tag>{EXTENT_TEXT[c.extent]}</Tag>{c.india && <Tag gold>Indian History</Tag>}</div>
          <div className="mt-5 flex flex-wrap gap-2">
            <Btn href={`#/compare?ids=${c.id}${c.id === 'maurya' ? ',roman-empire' : ''}`}><Scale size={16} />Compare</Btn>
            <Btn href={`#/atlas?focus=civ:${c.id}`}><MapPin size={16} />Show on atlas</Btn>
            <Btn variant="ghost" href={`#/ai?q=${encodeURIComponent(`Give an overview of the ${c.name}`)}`}><Sparkles size={16} />Ask ChronoVerse AI</Btn>
          </div>
        </div>
      </header>
      <div className="parchment px-5 py-10 md:px-10">
        <div className="mx-auto grid max-w-[1240px] gap-10 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="space-y-8">
            <dl className="grid gap-4 rounded-xl border border-sepia/20 bg-ivory/60 p-5 sm:grid-cols-2">
              <div><dt className="text-[12px] font-semibold uppercase tracking-wide text-bronze">Historical period</dt><dd className="mt-1 text-[16px]"><DateText r={c.period} />{c.period.debated && <span className="mt-1 block text-[13px] text-sepia">{c.period.debated}</span>}</dd></div>
              <div><dt className="text-[12px] font-semibold uppercase tracking-wide text-bronze">Geographical location</dt><dd className="mt-1 text-[16px]">{c.location}</dd></div>
              {c.capitals && <div><dt className="text-[12px] font-semibold uppercase tracking-wide text-bronze">Capital(s)</dt><dd className="mt-1 text-[15px]">{c.capitals.join(' · ')}</dd></div>}
              <div><dt className="text-[12px] font-semibold uppercase tracking-wide text-bronze">Territorial extent</dt><dd className="mt-1 text-[15px]">{c.extentNote}</dd></div>
              {c.rulers && <div className="sm:col-span-2"><dt className="text-[12px] font-semibold uppercase tracking-wide text-bronze">Important rulers</dt><dd className="mt-1 text-[15px]">{c.rulers.join(' · ')}</dd></div>}
            </dl>
            {c.profile ? (
              <div className="prose-hist space-y-7 text-ink">
                {SECTIONS.map(([k, label], i) => (
                  <section key={k} id={k}>
                    <h2 className="display mb-1.5 text-[26px] font-semibold text-sepia"><span className="mr-2 text-[18px] text-bronze tabular">{String(i + 1).padStart(2, '0')}</span>{label}</h2>
                    <p>{c.profile![k]}</p>
                  </section>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-bronze/40 bg-ivory/40 p-6 text-[15px] text-sepia">
                <p className="display text-[22px] font-semibold text-ink">Short entry</p>
                <p className="mt-1">A full fourteen-part profile (politics, economy, society, culture, architecture, science and more) has not been written for this record yet. The summary, dates, location and sources above are available; related records are linked alongside.</p>
              </div>
            )}
            <Interpretations items={c.interpretations} light />
          </div>
          <aside className="space-y-6">
            <div className="overflow-hidden rounded-xl border border-sepia/20">
              <AtlasMap height={240} points={[{ id: c.id, lonlat: c.core, label: c.name, kind: 'civ', halo: c.extent !== 'documented', size: 30 }]} focus={c.core} />
              <p className="bg-ivory/70 px-3 py-2 text-[12px] text-sepia">Point marks the approximate core{c.extent !== 'documented' ? '; the dashed ring signals uncertain extent, not a border' : ''}.</p>
            </div>
            {people.length > 0 && <RelatedLinks light title="Important personalities" items={people} />}
            {events.length > 0 && <RelatedLinks light title="Major events" items={events} />}
            {others.length > 0 && <RelatedLinks light title="Monuments, places and documents" items={others} />}
            <div><p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-bronze">Sources and further reading</p><Sources keys={c.sources} light /></div>
            <ReviewNote updated={c.updated} light />
          </aside>
        </div>
      </div>
    </article>
  );
}
