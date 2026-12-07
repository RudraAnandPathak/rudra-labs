import { useMemo, useState } from 'react';
import { Search, Sparkles } from 'lucide-react';
import { PEOPLE, personById, related } from '../../content';
import { REGIONS, type PersonRole } from '../../content/types';
import { fmtLife, fmtRange } from '../../lib/dates';
import { Btn, ConfidenceBadge, DateText, Empty, Interpretations, PageHeader, RelatedLinks, ReviewNote, Sources, Tag, cx, inputCls, selectCls } from '../../components/ui';
import { setQuery } from '../../app/router';
import { useVisit } from '../civs/Civs';
import { NotFound } from '../misc/NotFound';

const ROLES: PersonRole[] = ['Ruler', 'Emperor', 'Scientist', 'Philosopher', 'Mathematician', 'Explorer', 'Artist', 'Writer', 'Reformer', 'Revolutionary', 'Political leader', 'Religious and intellectual figure'];
const sortYear = (p: (typeof PEOPLE)[number]) => p.born?.y ?? p.reign?.start ?? 0;

export function PeopleList({ query }: { query: URLSearchParams }) {
  const [q, setQ] = useState(query.get('q') ?? '');
  const role = query.get('role') ?? 'All', region = query.get('region') ?? 'All';
  const list = useMemo(() => PEOPLE.filter((p) => (role === 'All' || p.roles.includes(role as PersonRole)) && (region === 'All' || p.region === region) && `${p.name} ${p.summary} ${p.origin}`.toLowerCase().includes(q.toLowerCase())).sort((a, b) => sortYear(a) - sortYear(b)), [q, role, region]);
  return (
    <>
      <PageHeader kicker="Historical Personalities" title="People of history">{PEOPLE.length} profiles with dates where known, achievements, associated civilisations and events. Uncertain dates are marked with “c.” and a dotted underline.</PageHeader>
      <div className="mx-auto max-w-[1240px] px-5 py-8">
        <div className="mb-6 flex flex-wrap gap-2">
          <div className="relative w-full max-w-sm"><Search size={16} className="absolute left-3.5 top-3 text-fog" /><input className={cx(inputCls, 'pl-10')} placeholder="Filter by name or keyword" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Filter personalities" /></div>
          <select className={selectCls} value={role} onChange={(e) => setQuery({ role: e.target.value === 'All' ? null : e.target.value })} aria-label="Category"><option>All</option>{ROLES.map((r) => <option key={r}>{r}</option>)}</select>
          <select className={selectCls} value={region} onChange={(e) => setQuery({ region: e.target.value === 'All' ? null : e.target.value })} aria-label="Region"><option value="All">All regions</option>{REGIONS.filter((r) => PEOPLE.some((p) => p.region === r)).map((r) => <option key={r}>{r}</option>)}</select>
          <p className="ml-auto self-center text-[13px] text-fog">{list.length} shown</p>
        </div>
        {list.length === 0 ? <Empty title="No one matches" body="Try another category or region." /> : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((p) => (
              <a key={p.id} href={`#/people/${p.id}`} className="group rounded-xl border border-rule2 bg-deep/50 p-5 hover:border-gold">
                <p className="text-[12px] font-semibold uppercase tracking-wide text-gold">{p.roles.slice(0, 2).join(' · ')}</p>
                <h2 className="display mt-1 text-[23px] font-semibold leading-tight group-hover:text-gold2">{p.name}</h2>
                <p className={cx('text-[13px] text-mist', (p.born?.approx || p.died?.approx) && 'approx')}>{p.born ? `${fmtLife(p.born)} – ${fmtLife(p.died)}` : p.reign ? `reigned ${fmtRange(p.reign)}` : 'Dates unknown'}</p>
                <p className="mt-2 line-clamp-3 text-[14px] text-mist">{p.summary}</p>
              </a>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

export function PersonPage({ id }: { id: string }) {
  const p = personById.get(id);
  useVisit('person', id);
  if (!p) return <NotFound what="personality" />;
  const rel = related('person', p.id, p);
  return (
    <article>
      <header className="night-grain border-b border-rule px-5 pb-8 pt-10 md:px-10">
        <div className="mx-auto max-w-[1100px]">
          <a href="#/people" className="text-[13px] text-gold hover:underline">← Historical Personalities</a>
          <p className="mt-4 text-[13px] font-medium uppercase tracking-wide text-gold">{p.roles.join(' · ')}</p>
          <h1 className="display mt-1 text-[clamp(38px,6vw,60px)] font-semibold leading-[1.02] text-parch">{p.name}</h1>
          <p className="mt-3 max-w-[70ch] text-[17px] text-mist">{p.summary}</p>
          <div className="mt-4 flex flex-wrap gap-2"><ConfidenceBadge c={p.confidence} /><Tag>{p.region}</Tag></div>
          <div className="mt-5"><Btn variant="ghost" href={`#/ai?q=${encodeURIComponent(`Research summary: ${p.name}`)}`}><Sparkles size={16} />Research with ChronoVerse AI</Btn></div>
        </div>
      </header>
      <div className="parchment px-5 py-10 md:px-10">
        <div className="mx-auto grid max-w-[1100px] gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-7 text-ink">
            <dl className="grid gap-4 rounded-xl border border-sepia/20 bg-ivory/60 p-5 sm:grid-cols-2">
              <div><dt className="text-[12px] font-semibold uppercase tracking-wide text-bronze">Born</dt><dd className={cx('mt-1', p.born?.approx && 'approx')}>{fmtLife(p.born)}{p.born?.note && <span className="mt-1 block text-[13px] text-sepia">{p.born.note}</span>}</dd></div>
              <div><dt className="text-[12px] font-semibold uppercase tracking-wide text-bronze">Died</dt><dd className={cx('mt-1', p.died?.approx && 'approx')}>{fmtLife(p.died)}{p.died?.note && <span className="mt-1 block text-[13px] text-sepia">{p.died.note}</span>}</dd></div>
              {p.reign && <div><dt className="text-[12px] font-semibold uppercase tracking-wide text-bronze">Reign / office</dt><dd className="mt-1"><DateText r={p.reign} /></dd></div>}
              <div><dt className="text-[12px] font-semibold uppercase tracking-wide text-bronze">Geographical origin</dt><dd className="mt-1">{p.origin}</dd></div>
            </dl>
            <section className="prose-hist"><h2 className="display text-[26px] font-semibold text-sepia">Achievements and contributions</h2><ul className="mt-2 list-disc space-y-1 pl-6">{p.achievements.map((a) => <li key={a}>{a}</li>)}</ul></section>
            <section className="prose-hist"><h2 className="display text-[26px] font-semibold text-sepia">Historical significance</h2><p className="mt-1">{p.significance}</p></section>
            <Interpretations items={p.interpretations} light />
          </div>
          <aside className="space-y-6">
            <RelatedLinks light title="Civilisations, events and records" items={rel} />
            <div><p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-bronze">Sources</p><Sources keys={p.sources} light /></div>
            <ReviewNote updated={p.updated} light />
          </aside>
        </div>
      </div>
    </article>
  );
}
