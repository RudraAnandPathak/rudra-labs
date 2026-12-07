import { useEffect, useState } from 'react';
import { DOCUMENTS, DISCOVERIES, documentById, related, SOURCE_REGISTRY, CIVS, PEOPLE, EVENTS, MONUMENTS, DATASET_UPDATED } from '../../content';
import { ConfidenceBadge, DateText, PageHeader, RelatedLinks, ReviewNote, Sources, Tag, cx } from '../../components/ui';
import { useVisit } from '../civs/Civs';
import { NotFound } from '../misc/NotFound';
import { fmtYear } from '../../lib/dates';
import { AtlasMap } from '../../components/geo';

export function ArchivePage() {
  const [type, setType] = useState('All');
  const types = [...new Set(DOCUMENTS.map((d) => d.type))];
  const list = DOCUMENTS.filter((d) => type === 'All' || d.type === type).sort((a, b) => a.date.start - b.date.start);
  return (
    <>
      <PageHeader kicker="Historical Document Archive" title="Documents and inscriptions">Catalogue records for key historical documents: date, author, holding institution, language and rights. ChronoVerse does not reproduce or paraphrase document texts yet — transcriptions are linked only where the holding institution publishes them, and no quotation is invented.</PageHeader>
      <div className="mx-auto max-w-[1100px] px-5 py-8">
        <div className="mb-5 flex flex-wrap gap-1.5">{['All', ...types].map((t) => <button key={t} onClick={() => setType(t)} className={cx('rounded-full border px-3 py-1 text-[13px]', type === t ? 'border-gold bg-gold/15 text-gold2' : 'border-rule2 text-mist')}>{t}</button>)}</div>
        <ul className="space-y-3">
          {list.map((d) => (
            <li key={d.id}><a href={`#/archive/${d.id}`} className="parchment block rounded-xl p-5 text-ink transition hover:-translate-y-0.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 className="display text-[25px] font-semibold">{d.title}</h2><span className="text-[14px] text-sepia"><DateText r={d.date} /></span></div>
              <p className="text-[13px] font-semibold text-bronze">{d.type} · {d.language}</p>
              <p className="mt-1 text-[14px]">{d.summary}</p>
              <p className="mt-1 text-[12px] text-sepia">Held by: {d.holding}</p>
            </a></li>
          ))}
        </ul>
      </div>
    </>
  );
}

export function DocumentPage({ id }: { id: string }) {
  const d = documentById.get(id);
  useVisit('document', id);
  if (!d) return <NotFound what="document" />;
  const rows: [string, string][] = [['Type', d.type], ['Author or originating institution', d.author], ['Language and script', d.language], ['Holding institution', d.holding], ['Digitised copy', d.digitised], ['Transcription / translation', d.transcription], ['Copyright and usage', d.rights]];
  return (
    <article>
      <header className="night-grain border-b border-rule px-5 pb-8 pt-10 md:px-10">
        <div className="mx-auto max-w-[1000px]">
          <a href="#/archive" className="text-[13px] text-gold hover:underline">← Document Archive</a>
          <h1 className="display mt-4 text-[clamp(34px,5vw,54px)] font-semibold leading-[1.05] text-parch">{d.title}</h1>
          <p className="display mt-2 text-[22px] text-gold2"><DateText r={d.date} /></p>
          <p className="mt-3 max-w-[70ch] text-[17px] text-mist">{d.summary}</p>
          <div className="mt-3"><ConfidenceBadge c={d.confidence} /></div>
        </div>
      </header>
      <div className="parchment px-5 py-10 md:px-10">
        <div className="mx-auto grid max-w-[1000px] gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="space-y-6 text-ink">
            <section className="prose-hist"><h2 className="display text-[26px] font-semibold text-sepia">Historical context</h2><p>{d.context}</p></section>
            <dl className="divide-y divide-sepia/15 rounded-xl border border-sepia/20 bg-ivory/60">{rows.map(([k, v]) => <div key={k} className="grid gap-1 px-4 py-3 sm:grid-cols-[220px_1fr]"><dt className="text-[13px] font-semibold text-bronze">{k}</dt><dd className="text-[15px]">{v}</dd></div>)}</dl>
          </div>
          <aside className="space-y-6">
            <RelatedLinks light items={related('document', d.id, d)} />
            <div><p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-bronze">Sources</p><Sources keys={d.sources} light /></div>
            <ReviewNote updated={d.updated} light />
          </aside>
        </div>
      </div>
    </article>
  );
}

const STATUS = { established: ['Established finding', 'border-ok/50 text-ok'], debated: ['Debated interpretation', 'border-amber/60 text-amber'], speculative: ['Speculative', 'border-rust/60 text-rust'] } as const;

