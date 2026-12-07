import { useState } from 'react';
import { ExternalLink, Box } from 'lucide-react';
import { MONUMENTS, monumentById, related } from '../../content';
import { AtlasMap } from '../../components/geo';
import { ConfidenceBadge, DateText, Interpretations, PageHeader, RelatedLinks, ReviewNote, Sources, Tag, cx } from '../../components/ui';
import { useVisit } from '../civs/Civs';
import { NotFound } from '../misc/NotFound';
import { go } from '../../app/router';

/** Engraving-style emblem generated from the monument's architectural style (no photographs are bundled). */
export function Emblem({ id, className }: { id: string; className?: string }) {
  const shape: Record<string, string> = {
    'giza-pyramids': 'M10 80 L45 30 L80 80 Z M60 80 L85 48 L110 80 Z M88 80 L102 62 L116 80 Z',
    sphinx: 'M15 80 h90 v-12 h-30 c0-10-6-18-16-18 c-8 0-12 6-12 12 h-22 c-6 0-10 4-10 10 z',
    colosseum: 'M15 80 V40 a45 12 0 0 1 90 0 V80 Z M25 78 v-28 M40 78 v-30 M55 78 v-31 M70 78 v-31 M85 78 v-30 M100 78 v-28',
    petra: 'M30 80 V45 h60 V80 M35 45 l25 -15 l25 15 M45 80 v-22 h30 v22',
    'angkor-wat': 'M15 80 h90 M25 80 V60 h70 V80 M50 60 V30 l10 -10 l10 10 V60 M30 60 V45 l6 -8 l6 8 V60 M78 60 V45 l6 -8 l6 8 V60',
    'machu-picchu': 'M5 80 L35 30 L55 55 L75 20 L115 80 Z M20 80 h80 M30 72 h60 M40 64 h40',
    'great-wall': 'M5 70 Q30 50 55 62 T115 45 M5 80 Q30 60 55 72 T115 55 M30 56 v-8 h8 v8 M75 58 v-8 h8 v8',
    'taj-mahal': 'M20 80 h80 M35 80 V50 h50 V80 M45 50 c0-18 30-18 30 0 M60 32 v-8 M22 80 V40 M98 80 V40',
    ajanta: 'M10 80 Q60 20 110 80 M25 80 a12 12 0 0 1 24 0 M55 80 a12 14 0 0 1 24 0 M85 80 a10 10 0 0 1 20 0',
    ellora: 'M10 80 V50 h100 V80 M40 80 V30 l20 -12 l20 12 V80 M50 80 v-20 h20 v20',
    konark: 'M60 60 m-22 0 a22 22 0 1 0 44 0 a22 22 0 1 0 -44 0 M60 38 v44 M38 60 h44 M44 44 l32 32 M76 44 l-32 32 M20 80 h80',
    hampi: 'M10 80 h100 M30 80 V40 l10 -8 l10 8 V80 M60 80 V30 l12 -10 l12 10 V80 M15 80 a8 8 0 0 1 16 0',
    khajuraho: 'M20 80 h80 M30 80 V55 M90 80 V55 M30 55 l12 -15 l18 -20 l18 20 l12 15 Z',
  };
  return (
    <svg viewBox="0 0 120 90" className={className} aria-hidden>
      <rect width="120" height="90" fill="#0e1a2b" />
      <circle cx="96" cy="20" r="9" fill="#c9a45c" opacity=".35" />
      <path d={shape[id] ?? 'M20 80 h80 M40 80 V40 h40 V80'} fill="none" stroke="#e0c48a" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M0 84 h120" stroke="#9c6b3c" strokeWidth="1" />
    </svg>
  );
}

export function MonumentList() {
  const [country, setCountry] = useState('All');
  const countries = [...new Set(MONUMENTS.map((m) => m.country))].sort();
  const list = MONUMENTS.filter((m) => country === 'All' || m.country === country).sort((a, b) => a.period.start - b.period.start);
  return (
    <>
      <PageHeader kicker="Historical Architecture and Monuments" title="Monuments explorer">{MONUMENTS.length} monuments with construction period, materials, transformations and preservation status. All are UNESCO World Heritage properties, linked to their official listings.</PageHeader>
      <div className="mx-auto max-w-[1240px] px-5 py-8">
        <div className="mb-5"><AtlasMap height={360} points={list.map((m) => ({ id: m.id, lonlat: m.coords, label: m.name, kind: 'monument' }))} onPick={(p) => go(`#/monuments/${p.id}`)} /></div>
        <div className="mb-5 flex flex-wrap gap-1.5">{['All', ...countries].map((c) => <button key={c} onClick={() => setCountry(c)} className={cx('rounded-full border px-3 py-1 text-[13px]', country === c ? 'border-gold bg-gold/15 text-gold2' : 'border-rule2 text-mist')}>{c}</button>)}</div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((m) => (
            <a key={m.id} href={`#/monuments/${m.id}`} className="group overflow-hidden rounded-xl border border-rule2 bg-deep/50 hover:border-gold">
              <Emblem id={m.id} className="h-36 w-full" />
              <div className="p-4"><p className="text-[12px] text-gold">{m.country}</p><h2 className="display text-[23px] font-semibold leading-tight group-hover:text-gold2">{m.name}</h2><p className="text-[13px] text-mist"><DateText r={m.period} /> · {m.style}</p></div>
            </a>
          ))}
        </div>
      </div>
    </>
  );
}

