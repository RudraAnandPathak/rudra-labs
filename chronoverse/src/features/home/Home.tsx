import { ArrowRight, Compass, Map as MapIcon, Sparkles } from 'lucide-react';
import { CIVS, PEOPLE, EVENTS, DISCOVERIES, COLLECTIONS, parseRef } from '../../content';
import { Globe, type GeoPoint } from '../../components/geo';
import { Btn, DateText, TYPE_ICON, Tag } from '../../components/ui';
import { fmtLife, fmtYear, mdLabel, todayMd } from '../../lib/dates';
import { TodayList } from '../today/Today';
import { useApp } from '../../store/app';
import { go } from '../../app/router';
import { TYPE_LABEL } from '../../lib/search';

export function Home({ Search }: { Search: (p: { compact?: boolean }) => React.ReactNode }) {
  const featured = CIVS.filter((c) => c.featured);
  const points: GeoPoint[] = featured.map((c) => ({ id: c.id, lonlat: c.core, label: c.name.replace(/ \(.*\)/, '').replace(' Empire', '').replace(' Civilisation', ''), kind: 'civ' }));
  const turning = EVENTS.filter((e) => e.featured).sort((a, b) => a.date.start - b.date.start);
  const people = PEOPLE.filter((p) => p.featured);
  const recent = useApp((s) => s.recent);
  const md = todayMd();

  return (
    <div>
      {/* Hero */}
      <section className="night-grain relative overflow-hidden border-b border-rule">
        <div className="mx-auto grid max-w-[1320px] items-center gap-6 px-5 py-10 md:px-10 lg:grid-cols-[1.05fr_1fr] lg:py-14">
          <div className="space-y-6">
            <p className="text-[13px] font-medium tracking-wide text-gold">Rudra Labs · Project 017</p>
            <h1 className="display text-[clamp(42px,6.2vw,76px)] font-semibold leading-[0.98] text-parch [text-wrap:balance]">Explore the Past.<br /><span className="text-gold2">Understand the Present.</span></h1>
            <p className="max-w-[56ch] text-[17px] leading-relaxed text-mist">Choose a moment in time, explore the world as it was, and follow the threads between civilisations, people, events and evidence — with every claim tied to its sources.</p>
            <div className="max-w-xl"><Search /></div>
            <div className="flex flex-wrap gap-2">
              <Btn variant="gold" href="#/timeline"><Compass size={17} />Explore History</Btn>
              <Btn href="#/atlas"><MapIcon size={17} />Open the Atlas</Btn>
              <Btn variant="ghost" href="#/ai"><Sparkles size={16} />Ask ChronoVerse AI</Btn>
            </div>
          </div>
          <div className="relative">
            <Globe points={points} onPick={(p) => go(`#/civilisations/${p.id}`)} height={460} />
            <p className="pointer-events-none absolute bottom-1 left-0 right-0 text-center text-[12px] text-fog">Drag to turn the globe · select a civilisation · points mark approximate centres, not borders</p>
          </div>
        </div>
      </section>

      {/* Turning points */}
      <section className="border-b border-rule bg-navy px-5 py-12 md:px-10">
        <div className="mx-auto max-w-[1320px]">
          <h2 className="display max-w-3xl text-[clamp(30px,4vw,46px)] font-semibold leading-tight text-parch [text-wrap:balance]">History Is Not a Straight Line. Explore Every Turning Point.</h2>
          <p className="mt-2 max-w-[65ch] text-mist">Moments after which the world looked different — each linked to its causes, consequences and the debates around it.</p>
          <div className="mt-8 overflow-x-auto pb-3 scroll-thin" style={{ scrollSnapType: 'x mandatory' }}>
            <ol className="relative flex min-w-max gap-4 pt-6">
              <div className="rule-gold absolute left-0 right-0 top-2" aria-hidden />
              {turning.map((e) => (
                <li key={e.id} className="relative w-64 shrink-0" style={{ scrollSnapAlign: 'start' }}>
                  <span className="absolute -top-[19px] left-5 h-3 w-3 rounded-full border-2 border-gold bg-night" aria-hidden />
                  <a href={`#/events/${e.id}`} className="block h-full rounded-xl border border-rule2 bg-deep p-4 transition-colors hover:border-gold">
                    <p className="display text-[26px] font-semibold text-gold2"><DateText r={{ ...e.date, end: undefined, md: undefined }} /></p>
                    <p className="mt-1 font-semibold leading-snug">{e.title}</p>
                    <p className="mt-1 line-clamp-3 text-[13px] text-mist">{e.summary}</p>
                    <Tag>{e.category}</Tag>
                  </a>
                </li>
              ))}
            </ol>
          </div>
          <a href="#/timeline" className="mt-4 inline-flex items-center gap-1.5 text-[14px] text-gold hover:underline">Open the full interactive timeline <ArrowRight size={15} /></a>
        </div>
      </section>

      {/* Featured civilisations (parchment) */}
      <section className="parchment px-5 py-14 md:px-10">
        <div className="mx-auto max-w-[1320px]">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div><p className="text-[13px] font-semibold text-bronze">Civilisation Explorer</p><h2 className="display text-[clamp(30px,4vw,44px)] font-semibold text-ink">Featured civilisations</h2></div>
            <a href="#/civilisations" className="text-[14px] font-medium text-bronze hover:underline">All {CIVS.length} civilisations and polities →</a>
          </div>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {featured.slice(0, 8).map((c) => (
              <a key={c.id} href={`#/civilisations/${c.id}`} className="group flex flex-col rounded-xl border border-sepia/20 bg-ivory/70 p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-bronze hover:shadow-md">
                <p className="text-[12px] font-semibold uppercase tracking-wide text-bronze">{c.region}</p>
                <h3 className="display mt-1 text-[24px] font-semibold leading-tight text-ink group-hover:text-bronze">{c.name}</h3>
                <p className="mt-1 text-[13px] text-sepia"><DateText r={c.period} /></p>
                <p className="mt-2 line-clamp-3 text-[14px] text-ink/80">{c.summary}</p>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* Today + personalities */}
      <section className="px-5 py-14 md:px-10">
        <div className="mx-auto grid max-w-[1320px] gap-10 lg:grid-cols-[1fr_1.3fr]">
          <div>
            <p className="text-[13px] font-medium text-gold">Today in History</p>
            <h2 className="display text-[36px] font-semibold text-parch">{mdLabel(md)}</h2>
            <div className="mt-4"><TodayList md={md} limit={7} compact /></div>
            <a href="#/today" className="mt-4 inline-flex items-center gap-1.5 text-[14px] text-gold hover:underline">More for today <ArrowRight size={15} /></a>
          </div>
          <div>
            <p className="text-[13px] font-medium text-gold">Historical Personalities</p>
            <h2 className="display text-[36px] font-semibold text-parch">People who shaped their worlds</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {people.map((p) => (
                <a key={p.id} href={`#/people/${p.id}`} className="flex gap-3 rounded-xl border border-rule2 bg-deep/60 p-4 hover:border-gold">
                  <div className="display grid h-12 w-12 shrink-0 place-items-center rounded-full border border-gold/50 text-[20px] font-semibold text-gold2">{p.name.split(/[\s(]/)[0][0]}</div>
                  <div className="min-w-0"><p className="font-semibold leading-tight">{p.name}</p><p className="text-[12px] text-fog">{p.roles.slice(0, 2).join(' · ')} · {p.born ? fmtLife(p.born) : p.reign ? `r. ${fmtYear(p.reign.start)}` : ''}</p><p className="mt-1 line-clamp-2 text-[13px] text-mist">{p.summary}</p></div>
                </a>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Discoveries */}
      <section className="border-y border-rule bg-navy px-5 py-14 md:px-10">
        <div className="mx-auto max-w-[1320px]">
          <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-[13px] font-medium text-gold">Historical Discoveries</p><h2 className="display text-[36px] font-semibold text-parch">How we know what we know</h2></div><a href="#/discoveries" className="text-[14px] text-gold hover:underline">All discoveries →</a></div>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {DISCOVERIES.slice(0, 6).map((d) => (
              <a key={d.id} href={`#/discoveries/${d.id}`} className="rounded-xl border border-rule2 bg-deep/60 p-5 hover:border-gold">
                <div className="flex items-center justify-between gap-2"><span className="display text-[22px] font-semibold text-gold2">{fmtYear(d.found.start)}</span><Tag gold={d.status === 'established'}>{d.status === 'established' ? 'Established finding' : d.status === 'debated' ? 'Debated' : 'Speculative'}</Tag></div>
                <p className="mt-2 font-semibold">{d.title}</p>
                <p className="mt-1 line-clamp-2 text-[13px] text-mist">{d.summary}</p>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* Collections + recent */}
      <section className="px-5 py-14 md:px-10">
        <div className="mx-auto grid max-w-[1320px] gap-10 lg:grid-cols-[1.4fr_1fr]">
          <div>
            <p className="text-[13px] font-medium text-gold">Featured collections</p>
            <h2 className="display text-[36px] font-semibold text-parch">Curated paths through the archive</h2>
            <div className="mt-5 space-y-4">
              {COLLECTIONS.map((c) => (
                <details key={c.id} className="group rounded-xl border border-rule2 bg-deep/50 p-5 open:border-gold/60">
                  <summary className="cursor-pointer list-none"><p className="display text-[22px] font-semibold text-parch group-open:text-gold2">{c.title}</p><p className="text-[14px] text-mist">{c.description} <span className="text-fog">({c.items.length} items)</span></p></summary>
                  <ul className="mt-3 flex flex-wrap gap-1.5">{c.items.map(parseRef).filter(Boolean).map((r) => { const I = TYPE_ICON[r!.type]; return <li key={r!.href}><a href={r!.href} className="inline-flex items-center gap-1.5 rounded-full border border-rule2 px-2.5 py-1 text-[13px] hover:border-gold hover:text-gold"><I size={13} />{r!.title}</a></li>; })}</ul>
                </details>
              ))}
            </div>
          </div>
          <div>
            <p className="text-[13px] font-medium text-gold">Recently explored</p>
            <h2 className="display text-[36px] font-semibold text-parch">Your trail</h2>
            {recent.length === 0 ? <p className="mt-4 text-[14px] text-mist">Pages you open appear here, kept only in this browser.</p> : (
              <ul className="mt-4 divide-y divide-rule rounded-xl border border-rule2">
                {recent.slice(0, 8).map((r) => { const I = TYPE_ICON[r.type]; return <li key={`${r.type}${r.id}`}><a href={r.href} className="flex items-center gap-3 px-4 py-3 hover:bg-deep"><I size={16} className="text-gold" /><span className="min-w-0 flex-1 truncate">{r.title}</span><span className="text-[12px] text-fog">{TYPE_LABEL[r.type]}</span></a></li>; })}
              </ul>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
