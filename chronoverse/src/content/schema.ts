/** Zod validation of every content file — run by the test suite so bad data never ships. */
import { z } from 'zod';

const year = z.number().int().refine((y) => y !== 0, 'There is no year 0');
const md = z.string().regex(/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/);
export const dateRange = z.object({
  start: year, end: year.optional(), approx: z.union([z.boolean(), z.literal('start'), z.literal('end')]).optional(),
  precision: z.enum(['day', 'year', 'decade', 'century', 'millennium']).optional(), md: md.optional(), endMd: md.optional(),
  debated: z.string().optional(), ongoing: z.boolean().optional(),
}).strict().refine((r) => r.end === undefined || r.end >= r.start, 'end before start');
const lifeDate = z.object({ y: year, md: md.optional(), approx: z.boolean().optional(), note: z.string().optional() }).strict();
const lonlat = z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]);
const region = z.enum(['South Asia', 'Europe', 'East Asia', 'Africa', 'Americas', 'Middle East', 'Central Asia', 'Southeast Asia', 'Global']);
const sourceKey = z.string().regex(/^(wp|brit|unesco|whe|src):.+/);
const interp = z.array(z.object({ topic: z.string(), views: z.array(z.string()).min(2) }).strict()).optional();
const base = {
  id: z.string().regex(/^[a-z0-9-]+$/), summary: z.string().min(20), region, sources: z.array(sourceKey).min(1),
  confidence: z.enum(['established', 'probable', 'debated', 'uncertain']).optional(), review: z.enum(['editorial-draft', 'reviewed']),
  updated: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), tags: z.array(z.string()).optional(), interpretations: interp,
};
const ids = z.array(z.string()).optional();
const text = z.string().min(10);

export const civSchema = z.object({
  ...base, name: z.string(), kind: z.enum(['civilisation', 'empire', 'dynasty', 'kingdom', 'sultanate', 'period', 'confederacy']),
  period: dateRange, location: z.string(), capitals: z.array(z.string()).optional(), core: lonlat,
  extent: z.enum(['documented', 'approximate', 'disputed', 'unknown']), extentNote: text, rulers: z.array(z.string()).optional(),
  people: ids, events: ids, monuments: ids, india: z.enum(['ancient', 'early-medieval', 'medieval', 'colonial', 'modern']).optional(), featured: z.boolean().optional(),
  profile: z.object({ intro: text, political: text, economy: text, society: text, culture: text, architecture: text, science: text, military: text, trade: text, technology: text, riseDecline: text, legacy: text }).strict().optional(),
}).strict();

export const personSchema = z.object({
  ...base, name: z.string(), roles: z.array(z.enum(['Ruler', 'Emperor', 'Scientist', 'Philosopher', 'Mathematician', 'Explorer', 'Artist', 'Writer', 'Reformer', 'Revolutionary', 'Political leader', 'Religious and intellectual figure'])).min(1),
  born: lifeDate.optional(), died: lifeDate.optional(), reign: dateRange.optional(), origin: z.string(), coords: lonlat.optional(),
  achievements: z.array(z.string()).min(1), significance: text, civs: ids, events: ids, featured: z.boolean().optional(),
}).strict();

export const eventSchema = z.object({
  ...base, title: z.string(), category: z.enum(['Political', 'Revolution', 'War', 'Treaty', 'Scientific', 'Cultural', 'Religious', 'Economic', 'Independence', 'Technological', 'Constitutional']),
  date: dateRange, location: z.string(), coords: lonlat.optional(), background: text, causes: z.array(z.string()).min(1), developments: z.array(z.string()).min(1),
  participants: z.array(z.string()).min(1), consequences: z.array(z.string()).min(1), significance: text,
  people: ids, civs: ids, related: ids, india: z.array(z.enum(['freedom', 'constitution', 'dynasties', 'modern'])).optional(), featured: z.boolean().optional(),
}).strict();

export const monumentSchema = z.object({
  ...base, name: z.string(), location: z.string(), country: z.string(), coords: lonlat, period: dateRange, context: text, style: z.string(),
  materials: z.array(z.string()).min(1), significance: text, transformations: text, preservation: text,
  unesco: z.object({ id: z.number().int(), inscribed: z.number().int(), note: z.string().optional() }).strict().optional(), civs: ids, people: ids,
}).strict();

export const placeSchema = z.object({ ...base, name: z.string(), modern: z.string().optional(), coords: lonlat, founded: dateRange.optional(), kind: z.enum(['city', 'archaeological-site', 'port']), civs: ids }).strict();
export const periodSchema = z.object({ id: z.string(), name: z.string(), era: z.enum(['Prehistory', 'Ancient', 'Medieval', 'Early Modern', 'Modern', 'Contemporary']), range: dateRange, region, note: z.string(), civs: ids }).strict();
export const documentSchema = z.object({
  ...base, title: z.string(), type: z.enum(['Treaty', 'Letter', 'Speech', 'Inscription', 'Manuscript', 'Government record', 'Photograph', 'Map', 'Archaeological record', 'Legal code']),
  date: dateRange, author: z.string(), context: text, language: z.string(), holding: z.string(), digitised: z.string(), transcription: z.string(), rights: z.string(), civs: ids, people: ids, events: ids,
}).strict();
export const discoverySchema = z.object({
  ...base, title: z.string(), found: dateRange, dates: dateRange, site: z.string(), coords: lonlat, finding: text, status: z.enum(['established', 'debated', 'speculative']), statusNote: z.string(), discoveredBy: z.string(), civs: ids,
}).strict();
export const routeSchema = z.object({ id: z.string(), name: z.string(), period: dateRange, note: text, points: z.array(lonlat).min(2), sources: z.array(sourceKey).min(1) }).strict();
export const collectionSchema = z.object({ id: z.string(), title: z.string(), description: z.string(), items: z.array(z.string().regex(/^(civ|person|event|monument|place|period|document|discovery):[a-z0-9-]+$/)).min(1) }).strict();
