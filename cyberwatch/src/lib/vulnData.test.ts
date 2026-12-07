import { describe, expect, it } from 'vitest';
import { NO_FILTERS, enrich, liveWindow, matches, paginate, sortCves, severityOf } from './vulnData';
import type { Cve, KevItem } from './types';

const base = { source: 's', url: 'u', retrieved: '2026-11-25', verification: 'OFFICIAL', confidence: 'HIGH', status: null, references: [], affected: [] } as const;
const mk = (id: string, o: Partial<Cve> = {}): Cve => ({ ...base, id, published: '2026-11-01', modified: '2026-11-02', description: 'A flaw in Widget', cvss: { version: '3.1', score: 5, severity: 'MEDIUM', vector: null, scoredBy: 'NVD' }, cwes: [], ...o }) as Cve;

describe('matches', () => {
  const a = mk('CVE-2026-0001', { description: 'Path traversal in Acme Gateway', cwes: ['CWE-22'], affected: [{ vendor: 'acme', product: 'gateway', kind: 'a', versions: [] }] });
  it('requires every search word, case-insensitively, across id, text, product and CWE', () => {
    expect(matches(a, { ...NO_FILTERS, q: 'acme traversal' }, '2026-11-25')).toBe(true);
    expect(matches(a, { ...NO_FILTERS, q: 'acme overflow' }, '2026-11-25')).toBe(false);
    expect(matches(a, { ...NO_FILTERS, q: 'cwe-22' }, '2026-11-25')).toBe(true);
    expect(matches(a, { ...NO_FILTERS, q: 'CVE-2026-0001' }, '2026-11-25')).toBe(true);
  });
  it('filters by severity, KEV, ransomware, CWE and age', () => {
    expect(matches(a, { ...NO_FILTERS, severity: 'CRITICAL' }, '2026-11-25')).toBe(false);
    expect(matches(a, { ...NO_FILTERS, severity: 'MEDIUM' }, '2026-11-25')).toBe(true);
    expect(matches(a, { ...NO_FILTERS, kevOnly: true }, '2026-11-25')).toBe(false);
    const k = mk('CVE-2026-0002', { kev: { added: '2026-11-03', ransomware: true } });
    expect(matches(k, { ...NO_FILTERS, ransomwareOnly: true }, '2026-11-25')).toBe(true);
    expect(matches(a, { ...NO_FILTERS, cwe: 'CWE-22' }, '2026-11-25')).toBe(true);
    expect(matches(a, { ...NO_FILTERS, cwe: 'CWE-79' }, '2026-11-25')).toBe(false);
    expect(matches(a, { ...NO_FILTERS, days: 7 }, '2026-11-25')).toBe(false);
    expect(matches(a, { ...NO_FILTERS, days: 30 }, '2026-11-25')).toBe(true);
  });
});

describe('sortCves', () => {
  const list = [mk('CVE-2026-0001', { published: '2026-10-01', cvss: { version: '3.1', score: 9.8, severity: 'CRITICAL', vector: null, scoredBy: 'NVD' } }), mk('CVE-2026-0002', { published: '2026-11-20' }), mk('CVE-2026-0003', { published: '2026-11-20', cvss: null })];
  it('sorts newest first with a stable id tie-break', () => { expect(sortCves(list, 'published').map((c) => c.id)).toEqual(['CVE-2026-0003', 'CVE-2026-0002', 'CVE-2026-0001']); });
  it('sorts by CVSS with unscored last', () => { expect(sortCves(list, 'cvss').map((c) => c.id)).toEqual(['CVE-2026-0001', 'CVE-2026-0002', 'CVE-2026-0003']); });
  it('does not mutate its input', () => { const copy = [...list]; sortCves(list, 'cvss'); expect(list).toEqual(copy); });
  it('severityOf falls back to the score and NONE', () => { expect(severityOf(list[0])).toBe('CRITICAL'); expect(severityOf(list[2])).toBe('NONE'); });
});

describe('paginate', () => {
  const items = Array.from({ length: 45 }, (_, i) => i);
  it('slices and counts pages', () => { const p = paginate(items, 3, 20); expect(p.rows).toHaveLength(5); expect(p.pages).toBe(3); });
  it('clamps an out-of-range page and handles empty input', () => { expect(paginate(items, 99, 20).page).toBe(3); expect(paginate(items, -4, 20).page).toBe(1); expect(paginate([], 1, 20)).toEqual({ rows: [], pages: 1, page: 1 }); });
});

describe('liveWindow (NVD returns oldest first, so the newest are at the end)', () => {
  it('reads the final window first', () => { expect(liveWindow(1000, 200)).toEqual({ start: 800, count: 200, done: false }); });
  it('walks backwards and finishes at zero', () => { expect(liveWindow(1000, 200, 800)).toEqual({ start: 600, count: 200, done: false }); expect(liveWindow(1000, 200, 150)).toEqual({ start: 0, count: 150, done: true }); });
  it('handles small and empty sets', () => { expect(liveWindow(37, 200)).toEqual({ start: 0, count: 37, done: true }); expect(liveWindow(0, 200)).toEqual({ start: 0, count: 0, done: true }); });
});

describe('enrich', () => {
  it('adds KEV (with the ransomware flag from CISA) and EPSS to an NVD record', () => {
    const k = { id: 'CVE-2026-0001', added: '2026-11-03', due: '2026-11-24', ransomware: true, action: 'Patch' } as unknown as KevItem;
    const e = enrich(mk('CVE-2026-0001'), new Map([[k.id, k]]), { 'CVE-2026-0001': { score: 0.5, percentile: 0.9 } });
    expect(e.kev?.ransomware).toBe(true); expect(e.epss?.score).toBe(0.5);
  });
  it('leaves a non-KEV record without a KEV flag', () => { expect(enrich(mk('CVE-2026-0009'), new Map(), {}).kev).toBeNull(); });
});
