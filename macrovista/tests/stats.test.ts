import { describe, expect, it } from 'vitest';
import { annualisedPct, fmtNumber, latest, purchasingPower, rankAt, referenceYear, toCsv, valueAt } from '../shared/stats';
import type { Point, SeriesMap } from '../shared/types';

const cpi: Point[] = [[2000, 50], [2001, 55], [2002, 60], [2010, 100]];

describe('purchasingPower', () => {
  it('computes cost and remaining value from the CPI ratio', () => {
    const r = purchasingPower(cpi, 2000, 2010, 1000)!;
    expect(r.equivalentCost).toBeCloseTo(2000, 6);
    expect(r.remainingValue).toBeCloseTo(500, 6);
    expect(r.cumulativePricePct).toBeCloseTo(100, 6);
    expect(r.annualisedPct).toBeCloseTo((Math.pow(2, 1 / 10) - 1) * 100, 6);
  });
  it('returns null (no interpolation) when a year is missing', () => {
    expect(purchasingPower(cpi, 2003, 2010, 100)).toBeNull();
    expect(purchasingPower(cpi, 2000, 2005, 100)).toBeNull();
    expect(purchasingPower(undefined, 2000, 2010, 100)).toBeNull();
  });
});
describe('series helpers', () => {
  const s: Point[] = [[1999, 1], [2000, 2], [2001, 3]];
  it('latest and valueAt', () => { expect(latest(s)).toEqual({ year: 2001, value: 3 }); expect(latest([])).toBeNull(); expect(valueAt(s, 2000)).toBe(2); expect(valueAt(s, 1990)).toBeNull(); });
  it('annualised rate', () => { expect(annualisedPct(100, 121, 2)).toBeCloseTo(10, 6); });
  const m: SeriesMap = { AAA: [[2020, 5]], BBB: [[2020, 9]], CCC: [[2020, 1]], DDD: [[2019, 7]], WLD: [[2020, 3]] };
  it('rankAt ranks one year only and honours exclusions', () => {
    const r = rankAt(m, 2020, { exclude: new Set(['WLD']), dir: 'desc', n: 5 });
    expect(r.map((x) => x.iso3)).toEqual(['BBB', 'AAA', 'CCC']);
    expect(rankAt(m, 2020, { only: new Set(['AAA', 'CCC']), dir: 'asc', n: 1 })[0].iso3).toBe('CCC');
  });
  it('referenceYear needs enough reporters', () => {
    expect(referenceYear(m, new Set(['WLD']), 3)).toBe(2020);
    expect(referenceYear(m, new Set(['WLD']), 10)).toBeNull();
  });
  it('formats and exports csv', () => {
    expect(toCsv([['a', 'b,c'], [1, null]])).toBe('a,"b,c"\n1,\n');
    expect(typeof fmtNumber(1234567890, 'usd', 1)).toBe('string');
  });
});
