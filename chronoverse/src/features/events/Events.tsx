import { useMemo, useState } from 'react';
import { Search, ArrowLeft, ArrowRight, Sparkles, MapPin } from 'lucide-react';
import { EVENTS, eventById, related } from '../../content';
import { REGIONS, type EventCategory } from '../../content/types';
import { fmtYear } from '../../lib/dates';
import { Btn, ConfidenceBadge, DateText, Empty, Interpretations, PageHeader, RelatedLinks, ReviewNote, Sources, Tag, cx, inputCls, selectCls } from '../../components/ui';
import { setQuery } from '../../app/router';
import { useVisit } from '../civs/Civs';
import { NotFound } from '../misc/NotFound';

const CATS: EventCategory[] = ['Political', 'Revolution', 'War', 'Treaty', 'Scientific', 'Cultural', 'Religious', 'Economic', 'Independence', 'Technological', 'Constitutional'];
const SORTED = [...EVENTS].sort((a, b) => a.date.start - b.date.start || (a.date.md ?? '').localeCompare(b.date.md ?? ''));

export function EventList({ query }: { query: URLSearchParams }) {
  const [q, setQ] = useState(query.get('q') ?? '');
  const cat = query.get('category') ?? 'All', region = query.get('region') ?? 'All';
  const list = useMemo(() => SORTED.filter((e) => (cat === 'All' || e.category === cat) && (region === 'All' || e.region === region) && `${e.title} ${e.summary} ${e.location}`.toLowerCase().includes(q.toLowerCase())), [q, cat, region]);
  return (
    <>
      <PageHeader kicker="Historical Events Explorer" title="Events that changed the world">{EVENTS.length} events with background, causes, developments, consequences and — where historians disagree — competing interpretations.</PageHeader>
      <div className="mx-auto max-w-[1240px] px-5 py-8">
        <div className="mb-6 flex flex-wrap gap-2">
          <div className="relative w-full max-w-sm"><Search size={16} className="absolute left-3.5 top-3 text-fog" /><input className={cx(inputCls, 'pl-10')} placeholder="Filter events" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Filter events" /></div>
          <select className={selectCls} value={cat} onChange={(e) => setQuery({ category: e.target.value === 'All' ? null : e.target.value })} aria-label="Category"><option>All</option>{CATS.map((c) => <option key={c}>{c}</option>)}</select>
          <select className={selectCls} value={region} onChange={(e) => setQuery({ region: e.target.value === 'All' ? null : e.target.value })} aria-label="Region"><option value="All">All regions</option>{REGIONS.filter((r) => EVENTS.some((e) => e.region === r)).map((r) => <option key={r}>{r}</option>)}</select>
          <p className="ml-auto self-center text-[13px] text-fog">{list.length} shown</p>
        </div>
        {list.length === 0 ? <Empty title="No events match" body="Try another category or region." /> : (
          <ol className="relative space-y-3 border-l border-gold/30 pl-6">
            {list.map((e) => (
              <li key={e.id} className="relative">
                <span className="absolute -left-[31px] top-5 h-3 w-3 rounded-full border-2 border-gold bg-night" aria-hidden />
                <a href={`#/events/${e.id}`} className="block rounded-xl border border-rule2 bg-deep/50 p-4 hover:border-gold">
                  <div className="flex flex-wrap items-center gap-2"><span className="display text-[20px] font-semibold text-gold2"><DateText r={e.date} /></span><Tag>{e.category}</Tag><span className="text-[12px] text-fog">{e.region}</span></div>
                  <p className="mt-1 text-[17px] font-semibold">{e.title}</p>
                  <p className="mt-1 text-[14px] text-mist">{e.summary}</p>
                </a>
              </li>
            ))}
          </ol>
        )}
      </div>
    </>
  );
}

const Block = ({ title, items }: { title: string; items: string[] }) => (
  <section className="prose-hist"><h2 className="display text-[26px] font-semibold text-sepia">{title}</h2><ul className="mt-2 list-disc space-y-1 pl-6">{items.map((x) => <li key={x}>{x}</li>)}</ul></section>
);

