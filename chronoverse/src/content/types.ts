/**
 * ChronoVerse content model. All historical content lives in /src/content/*.json and is validated
 * against these shapes (src/content/schema.ts) — React components never hard-code history.
 *
 * Years are historical years: negative = BCE, positive = CE, there is no year 0.
 */
export type Region = 'South Asia' | 'Europe' | 'East Asia' | 'Africa' | 'Americas' | 'Middle East' | 'Central Asia' | 'Southeast Asia' | 'Global';
export const REGIONS: Region[] = ['South Asia', 'Europe', 'East Asia', 'Middle East', 'Africa', 'Americas', 'Central Asia', 'Southeast Asia', 'Global'];

export interface DateRange {
  start: number;
  end?: number;
  /** true = whole range approximate; 'start' / 'end' = only that bound. */
  approx?: boolean | 'start' | 'end';
  /** Precision of the bounds, used for display ("c. 6th century BCE"). Default 'year'. */
  precision?: 'day' | 'year' | 'decade' | 'century' | 'millennium';
  /** Month-day of the start (MM-DD), Gregorian unless noted; powers Today in History. */
  md?: string;
  endMd?: string;
  /** Short note when scholars disagree about the dating. */
  debated?: string;
  ongoing?: boolean;
}

/**
 * Source shorthand resolved by lib/sources.ts:
 *  wp:Slug          → Wikipedia article (tertiary)
 *  brit:query       → Encyclopaedia Britannica search (tertiary)
 *  unesco:ID        → UNESCO World Heritage List entry
 *  whe:query        → World History Encyclopedia search (tertiary)
 *  src:id           → registry entry in sources.json (primary / secondary / institutional)
 */
export type SourceKey = string;

export type Confidence = 'established' | 'probable' | 'debated' | 'uncertain';
export type Review = 'editorial-draft' | 'reviewed';
export type Extent = 'documented' | 'approximate' | 'disputed' | 'unknown';

export interface Interpretation { topic: string; views: string[] }

interface Base {
  id: string;
  summary: string;
  region: Region;
  sources: SourceKey[];
  confidence?: Confidence;
  review: Review;
  updated: string;
  tags?: string[];
  interpretations?: Interpretation[];
}

export type IndiaEra = 'ancient' | 'early-medieval' | 'medieval' | 'colonial' | 'modern';

export interface CivProfile {
  intro: string; political: string; economy: string; society: string; culture: string;
  architecture: string; science: string; military: string; trade: string; technology: string;
  riseDecline: string; legacy: string;
}

export interface Civilisation extends Base {
  name: string;
  kind: 'civilisation' | 'empire' | 'dynasty' | 'kingdom' | 'sultanate' | 'period' | 'confederacy';
  period: DateRange;
  location: string;
  capitals?: string[];
  /** Approximate core of the polity [lon, lat] — a point, never a border. */
  core: [number, number];
  extent: Extent;
  extentNote: string;
  rulers?: string[];
  people?: string[];
  events?: string[];
  monuments?: string[];
  india?: IndiaEra;
  featured?: boolean;
  profile?: CivProfile;
}

export type PersonRole = 'Ruler' | 'Emperor' | 'Scientist' | 'Philosopher' | 'Mathematician' | 'Explorer' | 'Artist' | 'Writer' | 'Reformer' | 'Revolutionary' | 'Political leader' | 'Religious and intellectual figure';

export interface LifeDate { y: number; md?: string; approx?: boolean; note?: string }

export interface Person extends Base {
  name: string;
  roles: PersonRole[];
  born?: LifeDate;
  died?: LifeDate;
  reign?: DateRange;
  origin: string;
  coords?: [number, number];
  achievements: string[];
  significance: string;
  civs?: string[];
  events?: string[];
  featured?: boolean;
}

export type EventCategory = 'Political' | 'Revolution' | 'War' | 'Treaty' | 'Scientific' | 'Cultural' | 'Religious' | 'Economic' | 'Independence' | 'Technological' | 'Constitutional';

export interface HistEvent extends Base {
  title: string;
  category: EventCategory;
  date: DateRange;
  location: string;
  coords?: [number, number];
  background: string;
  causes: string[];
  developments: string[];
  participants: string[];
  consequences: string[];
  significance: string;
  people?: string[];
  civs?: string[];
  related?: string[];
  /** Indian History timelines this event belongs to. */
  india?: ('freedom' | 'constitution' | 'dynasties' | 'modern')[];
  featured?: boolean;
}

export interface Monument extends Base {
  name: string;
  location: string;
  country: string;
  coords: [number, number];
  period: DateRange;
  context: string;
  style: string;
  materials: string[];
  significance: string;
  transformations: string;
  preservation: string;
  unesco?: { id: number; inscribed: number; note?: string };
  civs?: string[];
  people?: string[];
}

export interface Place extends Base {
  name: string;
  modern?: string;
  coords: [number, number];
  founded?: DateRange;
  kind: 'city' | 'archaeological-site' | 'port';
  civs?: string[];
}

export interface Period {
  id: string;
  name: string;
  era: 'Prehistory' | 'Ancient' | 'Medieval' | 'Early Modern' | 'Modern' | 'Contemporary';
  range: DateRange;
  region: Region;
  note: string;
  civs?: string[];
}

export interface HistDocument extends Base {
  title: string;
  type: 'Treaty' | 'Letter' | 'Speech' | 'Inscription' | 'Manuscript' | 'Government record' | 'Photograph' | 'Map' | 'Archaeological record' | 'Legal code';
  date: DateRange;
  author: string;
  context: string;
  language: string;
  holding: string;
  digitised: string;
  transcription: string;
  rights: string;
  civs?: string[];
  people?: string[];
  events?: string[];
}

export interface Discovery extends Base {
  title: string;
  found: DateRange;
  dates: DateRange;
  site: string;
  coords: [number, number];
  finding: string;
  status: 'established' | 'debated' | 'speculative';
  statusNote: string;
  discoveredBy: string;
  civs?: string[];
}

export interface Route { id: string; name: string; period: DateRange; note: string; points: [number, number][]; sources: SourceKey[] }

export interface Collection { id: string; title: string; description: string; items: string[] }

/** Future: historical boundary geometry. No datasets are integrated yet (see docs/ATLAS.md). */
export interface BoundaryRecord {
  id: string;
  polity: string;
  validFrom: number;
  validTo: number;
  extent: Extent;
  dataset: string;
  license: string;
  geometry: GeoJSON.Geometry;
  sources: SourceKey[];
}

export type EntityType = 'civ' | 'person' | 'event' | 'monument' | 'place' | 'period' | 'document' | 'discovery';
