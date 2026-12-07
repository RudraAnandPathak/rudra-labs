import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import * as S from './schema';
import { CIVS, PEOPLE, EVENTS, MONUMENTS, PLACES, PERIODS, DOCUMENTS, DISCOVERIES, ROUTES, COLLECTIONS, SOURCE_REGISTRY, parseRef, civById, personById, eventById, monumentById, documentById } from './index';
import { resolveSource } from '../lib/sources';

const check = (name: string, schema: z.ZodTypeAny, rows: unknown[]) => it(`${name}: every record matches the schema`, () => {
  const errs = rows.flatMap((r, i) => { const p = schema.safeParse(r); return p.success ? [] : [`${(r as { id?: string }).id ?? i}: ${p.error.issues.map((x) => `${x.path.join('.')} ${x.message}`).join('; ')}`]; });
  expect(errs).toEqual([]);
});

describe('schemas', () => {
  check('civilisations', S.civSchema, CIVS); check('people', S.personSchema, PEOPLE); check('events', S.eventSchema, EVENTS);
  check('monuments', S.monumentSchema, MONUMENTS); check('places', S.placeSchema, PLACES); check('periods', S.periodSchema, PERIODS);
  check('documents', S.documentSchema, DOCUMENTS); check('discoveries', S.discoverySchema, DISCOVERIES); check('routes', S.routeSchema, ROUTES);
  check('collections', S.collectionSchema, COLLECTIONS);
});

describe('integrity', () => {
  it('ids are unique per type', () => {
    for (const xs of [CIVS, PEOPLE, EVENTS, MONUMENTS, PLACES, PERIODS, DOCUMENTS, DISCOVERIES]) {
      const ids = xs.map((x) => x.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });
  it('all cross-references resolve', () => {
    const bad: string[] = [];
    const need = (m: Map<string, unknown>, ids: string[] | undefined, where: string) => ids?.forEach((id) => { if (!m.has(id)) bad.push(`${where} → ${id}`); });
    CIVS.forEach((c) => { need(personById, c.people, `civ ${c.id}`); need(eventById, c.events, `civ ${c.id}`); need(monumentById, c.monuments, `civ ${c.id}`); });
    PEOPLE.forEach((p) => { need(civById, p.civs, `person ${p.id}`); need(eventById, p.events, `person ${p.id}`); });
    EVENTS.forEach((e) => { need(civById, e.civs, `event ${e.id}`); need(personById, e.people, `event ${e.id}`); need(eventById, e.related, `event ${e.id}`); });
    MONUMENTS.forEach((m) => { need(civById, m.civs, `monument ${m.id}`); need(personById, m.people, `monument ${m.id}`); });
    PLACES.forEach((p) => need(civById, p.civs, `place ${p.id}`));
    PERIODS.forEach((p) => need(civById, p.civs, `period ${p.id}`));
    DOCUMENTS.forEach((d) => { need(civById, d.civs, `doc ${d.id}`); need(personById, d.people, `doc ${d.id}`); need(eventById, d.events, `doc ${d.id}`); });
    DISCOVERIES.forEach((d) => need(civById, d.civs, `discovery ${d.id}`));
    COLLECTIONS.forEach((c) => c.items.forEach((i) => { if (!parseRef(i)) bad.push(`collection ${c.id} → ${i}`); }));
    void documentById;
    expect(bad).toEqual([]);
  });
  it('every src: source exists in the registry', () => {
    const all = [CIVS, PEOPLE, EVENTS, MONUMENTS, PLACES, DOCUMENTS, DISCOVERIES, ROUTES].flat().flatMap((x) => x.sources);
    const missing = all.filter((s) => s.startsWith('src:') && !SOURCE_REGISTRY[s.slice(4)]);
    expect(missing).toEqual([]);
    expect(resolveSource('unesco:252').url).toBe('https://whc.unesco.org/en/list/252');
  });
  it('people died after they were born', () => {
    expect(PEOPLE.filter((p) => p.born && p.died && p.died.y < p.born.y).map((p) => p.id)).toEqual([]);
  });
  it('lists the spec civilisations', () => {
    for (const id of ['indus', 'vedic', 'maurya', 'gupta', 'chola', 'pallava', 'delhi-sultanate', 'mughal', 'maratha', 'vijayanagara', 'ancient-greece', 'roman-republic', 'roman-empire', 'byzantine', 'frankish', 'hre', 'ottoman', 'british-empire', 'shang', 'zhou', 'qin', 'han', 'tang', 'song', 'ming', 'qing', 'egypt', 'kush', 'aksum', 'mali', 'songhai', 'great-zimbabwe', 'olmec', 'maya', 'aztec', 'inca', 'sumer', 'akkad', 'babylon', 'assyria', 'achaemenid', 'sasanian']) expect(civById.has(id), id).toBe(true);
  });
});
