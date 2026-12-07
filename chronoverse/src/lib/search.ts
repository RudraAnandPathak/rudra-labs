/**
 * Lightweight in-memory search across every content type. Shared by the browser (global search,
 * autocomplete) and the server (retrieval context for the AI assistant).
 */
import { CIVS, PEOPLE, EVENTS, MONUMENTS, PLACES, PERIODS, DOCUMENTS, DISCOVERIES, ref, type EntityRef } from '../content';
import type { EntityType } from '../content/types';

export interface Doc { ref: EntityRef; year?: number; region: string; title: string; text: string; keywords: string; summary: string; sources: string[] }

const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9\s-]/g, ' ');
const STOP = new Set(['the', 'of', 'and', 'a', 'an', 'in', 'on', 'to', 'for', 'what', 'who', 'how', 'why', 'did', 'was', 'were', 'is', 'are', 'with', 'by', 'from', 'at', 'as', 'between', 'about']);
export const tokens = (s: string) => norm(s).split(/\s+/).filter((t) => t.length > 1 && !STOP.has(t));

function build(): Doc[] {
  const d: Doc[] = [];
  const add = (type: EntityType, id: string, year: number | undefined, region: string, title: string, parts: (string | undefined)[], kw: (string | undefined)[], summary: string, sources: string[]) => {
    const r = ref(type, id);
    if (r) d.push({ ref: r, year, region, title, text: norm(parts.filter(Boolean).join(' ')), keywords: norm(kw.filter(Boolean).join(' ')), summary, sources });
  };
  CIVS.forEach((c) => add('civ', c.id, c.period.start, c.region, c.name, [c.summary, c.location, c.profile?.intro, c.profile?.political, c.profile?.legacy, (c.rulers ?? []).join(' '), (c.capitals ?? []).join(' ')], [c.name, c.kind, c.region, ...(c.tags ?? [])], c.summary, c.sources));
  PEOPLE.forEach((p) => add('person', p.id, p.born?.y ?? p.reign?.start, p.region, p.name, [p.summary, p.origin, p.significance, p.achievements.join(' ')], [p.name, ...p.roles], p.summary, p.sources));
  EVENTS.forEach((e) => add('event', e.id, e.date.start, e.region, e.title, [e.summary, e.location, e.background, e.causes.join(' '), e.consequences.join(' '), e.participants.join(' ')], [e.title, e.category], e.summary, e.sources));
  MONUMENTS.forEach((m) => add('monument', m.id, m.period.start, m.region, m.name, [m.summary, m.location, m.country, m.style, m.context], [m.name, m.country, 'monument'], m.summary, m.sources));
  PLACES.forEach((p) => add('place', p.id, p.founded?.start, p.region, p.name, [p.summary, p.modern], [p.name, p.kind, 'city place'], p.summary, p.sources));
  PERIODS.forEach((p) => add('period', p.id, p.range.start, p.region, p.name, [p.note, p.era], [p.name, p.era, 'period age era'], p.note, []));
  DOCUMENTS.forEach((x) => add('document', x.id, x.date.start, x.region, x.title, [x.summary, x.context, x.author, x.holding], [x.title, x.type, 'document'], x.summary, x.sources));
  DISCOVERIES.forEach((x) => add('discovery', x.id, x.found.start, x.region, x.title, [x.summary, x.finding, x.site], [x.title, 'discovery archaeology excavation'], x.summary, x.sources));
  return d;
}

let INDEX: Doc[] | null = null;
export const index = () => (INDEX ??= build());

export interface Hit { doc: Doc; score: number }

/** Score: title prefix ≫ keyword ≫ body; every query token must match somewhere (AND), with prefix matching. */
export function search(query: string, opts: { types?: EntityType[]; region?: string; limit?: number } = {}): Hit[] {
  const q = tokens(query);
  if (!q.length) return [];
  const qn = norm(query).trim();
  const out: Hit[] = [];
  for (const doc of index()) {
    if (opts.types?.length && !opts.types.includes(doc.ref.type)) continue;
    if (opts.region && opts.region !== 'All' && doc.region !== opts.region) continue;
    const title = norm(doc.title);
    const tw = title.split(/\s+/), kw = doc.keywords.split(/\s+/), bw = doc.text.split(/\s+/);
    let score = 0, ok = true;
    for (const t of q) {
      const s = tw.some((w) => w === t) ? 12 : tw.some((w) => w.startsWith(t)) ? 8 : kw.some((w) => w.startsWith(t)) ? 5 : bw.some((w) => w.startsWith(t)) ? 1.5 : 0;
      if (!s) { ok = false; break; }
      score += s;
    }
    if (!ok) continue;
    if (title === qn) score += 30; else if (title.startsWith(qn)) score += 15;
    out.push({ doc, score });
  }
  return out.sort((a, b) => b.score - a.score || a.doc.title.localeCompare(b.doc.title)).slice(0, opts.limit ?? 50);
}

/** Looser retrieval for long natural-language questions: rank by number of matching tokens (OR). */
export function retrieve(question: string, limit = 6): Doc[] {
  const q = tokens(question);
  if (!q.length) return [];
  return index().map((doc) => {
    const tw = norm(doc.title).split(/\s+/), kw = doc.keywords.split(/\s+/), bw = doc.text.split(/\s+/);
    let s = 0;
    for (const t of q) s += tw.some((w) => w.startsWith(t)) ? 6 : kw.some((w) => w.startsWith(t)) ? 3 : bw.some((w) => w.startsWith(t)) ? 1 : 0;
    return { doc, s };
  }).filter((x) => x.s >= 3).sort((a, b) => b.s - a.s).slice(0, limit).map((x) => x.doc);
}

export const TYPE_LABEL: Record<EntityType, string> = { civ: 'Civilisation', person: 'Personality', event: 'Event', monument: 'Monument', place: 'Place', period: 'Period', document: 'Document', discovery: 'Discovery' };
