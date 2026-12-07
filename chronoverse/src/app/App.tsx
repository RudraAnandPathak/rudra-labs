import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Menu, X, Search, ChevronDown } from 'lucide-react';
import { useLoc, go } from './router';
import { cx, TYPE_ICON, Loading } from '../components/ui';
import { search, TYPE_LABEL } from '../lib/search';
import { Home } from '../features/home/Home';
import { SearchPage } from '../features/search/SearchPage';
import { CivList, CivProfilePage } from '../features/civs/Civs';
import { PeopleList, PersonPage } from '../features/people/People';
import { EventList, EventPage, ConflictsPage } from '../features/events/Events';
import { IndiaPage } from '../features/india/India';
import { MonumentList, MonumentPage } from '../features/monuments/Monuments';
import { ArchivePage, DocumentPage, DiscoveriesPage, MethodPage } from '../features/archive/Archive';
import { ComparePage } from '../features/compare/Compare';
import { TodayPage } from '../features/today/Today';
import { AssistantPage } from '../features/ai/Assistant';
import { NotFound } from '../features/misc/NotFound';

const TimelinePage = lazy(() => import('../features/timeline/Timeline'));
const AtlasPage = lazy(() => import('../features/atlas/Atlas'));
const ChallengesPage = lazy(() => import('../features/challenges/Challenges'));

const PRIMARY = [
  ['timeline', 'Timeline'], ['atlas', 'Atlas'], ['civilisations', 'Civilisations'], ['people', 'Personalities'], ['events', 'Events'], ['india', 'Indian History'], ['monuments', 'Monuments'],
] as const;
const MORE = [
  ['conflicts', 'Wars & Conflicts'], ['archive', 'Document Archive'], ['discoveries', 'Discoveries'], ['compare', 'Compare Civilisations'], ['challenges', 'History Challenges'], ['today', 'Today in History'], ['ai', 'ChronoVerse AI'], ['sources', 'Sources & Method'],
] as const;

function SearchBox({ compact, onDone }: { compact?: boolean; onDone?: () => void }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [i, setI] = useState(0);
  const hits = q.trim().length > 1 ? search(q, { limit: 8 }) : [];
  const submit = (to?: string) => { setOpen(false); setQ(''); onDone?.(); go(to ?? `#/search?q=${encodeURIComponent(q.trim())}`); };
  return (
    <div className="relative w-full">
      <form role="search" onSubmit={(e) => { e.preventDefault(); if (hits[i] && open) submit(hits[i].doc.ref.href); else if (q.trim()) submit(); }}>
        <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-fog" />
        <input value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); setI(0); }} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); setI((x) => Math.min(x + 1, hits.length - 1)); } if (e.key === 'ArrowUp') { e.preventDefault(); setI((x) => Math.max(x - 1, 0)); } if (e.key === 'Escape') setOpen(false); }}
          placeholder={compact ? 'Search history…' : 'Search civilisations, people, events, monuments, documents…'}
          className={cx('w-full rounded-full border border-rule2 bg-deep/80 pl-10 pr-4 text-ivory placeholder:text-fog focus:border-gold focus:outline-none', compact ? 'h-9 text-[14px]' : 'h-13 text-[16px]')}
          role="combobox" aria-expanded={open && hits.length > 0} aria-controls="search-suggest" aria-autocomplete="list" aria-label="Search the historical database" />
      </form>
      {open && hits.length > 0 && (
        <ul id="search-suggest" role="listbox" className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-rule2 bg-navy shadow-2xl">
          {hits.map((h, k) => { const I = TYPE_ICON[h.doc.ref.type]; return (
            <li key={`${h.doc.ref.type}:${h.doc.ref.id}`} role="option" aria-selected={k === i}>
              <button onMouseDown={(e) => e.preventDefault()} onClick={() => submit(h.doc.ref.href)} className={cx('flex w-full items-center gap-3 px-4 py-2.5 text-left', k === i ? 'bg-deep' : 'hover:bg-deep')}>
                <I size={15} className="shrink-0 text-gold" />
                <span className="min-w-0 flex-1"><span className="block truncate text-[14px]">{h.doc.ref.title}</span><span className="block truncate text-[12px] text-fog">{TYPE_LABEL[h.doc.ref.type]} · {h.doc.ref.subtitle}</span></span>
              </button>
            </li>
          ); })}
          <li><button onMouseDown={(e) => e.preventDefault()} onClick={() => submit()} className="w-full border-t border-rule px-4 py-2 text-left text-[13px] text-gold hover:bg-deep">See all results for “{q}”</button></li>
        </ul>
      )}
    </div>
  );
}

