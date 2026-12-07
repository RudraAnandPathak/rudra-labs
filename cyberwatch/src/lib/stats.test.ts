import { describe, expect, it } from 'vitest';
import { breachesByCountry, breachesByYear, countBy, sizeBand, topDataClasses } from './stats';
import type { Breach } from './types';

const b = (o: Partial<Breach>): Breach => ({ id: 'x', name: 'x', domain: null, breachDate: '2024-05-01', addedDate: null, accounts: 100, dataClasses: [], verified: true, retired: false, description: '', country: null, source: '', url: '', published: null, retrieved: '', verification: 'COMMUNITY', confidence: 'MEDIUM', ...o });

describe('stats', () => {
  it('groups breaches and accounts by year and ignores breaches with no date', () => {
    const r = breachesByYear([b({ breachDate: '2023-01-01', accounts: 5 }), b({ breachDate: '2023-06-01', accounts: 7 }), b({ breachDate: '2024-01-01', accounts: 1 }), b({ breachDate: null })]);
    expect(r).toEqual([{ year: '2023', breaches: 2, accounts: 12, verified: 2 }, { year: '2024', breaches: 1, accounts: 1, verified: 1 }]);
  });
  it('counts data classes', () => { expect(topDataClasses([b({ dataClasses: ['Emails', 'Passwords'] }), b({ dataClasses: ['Emails'] })], 5)[0]).toEqual({ name: 'Emails', count: 2 }); });
  it('bands by size', () => { expect(sizeBand(200_000_000)).toBe('Massive'); expect(sizeBand(500)).toBe('Moderate'); });
  it('only counts breaches with a country on the map, and reports coverage', () => {
    const r = breachesByCountry([b({ country: { alpha2: 'DE', name: 'Germany', iso: 276, basis: '.de' } }), b({ country: null })]);
    expect(r.rows).toHaveLength(1); expect(r.withCountry).toBe(1); expect(r.total).toBe(2);
  });
  it('countBy sorts by count then name', () => { expect(countBy(['b', 'a', 'a', 'c'], (s) => s).map((x) => x.name)).toEqual(['a', 'b', 'c']); });
});
