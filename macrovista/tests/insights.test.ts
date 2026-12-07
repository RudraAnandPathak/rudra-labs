import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CAVEAT, insightsFor, scanInflation } from '../shared/insights';
import type { Point } from '../shared/types';
import type { TradeFile } from '../shared/trade';

const pts = (a: number, v: number[]): Point[] => v.map((x, i) => [a + i, x]);
const kinds = (i: ReturnType<typeof insightsFor>) => i.map((x) => x.kind);

describe('insights: rules fire on hand-computed cases and stay quiet otherwise', () => {
  it('inflation level: 10 years at 2% then 9% is flagged with a +7 point difference; 3% is not', () => {
    const base = Array(10).fill(2);
    const [i] = insightsFor('TST', 'Testland', { series: { inflation: { TST: pts(2010, [...base, 9]) } } });
    expect(i.kind).toBe('inflation-level'); expect(i.magnitude.value).toBeCloseTo(7, 9); expect(i.observations.map((o) => o.year)).toEqual([2020, 2019]);
    expect(i.comparisonPeriod).toBe('2010–2019 compared with 2020'); expect(i.source).toBe('World Bank WDI FP.CPI.TOTL.ZG');
    expect(insightsFor('TST', 'Testland', { series: { inflation: { TST: pts(2010, [...base, 3]) } } })).toEqual([]);
  });
  it('inflation level needs at least 8 earlier observations', () => {
    expect(insightsFor('TST', 'T', { series: { inflation: { TST: pts(2016, [2, 2, 2, 2, 2, 2, 20]) } } })).toEqual([]);
  });
  it('growth change versus the previous five-year mean', () => {
    const r = insightsFor('TST', 'Testland', { series: { growth: { TST: pts(2015, [5, 5, 5, 5, 5, 2]) } } });
    expect(kinds(r)).toEqual(['growth-change']); expect(r[0].magnitude.value).toBeCloseTo(-3, 9);
    expect(insightsFor('TST', 'T', { series: { growth: { TST: pts(2015, [5, 5, 5, 5, 5, 4]) } } })).toEqual([]);
  });
  it('growth volatility: standard deviation 3.16 vs 1.05 is flagged with the ratio', () => {
    const calm = Array.from({ length: 10 }, (_, i) => (i % 2 ? 4 : 2)), wild = Array.from({ length: 10 }, (_, i) => (i % 2 ? 6 : 0));
    const r = insightsFor('TST', 'Testland', { series: { growth: { TST: pts(2000, [...calm, ...wild]) } } }).find((x) => x.kind === 'growth-volatility')!;
    expect(r.observations[0].value).toBeCloseTo(Math.sqrt(90 / 9), 9); expect(r.observations[1].value).toBeCloseTo(Math.sqrt(10 / 9), 9);
    expect(r.magnitude.text).toMatch(/more variable.*ratio 3\.00/);
  });
  it('debt and current account changes use the observation about five years earlier', () => {
    const r = insightsFor('TST', 'Testland', { series: { debt: { TST: [[2018, 40], [2023, 52]] }, cab: { TST: [[2018, -1], [2023, -2]] } } });
    expect(kinds(r)).toEqual(['debt-change']); expect(r[0].magnitude.value).toBeCloseTo(12, 9);   // cab moved only 1 point
  });
  it('import concentration and trade balance from a trade file', () => {
    const t: TradeFile = {
      iso3: 'TST', unit: 'x', firstYear: 2005, latestYear: 2020,
      totals: { X: pts(2005, Array(16).fill(100)).map(([y]) => [y, y >= 2020 ? 150 : 100] as Point), M: pts(2005, Array(16).fill(100)) },
      products: { X: {}, M: {} },
      partners: { '2010': { X: {}, M: { AAA: 50, BBB: 50 } }, '2020': { X: {}, M: { AAA: 90, BBB: 10 } } },
    } as unknown as TradeFile;
    const r = insightsFor('TST', 'Testland', { series: {}, trade: t });
    const c = r.find((x) => x.kind === 'import-concentration')!; expect(c.observations.map((o) => Math.round(o.value))).toEqual([8200, 5000]); expect(c.magnitude.value).toBeCloseTo(3200, 6);
    const b = r.find((x) => x.kind === 'trade-balance')!; expect(b.observations[0].value).toBeCloseTo((50 / 250) * 100, 9); expect(b.observations[1].value).toBe(0);
  });
  it('every insight carries indicator, observations, period, magnitude, source, explanation and the no-causation caveat', () => {
    const r = insightsFor('TST', 'Testland', { series: { inflation: { TST: pts(2010, [...Array(10).fill(2), 9]) }, growth: { TST: pts(2015, [5, 5, 5, 5, 5, 2]) } } });
    for (const i of r) { for (const f of [i.indicator, i.comparisonPeriod, i.magnitude.text, i.source, i.explanation]) expect(f.length).toBeGreaterThan(5); expect(i.observations.length).toBeGreaterThanOrEqual(2); expect(i.caveat).toBe(CAVEAT); expect(i.explanation).not.toMatch(/\b(because|caused|due to|as a result)\b/i); }
  });
  it('missing data yields no insight, not an error', () => { expect(insightsFor('TST', 'T', { series: {} })).toEqual([]); });
  it('insights are ranked by strength', () => {
    const r = insightsFor('TST', 'T', { series: { inflation: { TST: pts(2010, [...Array(10).fill(2), 20]) }, growth: { TST: pts(2015, [5, 5, 5, 5, 5, 2]) } } });
    expect(r[0].strength).toBeGreaterThanOrEqual(r[1].strength);
  });
});

describe('inflation scan on the real snapshot', () => {
  it('returns at most n countries, strongest first, each with a stated source and observation years', () => {
    const series = JSON.parse(readFileSync('public/data/series/inflation.json', 'utf8'));
    const countries = JSON.parse(readFileSync('public/data/countries.json', 'utf8')).countries.filter((c: any) => !c.aggregate);
    const out = scanInflation(series, Object.fromEntries(countries.map((c: any) => [c.iso3, c.name])), 5);
    expect(out.length).toBeGreaterThan(0); expect(out.length).toBeLessThanOrEqual(5);
    for (let i = 1; i < out.length; i++) expect(out[i - 1].strength).toBeGreaterThanOrEqual(out[i].strength);
    for (const i of out) { const s = series[i.iso3] as Point[]; expect(s.at(-1)![0]).toBe(i.observations[0].year); expect(s.at(-1)![1]).toBe(i.observations[0].value); }
  });
});
