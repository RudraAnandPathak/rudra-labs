export type Verification = 'OFFICIAL' | 'REPORTED' | 'COMMUNITY' | 'EDITORIAL' | 'EDUCATIONAL';
export type Confidence = 'HIGH' | 'MEDIUM' | 'LOW';

/** The six provenance fields every record carries. */
export interface Prov {
  source: string;
  url: string;
  published: string | null;
  retrieved: string;
  verification: Verification;
  confidence: Confidence;
}

export interface Cvss {
  version: string;
  score: number | null;
  severity: string | null;
  vector: string | null;
  scoredBy: string;
}
export interface Affected { vendor: string; product: string; kind: string; versions: string[] }
export interface Ref { url: string; tags: string[] }
export interface KevFlag { added: string; ransomware?: boolean; due?: string | null; action?: string | null }
export interface Epss { score: number; percentile: number; date?: string | null }

export interface Cve extends Prov {
  id: string;
  modified: string | null;
  status: string | null;
  description: string;
  cvss: Cvss | null;
  cwes: string[];
  affected: Affected[];
  references: Ref[];
  kev?: KevFlag | null;
  epss?: Epss | null;
  nickname?: string;
  why?: string;
  /** 'live' when it was just read from NVD in this browser session, 'snapshot' when it came from the shipped dataset. */
  origin?: 'live' | 'snapshot';
}

export interface KevItem extends Prov {
  id: string; vendor: string; product: string; name: string; added: string; due: string | null;
  ransomware: boolean; cwes: string[]; summary: string; action: string;
}
export interface KevFile { catalogVersion: string; dateReleased: string; count: number; catalogUrl: string; items: KevItem[] }

export interface VulnFile { windowDays: number; fetched: string; count: number; scope: string; items: Cve[] }
export interface NotableFile { count: number; note: string; items: Cve[] }
export interface CweItem { id: string; name: string; abstraction: string; summary: string }
export interface CweFile { count: number; items: CweItem[]; source: string }

export interface Advisory extends Prov {
  id: string; kind: 'advisory'; title: string; issued: string; severity: string | null; summary: string; sections: string[];
  cves: string[]; categories: string[]; externalReferences: string[];
}
export interface AdvisoryFile {
  count: number; items: Advisory[]; bySeverity: Record<string, number>; byYear: Record<string, number>;
  byCategory: Record<string, number>; officialIndex: string; note: string;
}

export interface NewsAlso { publisher: string; url: string; title: string; published: string | null; kind: string }
export interface NewsItem extends Prov {
  id: string; kind: 'report' | 'analysis' | 'advisory'; title: string; publisher: string; publisherSite: string;
  excerpt: string; tags: string[]; cves: string[]; firstSeen: string; publishedAt: string | null; also: NewsAlso[];
}
export interface FeedStatus { id: string; publisher: string; url: string; kind: string; ok: boolean; items: number; error?: string }
export interface NewsFile {
  count: number; itemsBeforeGrouping: number; retrieved: string; feeds: FeedStatus[]; kinds: Record<string, string>;
  items: NewsItem[]; byPublisher: { publisher: string; count: number }[];
}

export interface CountryRef { name: string; iso: number; alpha2: string; alpha3?: string | null }
export interface Breach extends Prov {
  id: string; name: string; domain: string | null; breachDate: string | null; addedDate: string | null; accounts: number;
  dataClasses: string[]; verified: boolean; retired: boolean; description: string;
  country: { alpha2: string; name: string; iso: number; basis: string } | null;
}
export interface IncidentEvent extends Prov {
  id: string; qid: string; name: string; description: string; date: string; precision: 'day' | 'approx'; endDate: string | null;
  countries: { name: string; iso: number | null; alpha2: string | null }[]; wikipedia: string | null; kind: string;
}
export interface IncidentsFile {
  hibp: { count: number; excluded: { fabricated: number; sensitive: number }; items: Breach[]; license: string; licenseUrl: string };
  events: { count: number; items: IncidentEvent[]; license: string; licenseUrl: string };
}

export interface TimelineEvent extends Prov {
  id: string; date: string; precision: 'day' | 'month' | 'approx'; title: string; category: string; detail: string | null;
  type: 'milestone' | 'vulnerability' | 'incident' | 'breach' | 'advisory';
  cve?: string; cvss?: Cvss | null; kev?: KevFlag | null; countries?: string[]; kind?: string; accounts?: number;
}
export interface TimelineFile { count: number; categories: Record<string, number>; items: TimelineEvent[] }

export interface TrendsFile {
  nvdMonthly: { month: string; total: number | null; critical?: number | null; high?: number | null; asOf?: string }[];
  kevMonthly: { month: string; added: number; ransomware: number }[];
  kevTopVendors: { vendor: string; count: number }[];
  kevTopCwes: { cwe: string; count: number }[];
  kevRansomwareCount: number;
  notes: Record<string, string>;
}

export interface DatasetInfo {
  id: string; label: string; file: string; records: number; source: string; url: string | null;
  verification: Verification; confidence: Confidence; note: string; retrieved: string;
}
export interface Manifest {
  generatedAt: string; retrieved: string; verification: Record<string, string>; confidence: Record<string, string>;
  datasets: DatasetInfo[]; counts: Record<string, number>; files: Record<string, number>;
}
export interface HistoryFile { runs: { date: string; kevCount: number; kevRelease: string; vulnSnapshot: number; advisories: number; newsStories: number; breaches: number; events: number }[] }
