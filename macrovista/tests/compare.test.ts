// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildComparison, commonRealBase, realGdpIndex } from '../shared/compare';
import { scanGrowth, scanInflation } from '../shared/insights';
import { totalAt } from '../shared/trade';

const rd = (f: string) => JSON.parse(readFileSync(`public/data/${f}`, 'utf8'));
const ids = ['gdp', 'gdppc', 'growth', 'inflation', 'unemployment', 'pop'];
const S = Object.fromEntries(ids.map((i) => [i, rd(`series/${i}.json`)]));
const aggregates = new Set<string>(rd('countries.json').countries.filter((c: any) => c.aggregate).map((c: any) => c.iso3));
const isos = ['IND', 'DEU', 'BRA'];
const T = Object.fromEntries(isos.map((i) => [i, rd(`trade/${i}.json`)]));
const rows = buildComparison({ isos, series: S, trade: T, aggregates });
const row = (id: string) => rows.find((r) => r.id === id)!;
const last = (id: string, iso: string) => { const p = S[id][iso]; return p[p.length - 1]; };

describe('comparison rows', () => {
  it('every row states a value basis, and nominal, real, per-person and percent rows are kept apart', () => {
    for (const r of rows) expect(r.basis.length).toBeGreaterThan(5);
    expect(row('gdp').basis).toMatch(/Nominal/); expect(row('growth').basis).toMatch(/Real/); expect(row('gdppc').basis).toMatch(/per person/); expect(row('xgdp').basis).toMatch(/Percent of GDP/); expect(row('xpc').basis).toMatch(/goods only, per person/);
  });
  it('cells equal the published latest values with their years', () => {
    const g = last('growth', 'DEU'); expect(row('growth').cells.DEU).toMatchObject({ value: g[1], year: g[0] }); expect(row('growth').cells.DEU.text).toContain(`(${g[0]})`);
  });
  it('ranks within the selection run from highest to lowest value; ties share a rank', () => {
    const r = row('gdppc'); const order = [...isos].sort((a, b) => last('gdppc', b)[1] - last('gdppc', a)[1]); expect(r.rankInSelection[order[0]]).toBe(1); expect(r.rankInSelection[order[2]]).toBe(3);
  });
  it('per-person and relative-to-GDP trade values are recomputed from the trade file, population and GDP', () => {
    const f = T.IND; const y = f.latestYear; const x = (totalAt(f, 'X', y) as number) * 1000; const pop = S.pop.IND.find((p: number[]) => p[0] === y)?.[1] ?? S.pop.IND.find((p: number[]) => p[0] === y - 1)[1]; const gdp = S.gdp.IND.find((p: number[]) => p[0] === y)?.[1] ?? S.gdp.IND.find((p: number[]) => p[0] === y - 1)[1];
    expect(row('xpc').cells.IND.value).toBeCloseTo(x / pop, 6); expect(row('xgdp').cells.IND.value).toBeCloseTo((x / gdp) * 100, 6);
  });
  it('missing inputs give an empty cell with a reason, never a guess', () => {
    const r = buildComparison({ isos: ['IND', 'SRB'], series: S, trade: { IND: T.IND, SRB: null }, aggregates }).find((x) => x.id === 'x')!;
    expect(r.cells.SRB).toMatchObject({ value: null, text: 'not reported' }); expect(r.cells.SRB.why).toMatch(/no WITS/); expect(r.rankInSelection.SRB).toBeUndefined();
  });
  it('world position is a 0–100 mid-rank share for single indicators and null for derived ones', () => {
    const p = row('gdppc').worldPosition; expect(p.DEU!).toBeGreaterThan(p.IND!); for (const v of Object.values(p)) expect(v!).toBeGreaterThanOrEqual(0); expect(row('xgdp').worldPosition.IND).toBeNull();
  });
});

describe('real GDP index', () => {
  it('chains published real growth rates from 100 and stops at a gap', () => {
    const r = realGdpIndex([[2000, 5], [2001, 10], [2002, -10], [2004, 3]], 2000); expect(r.map((p) => p[0])).toEqual([2000, 2001, 2002]); expect(r.map((p) => p[1])).toEqual([100, expect.closeTo(110, 9), expect.closeTo(99, 9)]);
    expect(realGdpIndex([[2000, 5]], 2010)).toEqual([]);
  });
  it('finds a common base year across countries, or null when a country has no usable chain', () => {
    const b = commonRealBase(S.growth, isos, 10); expect(b).not.toBeNull(); for (const i of isos) expect(realGdpIndex(S.growth[i], b!).length).toBeGreaterThan(10);
    expect(commonRealBase({ A: [[2000, 1]], B: undefined }, ['A', 'B'])).toBeNull();
  });
});

describe('dashboard scans', () => {
  const names = Object.fromEntries(rd('countries.json').countries.filter((c: any) => !c.aggregate).map((c: any) => [c.iso3, c.name]));
  it('growth scan returns ranked rule-based insights with a caveat, a period and a source', () => {
    const r = scanGrowth(S.growth, names, 5); expect(r.length).toBeGreaterThan(0); expect(r.length).toBeLessThanOrEqual(5);
    for (const i of r) { expect(i.kind).toBe('growth-change'); expect(i.caveat).toMatch(/does not explain why/); expect(i.comparisonPeriod).toMatch(/\d{4}/); expect(i.source).toMatch(/World Bank/); }
    expect(r.map((x) => x.strength)).toEqual([...r.map((x) => x.strength)].sort((a, b) => b - a));
  });
  it('inflation scan is limited to inflation-level insights', () => { for (const i of scanInflation(S.inflation, names, 5)) expect(i.kind).toBe('inflation-level'); });
});