function Header({ section }: { section: string }) {
  const [menu, setMenu] = useState(false);
  const [more, setMore] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  useEffect(() => { setMenu(false); setMore(false); }, [section]);
  useEffect(() => {
    const k = (e: MouseEvent) => { if (moreRef.current && !moreRef.current.contains(e.target as Node)) setMore(false); };
    document.addEventListener('mousedown', k); return () => document.removeEventListener('mousedown', k);
  }, []);
  return (
    <header className="sticky top-0 z-40 border-b border-rule bg-night/92 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1400px] items-center gap-4 px-4 md:px-6">
        <a href="#/" className="flex shrink-0 items-center gap-2.5" aria-label="ChronoVerse home">
          <svg viewBox="0 0 64 64" className="h-9 w-9" aria-hidden><circle cx="32" cy="32" r="22" fill="#0e1a2b" stroke="#c9a45c" strokeWidth="2.5" /><ellipse cx="32" cy="32" rx="9" ry="22" fill="none" stroke="#c9a45c" strokeWidth="1.6" opacity=".8" /><path d="M10 32h44M13 21h38M13 43h38" stroke="#c9a45c" strokeWidth="1.3" opacity=".7" /><circle cx="32" cy="32" r="3.5" fill="#efe4cf" /></svg>
          <span className="leading-none"><span className="display block text-[24px] font-semibold text-parch">ChronoVerse</span><span className="block text-[10px] tracking-[0.04em] text-fog">Rudra Labs · Project 017</span></span>
        </a>
        <nav className="ml-2 hidden items-center gap-0.5 xl:flex" aria-label="Main">
          {PRIMARY.map(([r, l]) => <a key={r} href={`#/${r}`} className={cx('rounded-full px-3 py-1.5 text-[13.5px] transition-colors', section === r ? 'bg-gold/15 text-gold2' : 'text-mist hover:text-ivory')}>{l}</a>)}
          <div className="relative" ref={moreRef}>
            <button onClick={() => setMore(!more)} className={cx('flex items-center gap-1 rounded-full px-3 py-1.5 text-[13.5px]', MORE.some(([r]) => r === section) ? 'bg-gold/15 text-gold2' : 'text-mist hover:text-ivory')} aria-expanded={more}>More <ChevronDown size={14} /></button>
            {more && <div className="rise absolute left-0 top-10 w-60 rounded-xl border border-rule2 bg-navy p-1.5 shadow-2xl">{MORE.map(([r, l]) => <a key={r} href={`#/${r}`} className={cx('block rounded-lg px-3 py-2 text-[14px]', section === r ? 'bg-deep text-gold2' : 'text-mist hover:bg-deep hover:text-ivory')}>{l}</a>)}</div>}
          </div>
        </nav>
        <div className="ml-auto hidden w-72 md:block">{section !== '' && <SearchBox compact />}</div>
        <button className="ml-auto grid h-10 w-10 place-items-center rounded-full text-parch hover:bg-deep md:ml-2 xl:hidden" onClick={() => setMenu(!menu)} aria-label={menu ? 'Close menu' : 'Open menu'} aria-expanded={menu}>{menu ? <X size={20} /> : <Menu size={20} />}</button>
      </div>
      {menu && (
        <div className="rise max-h-[80vh] overflow-y-auto border-t border-rule bg-navy px-4 pb-5 pt-3 xl:hidden">
          <div className="mb-3 md:hidden"><SearchBox compact onDone={() => setMenu(false)} /></div>
          <div className="grid grid-cols-2 gap-1 sm:grid-cols-3">
            {[...PRIMARY, ...MORE].map(([r, l]) => <a key={r} href={`#/${r}`} className={cx('rounded-lg px-3 py-2.5 text-[14px]', section === r ? 'bg-deep text-gold2' : 'text-mist hover:bg-deep')}>{l}</a>)}
          </div>
        </div>
      )}
    </header>
  );
}

