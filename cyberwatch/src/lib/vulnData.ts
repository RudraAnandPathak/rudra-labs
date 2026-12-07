import type { Cve, KevItem, NotableFile, VulnFile } from './types';
import { BAND_ORDER, bandOf } from './cvss';

export type SortKey = 'published' | 'modified' | 'cvss' | 'epss' | 'kev';
export const SORTS: { key: SortKey; label: string }[] = [
  { key: 'published', label: 'Newest published' }, { key: 'modified', label: 'Recently modified' },
  { key: 'cvss', label: 'Highest CVSS' }, { key: 'epss', label: 'Highest exploit probability (EPSS)' }, { key: 'kev', label: 'Most recently added to CISA KEV' },
];

export interface Filters {
  q: string; severity: string; kevOnly: boolean; ransomwareOnly: boolean; days: number; // 0 = any time
  cwe: string;
}
export const NO_FILTERS: Filters = { q: '', severity: '', kevOnly: false, ransomwareOnly: false, days: 0, cwe: '' };

export function severityOf(c: Cve): string {
  const s = c.cvss?.severity;
  if (s && s in BAND_ORDER) return s;
  return bandOf(c.cvss?.score);
}

const norm = (s: string) => s.toLowerCase();

/** Snapshot records, with the notable list merged in (the notable record wins because it carries a nickname). */
export function snapshotMap(v: VulnFile, n: NotableFile): Map<string, Cve> {
  const m = new Map<string, Cve>();
  for (const c of v.items) m.set(c.id, { ...c, origin: 'snapshot' });
  for (const c of n.items) m.set(c.id, { ...(m.get(c.id) ?? {}), ...c, origin: 'snapshot' } as Cve);
  return m;
}

/** A KEV entry shown as a vulnerability row when NVD data for it is not in the snapshot. No score is invented. */
export function fromKev(k: KevItem): Cve {
  return {
    id: k.id, published: null, modified: null, status: null, description: k.summary, cvss: null, cwes: k.cwes, affected: [{ vendor: k.vendor, product: k.product, kind: 'a', versions: ['see the vendor advisory'] }],
    references: [], kev: { added: k.added, ransomware: k.ransomware, due: k.due, action: k.action }, epss: null,
    source: 'CISA Known Exploited Vulnerabilities Catalog', url: k.url, retrieved: k.retrieved, verification: 'OFFICIAL', confidence: 'HIGH', origin: 'snapshot',
    nickname: k.name,
  };
}

export function matches(c: Cve, f: Filters, today: string): boolean {
  if (f.severity && severityOf(c) !== f.severity) return false;
  if (f.kevOnly && !c.kev) return false;
  if (f.ransomwareOnly && !c.kev?.ransomware) return false;
  if (f.cwe && !c.cwes.includes(f.cwe)) return false;
  if (f.days && c.published) {
    const age = (Date.parse(today) - Date.parse(c.published)) / 86400000;
    if (age > f.days) return false;
  }
  const q = norm(f.q.trim());
  if (q) {
    const hay = norm(`${c.id} ${c.nickname ?? ''} ${c.description} ${c.cwes.join(' ')} ${c.affected.map((a) => `${a.vendor} ${a.product}`).join(' ')}`);
    return q.split(/\s+/).every((t) => hay.includes(t));
  }
  return true;
}

export function sortCves(list: Cve[], key: SortKey): Cve[] {
  const by: Record<SortKey, (c: Cve) => number | string> = {
    published: (c) => c.published ?? '', modified: (c) => c.modified ?? '', cvss: (c) => c.cvss?.score ?? -1, epss: (c) => c.epss?.score ?? -1, kev: (c) => c.kev?.added ?? '',
  };
  const f = by[key];
  return [...list].sort((a, b) => {
    const x = f(a), y = f(b);
    if (x < y) return 1;
    if (x > y) return -1;
    return a.id < b.id ? 1 : -1;
  });
}

export function paginate<T>(items: T[], page: number, size: number): { rows: T[]; pages: number; page: number } {
  const pages = Math.max(1, Math.ceil(items.length / size));
  const p = Math.min(Math.max(1, page), pages);
  return { rows: items.slice((p - 1) * size, p * size), pages, page: p };
}

// ------------------------------------------------------------------------------------------ live-window helpers

/** NVD returns results oldest-first and has no sort parameter. To show the newest, read the final window of the result set. */
export function liveWindow(total: number, size: number, before?: number): { start: number; count: number; done: boolean } {
  const end = before ?? total;
  const start = Math.max(0, end - size);
  return { start, count: Math.max(0, end - start), done: start === 0 };
}

/** Join CISA KEV and EPSS onto a record that came from NVD. NVD only says "in KEV"; the ransomware flag comes from CISA's own file. */
export function enrich(c: Cve, kev: Map<string, KevItem>, epss: Record<string, { score: number; percentile: number; date?: string }>): Cve {
  const k = kev.get(c.id);
  return {
    ...c,
    kev: k ? { added: k.added, ransomware: k.ransomware, due: k.due, action: k.action } : c.kev ?? null,
    epss: epss[c.id] ?? c.epss ?? null,
  };
}

/** The shipped snapshot as one searchable list: recent NVD records, the notable list, and every KEV entry not otherwise present. */
export function snapshotAll(v: VulnFile, n: NotableFile, kev: KevItem[]): Cve[] {
  const m = snapshotMap(v, n);
  const byKev = new Map(kev.map((k) => [k.id, k]));
  const out: Cve[] = [];
  for (const c of m.values()) out.push(enrich(c, byKev, {}));
  for (const k of kev) if (!m.has(k.id)) out.push(fromKev(k));
  return out;
}