export function EventPage({ id }: { id: string }) {
  const e = eventById.get(id);
  useVisit('event', id);
  if (!e) return <NotFound what="event" />;
  const i = SORTED.findIndex((x) => x.id === e.id);
  const prev = SORTED[i - 1], next = SORTED[i + 1];
  const rel = related('event', e.id, e);
  return (
    <article>
      <header className="night-grain border-b border-rule px-5 pb-8 pt-10 md:px-10">
        <div className="mx-auto max-w-[1100px]">
          <a href="#/events" className="text-[13px] text-gold hover:underline">← Events Explorer</a>
          <p className="mt-4 text-[13px] font-medium uppercase tracking-wide text-gold">{e.category} · {e.region}</p>
          <h1 className="display mt-1 text-[clamp(36px,6vw,58px)] font-semibold leading-[1.03] text-parch [text-wrap:balance]">{e.title}</h1>
          <p className="display mt-2 text-[24px] text-gold2"><DateText r={e.date} /></p>
          {e.date.debated && <p className="mt-1 max-w-[70ch] text-[13px] text-fog">{e.date.debated}</p>}
          <p className="mt-3 max-w-[70ch] text-[17px] text-mist">{e.summary}</p>
          <div className="mt-4 flex flex-wrap gap-2"><ConfidenceBadge c={e.confidence} /><Tag><MapPin size={12} className="mr-1" />{e.location}</Tag></div>
          <div className="mt-5 flex flex-wrap gap-2">
            <Btn href={`#/timeline?focus=${e.id}`}>See on the timeline</Btn>
            <Btn variant="ghost" href={`#/ai?q=${encodeURIComponent(`Explain the causes and consequences of: ${e.title}`)}`}><Sparkles size={16} />Ask ChronoVerse AI</Btn>
          </div>
        </div>
      </header>
      <div className="parchment px-5 py-10 md:px-10">
        <div className="mx-auto grid max-w-[1100px] gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-7 text-ink">
            <section className="prose-hist"><h2 className="display text-[26px] font-semibold text-sepia">Historical background</h2><p className="mt-1">{e.background}</p></section>
            <Block title="Causes" items={e.causes} />
            <Block title="Key developments" items={e.developments} />
            <Block title="Important participants" items={e.participants} />
            <Block title="Consequences" items={e.consequences} />
            <section className="prose-hist"><h2 className="display text-[26px] font-semibold text-sepia">Historical significance</h2><p className="mt-1">{e.significance}</p></section>
            <Interpretations items={e.interpretations} light />
            <nav className="flex flex-wrap justify-between gap-3 border-t border-sepia/20 pt-5 text-[14px]" aria-label="Chronological navigation">
              {prev ? <a href={`#/events/${prev.id}`} className="flex items-center gap-2 text-bronze hover:underline"><ArrowLeft size={15} />Earlier: {prev.title} ({fmtYear(prev.date.start)})</a> : <span />}
              {next && <a href={`#/events/${next.id}`} className="flex items-center gap-2 text-bronze hover:underline">Later: {next.title} ({fmtYear(next.date.start)})<ArrowRight size={15} /></a>}
            </nav>
          </div>
          <aside className="space-y-6">
            <RelatedLinks light title="Related events, people and civilisations" items={rel} />
            <div><p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-bronze">Sources</p><Sources keys={e.sources} light /></div>
            <ReviewNote updated={e.updated} light />
          </aside>
        </div>
      </div>
    </article>
  );
}

/** Wars & conflicts: analytical view of the War category with a proportional chronology. */
export function ConflictsPage() {
  const wars = SORTED.filter((e) => e.category === 'War');
  const [sel, setSel] = useState(wars[0]?.id);
  const w = wars.find((x) => x.id === sel)!;
  const lo = -600, hi = 2000;
  const pos = (y: number) => `${((Math.max(lo, Math.min(hi, y)) - lo) / (hi - lo)) * 100}%`;
  return (
    <>
      <PageHeader kicker="Wars and Conflicts" title="Understanding conflict">An educational view of wars: background, causes, political circumstances, agreements, consequences and how historians interpret them. Casualty figures are given only where sources agree on an order of magnitude.</PageHeader>
      <div className="mx-auto max-w-[1240px] px-5 py-8">
        <div className="relative mb-8 h-24 rounded-xl border border-rule2 bg-deep/60 px-4" aria-label="Chronology of conflicts (600 BCE to 2000 CE; earlier wars pinned to the left edge)">
          <div className="absolute left-4 right-4 top-1/2 h-px bg-gold/40" />
          {[-500, 0, 500, 1000, 1500, 2000].map((y) => <span key={y} className="absolute bottom-1 -translate-x-1/2 text-[11px] text-fog" style={{ left: `calc(1rem + (100% - 2rem) * ${parseFloat(pos(y)) / 100})` }}>{fmtYear(y, false)}</span>)}
          {wars.map((x) => (
            <button key={x.id} onClick={() => setSel(x.id)} title={`${x.title} (${fmtYear(x.date.start)})`} aria-label={x.title}
              className={cx('absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2', sel === x.id ? 'h-5 w-5 border-white bg-rust' : 'h-3.5 w-3.5 border-gold bg-night hover:bg-gold')}
              style={{ left: `calc(1rem + (100% - 2rem) * ${parseFloat(pos(x.date.start)) / 100})` }} />
          ))}
        </div>
        <div className="grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
          <ul className="space-y-1">{wars.map((x) => <li key={x.id}><button onClick={() => setSel(x.id)} className={cx('w-full rounded-lg px-3 py-2 text-left text-[14px]', sel === x.id ? 'bg-gold/15 text-gold2' : 'text-mist hover:bg-deep')}>{x.title}<span className="block text-[12px] text-fog"><DateText r={x.date} /></span></button></li>)}</ul>
          {w && (
            <div className="parchment rounded-2xl p-6 text-ink">
              <h2 className="display text-[34px] font-semibold leading-tight">{w.title}</h2>
              <p className="text-sepia"><DateText r={w.date} /> · {w.location}</p>
              <div className="mt-4 grid gap-5 md:grid-cols-2">
                <div><h3 className="font-semibold text-bronze">Historical background</h3><p className="mt-1 text-[15px]">{w.background}</p></div>
                <div><h3 className="font-semibold text-bronze">Causes and political circumstances</h3><ul className="mt-1 list-disc pl-5 text-[15px]">{w.causes.map((c) => <li key={c}>{c}</li>)}</ul></div>
                <div><h3 className="font-semibold text-bronze">Major developments</h3><ul className="mt-1 list-disc pl-5 text-[15px]">{w.developments.map((c) => <li key={c}>{c}</li>)}</ul></div>
                <div><h3 className="font-semibold text-bronze">Consequences and impact</h3><ul className="mt-1 list-disc pl-5 text-[15px]">{w.consequences.map((c) => <li key={c}>{c}</li>)}</ul></div>
              </div>
              <div className="mt-5"><Interpretations items={w.interpretations} light /></div>
              <a href={`#/events/${w.id}`} className="mt-4 inline-block text-[14px] font-medium text-bronze hover:underline">Full event profile and sources →</a>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
