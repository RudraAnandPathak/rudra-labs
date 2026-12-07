import type { Breach, IncidentEvent } from './types';

export interface YearRow { year: string; breaches: number; accounts: number; verified: number }

export function breachesByYear(items: Breach[]): YearRow[] {
  const m = new Map<string, YearRow>();
  for (const b of items) {
    const y = (b.breachDate ?? b.addedDate ?? '').slice(0, 4);
    if (!/^\d{4}$/.test(y)) continue;
    const r = m.get(y) ?? { year: y, breaches: 0, accounts: 0, verified: 0 };
    r.breaches += 1;
    r.accounts += b.accounts;
    r.verified += b.verified ? 1 : 0;
    m.set(y, r);
  }
  return [...m.values()].sort((a, b) => a.year.localeCompare(b.year));
}

export function topDataClasses(items: Breach[], n = 12): { name: string; count: number }[] {
  const m = new Map<string, number>();
  for (const b of items) for (const c of b.dataClasses) m.set(c, (m.get(c) ?? 0) + 1);
  return [...m.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, n);
}

/** A size band for a breach, by the number of accounts HIBP records. This is our banding of one number, not a severity from an authority. */
export type SizeBand = 'Massive' | 'Very large' | 'Large' | 'Moderate';
export function sizeBand(accounts: number): SizeBand {
  if (accounts >= 100_000_000) return 'Massive';
  if (accounts >= 10_000_000) return 'Very large';
  if (accounts >= 1_000_000) return 'Large';
  return 'Moderate';
}
export const SIZE_BAND_TEXT: Record<SizeBand, string> = {
  Massive: '100 million or more accounts', 'Very large': '10 to 100 million accounts', Large: '1 to 10 million accounts', Moderate: 'under 1 million accounts',
};

export interface CountryCount { iso: number; name: string; alpha2: string | null; count: number }

export function eventsByCountry(items: IncidentEvent[]): { rows: CountryCount[]; withCountry: number; total: number } {
  const m = new Map<number, CountryCount>();
  let withCountry = 0;
  for (const e of items) {
    let any = false;
    for (const c of e.countries) {
      if (c.iso == null) continue;
      any = true;
      const r = m.get(c.iso) ?? { iso: c.iso, name: c.name, alpha2: c.alpha2, count: 0 };
      r.count += 1;
      m.set(c.iso, r);
    }
    if (any) withCountry += 1;
  }
  return { rows: [...m.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)), withCountry, total: items.length };
}

export function breachesByCountry(items: Breach[]): { rows: CountryCount[]; withCountry: number; total: number } {
  const m = new Map<number, CountryCount>();
  let withCountry = 0;
  for (const b of items) {
    if (!b.country) continue;
    withCountry += 1;
    const r = m.get(b.country.iso) ?? { iso: b.country.iso, name: b.country.name, alpha2: b.country.alpha2, count: 0 };
    r.count += 1;
    m.set(b.country.iso, r);
  }
  return { rows: [...m.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)), withCountry, total: items.length };
}

export function countBy<T>(items: T[], key: (t: T) => string | null | undefined): { name: string; count: number }[] {
  const m = new Map<string, number>();
  for (const i of items) { const k = key(i); if (k) m.set(k, (m.get(k) ?? 0) + 1); }
  return [...m.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}