export function MonumentPage({ id }: { id: string }) {
  const m = monumentById.get(id);
  useVisit('monument', id);
  if (!m) return <NotFound what="monument" />;
  const commons = `https://commons.wikimedia.org/w/index.php?search=${encodeURIComponent(m.name)}&title=Special:MediaSearch&type=image`;
  return (
    <article>
      <header className="night-grain border-b border-rule px-5 pb-8 pt-10 md:px-10">
        <div className="mx-auto grid max-w-[1100px] items-center gap-8 md:grid-cols-[1fr_360px]">
          <div>
            <a href="#/monuments" className="text-[13px] text-gold hover:underline">← Monuments</a>
            <p className="mt-4 text-[13px] font-medium uppercase tracking-wide text-gold">{m.location}, {m.country}</p>
            <h1 className="display mt-1 text-[clamp(36px,6vw,58px)] font-semibold leading-[1.03] text-parch">{m.name}</h1>
            <p className="display mt-2 text-[22px] text-gold2"><DateText r={m.period} /></p>
            <p className="mt-3 max-w-[65ch] text-[17px] text-mist">{m.summary}</p>
            <div className="mt-4 flex flex-wrap gap-2"><ConfidenceBadge c={m.confidence} />{m.unesco && <Tag gold>UNESCO World Heritage · inscribed {m.unesco.inscribed}{m.unesco.note ? ` · ${m.unesco.note}` : ''}</Tag>}</div>
          </div>
          <div className="overflow-hidden rounded-xl border border-rule2"><Emblem id={m.id} className="h-56 w-full" /><p className="bg-navy px-3 py-2 text-[12px] text-fog">Illustrative emblem. No photographs are bundled yet; see freely licensed images on <a className="text-gold underline" href={commons} target="_blank" rel="noreferrer">Wikimedia Commons <ExternalLink size={11} className="inline" /></a>.</p></div>
        </div>
      </header>
      <div className="parchment px-5 py-10 md:px-10">
        <div className="mx-auto grid max-w-[1100px] gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="prose-hist space-y-6 text-ink">
            <section><h2 className="display text-[26px] font-semibold text-sepia">Historical context</h2><p>{m.context}</p></section>
            <section><h2 className="display text-[26px] font-semibold text-sepia">Architectural style and materials</h2><p>{m.style}. Built with {m.materials.join('; ').toLowerCase()}.</p></section>
            <section><h2 className="display text-[26px] font-semibold text-sepia">Cultural significance</h2><p>{m.significance}</p></section>
            <section><h2 className="display text-[26px] font-semibold text-sepia">Historical transformations</h2><p>{m.transformations}</p></section>
            <section><h2 className="display text-[26px] font-semibold text-sepia">Preservation status</h2><p>{m.preservation}</p></section>
            <div className="rounded-xl border border-dashed border-bronze/40 bg-ivory/40 p-4 font-sans text-[14px] text-sepia"><Box size={16} className="mr-1.5 inline" />3D preview: no openly licensed, verified 3D model has been integrated for this monument yet. Candidate sources (e.g. CyArk, Smithsonian 3D, museum scans) need licence review first.</div>
            <Interpretations items={m.interpretations} light />
          </div>
          <aside className="space-y-6">
            <div className="overflow-hidden rounded-xl border border-sepia/20"><AtlasMap height={220} points={[{ id: m.id, lonlat: m.coords, label: m.name, kind: 'monument' }]} focus={m.coords} /></div>
            <RelatedLinks light items={related('monument', m.id, m)} />
            <div><p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-bronze">Sources</p><Sources keys={m.sources} light /></div>
            <ReviewNote updated={m.updated} light />
          </aside>
        </div>
      </div>
    </article>
  );
}
