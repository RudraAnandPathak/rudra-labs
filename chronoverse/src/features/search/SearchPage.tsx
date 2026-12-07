import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { search, TYPE_LABEL } from '../../lib/search';
import { REGIONS, type EntityType } from '../../content/types';
import { backlinks } from '../../content';
import { PageHeader, TYPE_ICON, Empty, cx, inputCls, selectCls } from '../../components/ui';
import { setQuery } from '../../app/router';
import { fmtYear } from '../../lib/dates';

const TYPES: ('all' | EntityType)[] = ['all', 'civ', 'person', 'event', 'monument', 'place', 'period', 'document', 'discovery'];
const SUGGEST = ['Mauryan administration', 'Silk Road', 'Indian Constitution', 'Vijayanagara', 'Industrial Revolution', 'Pyramids', 'Mansa Musa', 'Partition'];

function highlight(text: string, q: string) {
  const ts = q.toLowerCase().split(/\s+/).filter((t) => t.length > 2);
  if (!ts.length) return text;
  const re = new RegExp(`(${ts.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
  return text.split(re).map((part, i) => (i % 2 ? <mark key={i} className="rounded bg-gold/25 px-0.5 text-ivory">{part}</mark> : part));
}

export function SearchPage({ q, type, region }: { q: string; type: string; region: string }) {
  const [text, setText] = useState(q);
  const all = useMemo(() => (q ? search(q, { region, limit: 200 }) : []), [q, region]);
  const hits = type === 'all' ? all : all.filter((h) => h.doc.ref.type === type);
  const counts = useMemo(() => Object.fromEntries(TYPES.map((t) => [t, t === 'all' ? all.length : all.filter((h) => h.doc.ref.type === t).length])), [all]);
  const relatedTopics = useMemo(() => {
    const seen = new Set(hits.slice(0, 5).map((h) => `${h.doc.ref.type}:${h.doc.ref.id}`));
    return hits.slice(0, 3).flatMap((h) => backlinks(h.doc.ref.type, h.doc.ref.id)).filter((r) => { const k = `${r.type}:${r.id}`; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 10);
  }, [hits]);

  return (
    <>
      <PageHeader kicker="Global search" title={q ? `Results for “${q}”` : 'Search the archive'}>Searches civilisations, empires, events, personalities, monuments, documents, places and periods.</PageHeader>
      <div className="mx-auto max-w-[1100px] px-5 py-8">
        <form onSubmit={(e) => { e.preventDefault(); setQuery({ q: text.trim() || null, type: null }, false); }} className="flex flex-wrap gap-2">
          <div className="relative min-w-[240px] flex-1"><Search size={16} className="absolute left-3.5 top-3 text-fog" /><input className={cx(inputCls, 'pl-10')} value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. Chola navy, Magna Carta, Ashoka" aria-label="Search query" /></div>
          <select className={selectCls} value={region} onChange={(e) => setQuery({ region: e.target.value === 'All' ? null : e.target.value })} aria-label="Region"><option value="All">All regions</option>{REGIONS.map((r) => <option key={r}>{r}</option>)}</select>
          <button className="h-10 rounded-full bg-gold px-5 font-medium text-night">Search</button>
        </form>
        {!q && <div className="mt-6"><p className="text-[13px] text-fog">Try:</p><div className="mt-2 flex flex-wrap gap-2">{SUGGEST.map((s) => <a key={s} href={`#/search?q=${encodeURIComponent(s)}`} className="rounded-full border border-rule2 px-3 py-1 text-[14px] text-mist hover:border-gold hover:text-gold">{s}</a>)}</div></div>}
        {q && (
          <>
            <div className="mt-6 flex flex-wrap gap-1.5" role="tablist" aria-label="Filter by category">
              {TYPES.map((t) => <button key={t} role="tab" aria-selected={type === t} disabled={!counts[t]} onClick={() => setQuery({ type: t === 'all' ? null : t })} className={cx('rounded-full border px-3 py-1 text-[13px] disabled:opacity-35', type === t ? 'border-gold bg-gold/15 text-gold2' : 'border-rule2 text-mist')}>{t === 'all' ? 'All' : `${TYPE_LABEL[t]}s`} <span className="text-fog">{counts[t]}</span></button>)}
            </div>
            <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_260px]">
              <div>
                {hits.length === 0 ? <Empty title="No records found" body="ChronoVerse's dataset is still small. Try a broader term, or ask ChronoVerse AI — its answers are labelled when they go beyond the archive." action={<a className="text-gold underline" href={`#/ai?q=${encodeURIComponent(q)}`}>Ask ChronoVerse AI about “{q}”</a>} /> : (
                  <ul className="space-y-3">
                    {hits.map((h) => { const I = TYPE_ICON[h.doc.ref.type]; return (
                      <li key={`${h.doc.ref.type}:${h.doc.ref.id}`}>
                        <a href={h.doc.ref.href} className="block rounded-xl border border-rule2 bg-deep/50 p-4 hover:border-gold">
                          <p className="flex items-center gap-2 text-[12px] text-gold"><I size={13} />{TYPE_LABEL[h.doc.ref.type]} · {h.doc.region}{h.doc.year !== undefined && ` · ${fmtYear(h.doc.year)}`}</p>
                          <p className="mt-1 text-[17px] font-semibold">{highlight(h.doc.title, q)}</p>
                          <p className="mt-1 line-clamp-2 text-[14px] text-mist">{highlight(h.doc.summary, q)}</p>
                        </a>
                      </li>
                    ); })}
                  </ul>
                )}
              </div>
              {relatedTopics.length > 0 && (
                <aside><p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-gold">Related topics</p><ul className="space-y-1">{relatedTopics.map((r) => { const I = TYPE_ICON[r.type]; return <li key={`${r.type}${r.id}`}><a href={r.href} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-[14px] text-mist hover:bg-deep hover:text-ivory"><I size={14} className="text-gold" />{r.title}</a></li>; })}</ul></aside>
              )}
            </div>
          </>
        )}
      </div>
    </>
  );
}
