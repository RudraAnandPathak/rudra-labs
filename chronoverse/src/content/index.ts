/** Content access layer. Components import from here, never from the JSON files directly. */
import civs from './civilisations.json';
import people from './people.json';
import events from './events.json';
import monuments from './monuments.json';
import places from './places.json';
import periods from './periods.json';
import documents from './documents.json';
import discoveries from './discoveries.json';
import routes from './routes.json';
import collections from './collections.json';
import sourceRegistry from './sources.json';
import type { Civilisation, Person, HistEvent, Monument, Place, Period, HistDocument, Discovery, Route, Collection, EntityType } from './types';

export const CIVS = civs as unknown as Civilisation[];
export const PEOPLE = people as unknown as Person[];
export const EVENTS = events as unknown as HistEvent[];
export const MONUMENTS = monuments as unknown as Monument[];
export const PLACES = places as unknown as Place[];
export const PERIODS = periods as unknown as Period[];
export const DOCUMENTS = documents as unknown as HistDocument[];
export const DISCOVERIES = discoveries as unknown as Discovery[];
export const ROUTES = routes as unknown as Route[];
export const COLLECTIONS = collections as unknown as Collection[];
export const SOURCE_REGISTRY = sourceRegistry as Record<string, RegistrySource>;

export interface RegistrySource { title: string; publisher: string; url?: string; type: 'primary' | 'secondary' | 'tertiary'; kind: string; note?: string }

const by = <T extends { id: string }>(xs: T[]) => new Map(xs.map((x) => [x.id, x]));
export const civById = by(CIVS);
export const personById = by(PEOPLE);
export const eventById = by(EVENTS);
export const monumentById = by(MONUMENTS);
export const placeById = by(PLACES);
export const documentById = by(DOCUMENTS);
export const discoveryById = by(DISCOVERIES);
export const periodById = by(PERIODS);

export interface EntityRef { type: EntityType; id: string; title: string; subtitle: string; href: string }

export const ROUTE_OF: Record<EntityType, string> = { civ: 'civilisations', person: 'people', event: 'events', monument: 'monuments', place: 'atlas', period: 'timeline', document: 'archive', discovery: 'discoveries' };

export function ref(type: EntityType, id: string): EntityRef | null {
  const href = type === 'place' ? `#/atlas?focus=${id}` : type === 'period' ? `#/timeline?period=${id}` : `#/${ROUTE_OF[type]}/${id}`;
  switch (type) {
    case 'civ': { const x = civById.get(id); return x ? { type, id, title: x.name, subtitle: x.region, href } : null; }
    case 'person': { const x = personById.get(id); return x ? { type, id, title: x.name, subtitle: x.roles.join(', '), href } : null; }
    case 'event': { const x = eventById.get(id); return x ? { type, id, title: x.title, subtitle: x.category, href } : null; }
    case 'monument': { const x = monumentById.get(id); return x ? { type, id, title: x.name, subtitle: x.country, href } : null; }
    case 'place': { const x = placeById.get(id); return x ? { type, id, title: x.name, subtitle: x.modern ?? x.region, href } : null; }
    case 'period': { const x = periodById.get(id); return x ? { type, id, title: x.name, subtitle: x.era, href } : null; }
    case 'document': { const x = documentById.get(id); return x ? { type, id, title: x.title, subtitle: x.type, href } : null; }
    case 'discovery': { const x = discoveryById.get(id); return x ? { type, id, title: x.title, subtitle: x.site, href } : null; }
  }
}

/** Parse "civ:maurya" style references used in collections. */
export function parseRef(s: string): EntityRef | null {
  const [t, id] = s.split(':');
  return ref(t as EntityType, id);
}

/** Reverse links: everything that mentions a given entity (e.g. events that list a person). */
export function backlinks(type: EntityType, id: string): EntityRef[] {
  const out: EntityRef[] = [];
  const push = (t: EntityType, xid: string) => { const r = ref(t, xid); if (r && !(t === type && xid === id)) out.push(r); };
  if (type === 'civ') {
    PEOPLE.filter((p) => p.civs?.includes(id)).forEach((p) => push('person', p.id));
    EVENTS.filter((e) => e.civs?.includes(id)).forEach((e) => push('event', e.id));
    MONUMENTS.filter((m) => m.civs?.includes(id)).forEach((m) => push('monument', m.id));
    PLACES.filter((p) => p.civs?.includes(id)).forEach((p) => push('place', p.id));
    DOCUMENTS.filter((d) => d.civs?.includes(id)).forEach((d) => push('document', d.id));
    DISCOVERIES.filter((d) => d.civs?.includes(id)).forEach((d) => push('discovery', d.id));
  }
  if (type === 'person') {
    EVENTS.filter((e) => e.people?.includes(id)).forEach((e) => push('event', e.id));
    CIVS.filter((c) => c.people?.includes(id)).forEach((c) => push('civ', c.id));
    MONUMENTS.filter((m) => m.people?.includes(id)).forEach((m) => push('monument', m.id));
    DOCUMENTS.filter((d) => d.people?.includes(id)).forEach((d) => push('document', d.id));
  }
  if (type === 'event') {
    PEOPLE.filter((p) => p.events?.includes(id)).forEach((p) => push('person', p.id));
    CIVS.filter((c) => c.events?.includes(id)).forEach((c) => push('civ', c.id));
    EVENTS.filter((e) => e.related?.includes(id)).forEach((e) => push('event', e.id));
    DOCUMENTS.filter((d) => d.events?.includes(id)).forEach((d) => push('document', d.id));
  }
  if (type === 'monument') {
    CIVS.filter((c) => c.monuments?.includes(id)).forEach((c) => push('civ', c.id));
  }
  const seen = new Set<string>();
  return out.filter((r) => { const k = `${r.type}:${r.id}`; if (seen.has(k)) return false; seen.add(k); return true; });
}

/** Merge forward and backward links, de-duplicated. */
export function related(type: EntityType, id: string, forward: { civs?: string[]; people?: string[]; events?: string[]; monuments?: string[]; related?: string[] }): EntityRef[] {
  const f: (EntityRef | null)[] = [
    ...(forward.civs ?? []).map((x) => ref('civ', x)),
    ...(forward.people ?? []).map((x) => ref('person', x)),
    ...(forward.events ?? []).map((x) => ref('event', x)),
    ...(forward.related ?? []).map((x) => ref('event', x)),
    ...(forward.monuments ?? []).map((x) => ref('monument', x)),
  ];
  const all = [...f.filter(Boolean) as EntityRef[], ...backlinks(type, id)];
  const seen = new Set<string>();
  return all.filter((r) => { const k = `${r.type}:${r.id}`; if (seen.has(k)) return false; seen.add(k); return true; });
}

export const DATASET_UPDATED = '2026-12-04';