export function DiscoveriesPage({ focus }: { focus?: string }) {
  const list = [...DISCOVERIES].sort((a, b) => a.found.start - b.found.start);
  const [sel, setSel] = useState(focus ?? null);
  useEffect(() => { if (focus) { setSel(focus); document.getElementById(`d-${focus}`)?.scrollIntoView({ block: 'center' }); } }, [focus]);
  return (
    <>
      <PageHeader kicker="Historical Discoveries" title="Archaeology and the evidence of the past">Excavations, finds and dating methods. Each entry separates what is established from what remains debated; speculative theories are labelled as such.</PageHeader>
      <div className="mx-auto max-w-[1240px] px-5 py-8">
        <AtlasMap height={340} points={list.map((d) => ({ id: d.id, lonlat: d.coords, label: d.title, kind: 'discovery' }))} selected={sel} onPick={(p) => { setSel(p.id); document.getElementById(`d-${p.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }} />
        <ol className="mt-8 space-y-4">
          {list.map((d) => (
            <li key={d.id} id={`d-${d.id}`} className={cx('rounded-xl border p-5', sel === d.id ? 'border-gold bg-deep' : 'border-rule2 bg-deep/50')}>
              <div className="flex flex-wrap items-center gap-2"><span className="display text-[24px] font-semibold text-gold2">{fmtYear(d.found.start)}{d.found.end ? `–${d.found.end}` : ''}</span><span className={cx('rounded-full border px-2 py-0.5 text-[11px] font-medium', STATUS[d.status][1])}>{STATUS[d.status][0]}</span><Tag>{d.site}</Tag></div>
              <h2 className="mt-1 text-[19px] font-semibold">{d.title}</h2>
              <p className="mt-1 text-[15px] text-mist">{d.summary}</p>
              <p className="mt-2 text-[14px]"><span className="text-fog">Finding: </span>{d.finding}</p>
              <p className="mt-1 text-[14px]"><span className="text-fog">Dated to: </span><DateText r={d.dates} />{d.dates.debated && <span className="text-fog"> — {d.dates.debated}</span>}</p>
              {d.statusNote && <p className="mt-1 text-[14px]"><span className="text-fog">Status: </span>{d.statusNote}</p>}
              <p className="mt-1 text-[13px] text-fog">Discovered by: {d.discoveredBy}</p>
              <details className="mt-3"><summary className="cursor-pointer text-[13px] text-gold">Sources</summary><div className="mt-2"><Sources keys={d.sources} /></div></details>
            </li>
          ))}
        </ol>
      </div>
    </>
  );
}

export function MethodPage() {
  const counts = [['Civilisations and polities', CIVS.length], ['Personalities', PEOPLE.length], ['Events', EVENTS.length], ['Monuments', MONUMENTS.length], ['Documents', DOCUMENTS.length], ['Discoveries', DISCOVERIES.length]] as const;
  const reg = Object.entries(SOURCE_REGISTRY);
  return (
    <>
      <PageHeader kicker="Data and Research Sources" title="Sources and method">How ChronoVerse records history, how certainty is expressed, and where the information comes from.</PageHeader>
      <div className="mx-auto max-w-[1000px] space-y-10 px-5 py-10">
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-3">{counts.map(([l, n]) => <div key={l} className="rounded-xl border border-rule2 bg-deep/50 p-4"><p className="display text-[34px] font-semibold text-gold2">{n}</p><p className="text-[13px] text-mist">{l}</p></div>)}</section>
        <section className="prose-hist space-y-3 text-parch">
          <h2 className="display text-[30px] font-semibold text-gold2">Principles</h2>
          <p><strong>A small, careful dataset.</strong> Version 0.1 (updated {DATASET_UPDATED}) deliberately covers a limited set of records. Every record is a structured JSON entry with sources, a confidence level and a review status, so the archive can grow without changing the interface.</p>
          <p><strong>Editorial drafts.</strong> All records were compiled from the cited reference works and institutional sources and are marked “editorial draft” until reviewed by a subject expert. They should be checked against the cited sources before being relied on for research.</p>
          <p><strong>Dates.</strong> Years use BCE/CE; there is no year 0. “c.” and a dotted underline mark approximate dates; where scholars disagree, the note says so. Month-and-day dates are Gregorian unless stated (e.g. Newton, Julius Caesar).</p>
          <p><strong>Maps and borders.</strong> ChronoVerse does not draw historical borders yet. Civilisations appear as approximate core locations, with each record stating whether its extent is documented, approximate, disputed or unknown. Historical boundary datasets will be added only after licence and accuracy review; candidates under evaluation include OpenHistoricalMap and the open-source historical-basemaps project.</p>
          <p><strong>Interpretations.</strong> Where historians disagree, profiles include a “Where historians differ” section rather than a single verdict. No civilisation is ranked above another.</p>
          <p><strong>Citations.</strong> Source links point to Wikipedia articles, Britannica and World History Encyclopedia searches, UNESCO World Heritage listings, institutional pages and standard scholarly works. ChronoVerse never invents a citation; where a precise page cannot be linked, the work is cited by title and author.</p>
          <p><strong>Images.</strong> No photographs are bundled in this version. Monument pages link to Wikimedia Commons searches so users can view freely licensed images with their licence information.</p>
        </section>
        <section>
          <h2 className="display text-[30px] font-semibold text-gold2">Source registry</h2>
          <ul className="mt-3 divide-y divide-rule rounded-xl border border-rule2">
            {reg.map(([k, s]) => <li key={k} className="px-4 py-3 text-[14px]"><span className="mr-2 rounded-full border border-rule2 px-2 py-0.5 text-[11px] uppercase text-gold">{s.type}</span>{s.url ? <a className="underline decoration-gold/40 hover:text-gold" href={s.url} target="_blank" rel="noreferrer">{s.title}</a> : <span className="italic">{s.title}</span>} <span className="text-fog">— {s.publisher}</span></li>)}
          </ul>
        </section>
      </div>
    </>
  );
}