function Footer() {
  return (
    <footer className="border-t border-rule bg-night px-6 py-10 text-[13px] text-fog">
      <div className="mx-auto grid max-w-[1240px] gap-6 md:grid-cols-3">
        <div><p className="display text-[22px] font-semibold text-parch">ChronoVerse</p><p className="mt-1">Explore the Past. Understand the Present.<br />A Rudra Labs Innovation · Project 017</p></div>
        <div><p className="font-semibold text-mist">About the data</p><p className="mt-1">A small, curated dataset (v0.2, 6 December 2026). Every record lists its sources and confidence and is marked as an editorial draft until reviewed. <a href="#/sources" className="text-gold underline">Sources & method</a></p></div>
        <div><p className="font-semibold text-mist">Maps</p><p className="mt-1">Modern coastlines from Natural Earth (public domain). Civilisations are shown as approximate core locations, never as invented borders.</p></div>
      </div>
    </footer>
  );
}

export default function App() {
  const loc = useLoc();
  const [section = '', id] = loc.path;
  let page: React.ReactNode;
  switch (section) {
    case '': page = <Home Search={SearchBox} />; break;
    case 'search': page = <SearchPage q={loc.query.get('q') ?? ''} type={loc.query.get('type') ?? 'all'} region={loc.query.get('region') ?? 'All'} />; break;
    case 'timeline': page = <TimelinePage query={loc.query} />; break;
    case 'atlas': page = <AtlasPage query={loc.query} />; break;
    case 'civilisations': page = id ? <CivProfilePage id={id} /> : <CivList query={loc.query} />; break;
    case 'people': page = id ? <PersonPage id={id} /> : <PeopleList query={loc.query} />; break;
    case 'events': page = id ? <EventPage id={id} /> : <EventList query={loc.query} />; break;
    case 'conflicts': page = <ConflictsPage />; break;
    case 'india': page = <IndiaPage query={loc.query} />; break;
    case 'monuments': page = id ? <MonumentPage id={id} /> : <MonumentList />; break;
    case 'archive': page = id ? <DocumentPage id={id} /> : <ArchivePage />; break;
    case 'discoveries': page = <DiscoveriesPage focus={id} />; break;
    case 'compare': page = <ComparePage query={loc.query} />; break;
    case 'challenges': page = <ChallengesPage />; break;
    case 'today': page = <TodayPage />; break;
    case 'ai': page = <AssistantPage query={loc.query} />; break;
    case 'sources': page = <MethodPage />; break;
    default: page = <NotFound />;
  }
  return (
    <div className="flex min-h-full flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded focus:bg-gold focus:px-3 focus:py-2 focus:text-night">Skip to content</a>
      <Header section={section} />
      <main id="main" className="flex-1">
        <AnimatePresence mode="wait">
          <motion.div key={loc.path.join('/')} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.22, ease: 'easeOut' }}>
            <Suspense fallback={<div className="p-10"><Loading label="Unrolling the map…" /></div>}>{page}</Suspense>
          </motion.div>
        </AnimatePresence>
      </main>
      <Footer />
    </div>
  );
}
