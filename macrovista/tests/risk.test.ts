import { describe, expect, it } from 'vitest';
import { CATEGORY_ORDER, METRICS, allTables, assessCountry, computeMetric, exposurePercentile, makeCtx, metricById, peerTable, riskCsv, rollingSd, sampleSd, type RiskInput } from '../shared/risk';
import type { Point } from '../shared/types';

const years = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const pts = (a: number, vals: number[]): Point[] => vals.map((v, i) => [a + i, v]);
/** 120 filler countries that all report every series up to 2023, so the reference year is 2023 and percentiles have a population. */
function world(extra: Partial<RiskInput['series']> = {}): RiskInput {
  const countries = new Set<string>(); const series: RiskInput['series'] = { debt: {}, cab: {}, inflation: {}, growth: {}, imports: {}, tradebal: {}, fdi: {}, realrate: {}, extdebt: {} };
  for (let i = 1; i <= 120; i++) {
    const iso = 'C' + String(i).padStart(3, '0'); countries.add(iso);
    series.debt[iso] = pts(2010, years(2010, 2023).map(() => i));            // debt = i for every year
    series.cab[iso] = pts(2010, years(2010, 2023).map(() => -i / 10));
    series.inflation[iso] = pts(2004, years(2004, 2023).map(() => 2));
    series.growth[iso] = pts(2004, years(2004, 2023).map((y) => (y % 2 ? 1 : 3)));
    series.fdi[iso] = pts(2010, years(2010, 2023).map(() => 1));
    series.imports[iso] = pts(2010, years(2010, 2023).map(() => 30));
    series.tradebal[iso] = pts(2010, years(2010, 2023).map(() => 0));
  }
  for (const [k, v] of Object.entries(extra)) Object.assign(series[k], v);
  return { series, countries };
}

describe('statistics helpers', () => {
  it('sample standard deviation matches the hand calculation', () => {
    expect(sampleSd([2, 4, 4, 4, 5, 5, 7, 9])).toBeCloseTo(2.13809, 4);   // mean 5, sum of squares 32, 32/7
    expect(sampleSd([5])).toBeNull();
  });
  it('rolling standard deviation skips years without enough observations (no filling)', () => {
    const r = rollingSd(pts(2000, [1, 3, 1, 3, 1, 3, 1, 3, 1, 3]), 8, 8);
    expect(r.map((p) => p[0])).toEqual([2007, 2008, 2009]);
    expect(r[0][1]).toBeCloseTo(1.0690, 3);        // eight values alternating 1,3: mean 2, SS 8, 8/7
  });
});

describe('metric calculations', () => {
  it('computes growth volatility, contraction share, worst year and mean from a known series', () => {
    const inp = world({ growth: { AAA: pts(2004, [2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, -4, 2, 2]) } });
    inp.countries.add('AAA'); const ctx = makeCtx(inp);
    const v = (id: string) => { const r = computeMetric(metricById(id)!, 'AAA', ctx); if (!('ok' in r)) throw new Error('missing ' + id); return r.ok; };
    // 20 values: nineteen 2s and one -4. mean = (38-4)/20 = 1.7. SS = 19*(0.3^2)+(5.7^2) = 1.71+32.49 = 34.2. sd = sqrt(34.2/19)
    expect(v('growth.sd20').value).toBeCloseTo(Math.sqrt(34.2 / 19), 6);
    expect(v('growth.contr20').value).toBeCloseTo(5, 6);          // 1 of 20
    expect(v('growth.worst')).toMatchObject({ value: -4, year: 2021 });
    expect(v('growth.mean10').value).toBeCloseTo((2 * 9 - 4) / 10, 9);   // last ten years: nine 2s and one -4 = 1.4
  });
  it('debt change uses the observation about ten years earlier and reports both years', () => {
    const inp = world({ debt: { AAA: [[2012, 40], [2022, 50], [2023, 70]] } }); inp.countries.add('AAA');
    const r = computeMetric(metricById('debt.change')!, 'AAA', makeCtx(inp));
    expect(r).toEqual({ ok: { value: 30, year: 2023, basis: '2012 to 2023' } });   // 2013 absent, 2012 is within ±2 of 2013
  });
  it('flags stale data, missing data and too few observations separately', () => {
    const inp = world({ debt: { OLD: [[2012, 90], [2016, 95]] }, growth: { THIN: pts(2015, [1, 2, 3, 4, 5, 6, 7, 8, 9]) } }); inp.countries.add('OLD'); inp.countries.add('THIN'); inp.countries.add('NONE');
    const ctx = makeCtx(inp);
    expect(computeMetric(metricById('debt.level')!, 'OLD', ctx)).toEqual({ missing: 'stale' });           // 2016 < 2023 - 5
    expect(computeMetric(metricById('debt.level')!, 'NONE', ctx)).toEqual({ missing: 'no-data' });
    expect(computeMetric(metricById('growth.sd20')!, 'THIN', ctx)).toEqual({ missing: 'too-few-observations' });   // 9 < 15
  });
  it('detects stale data even when a series is thinly reported (fewer than 100 countries per year)', () => {
    const thin = world(); for (let i = 41; i <= 120; i++) delete thin.series.debt['C' + String(i).padStart(3, '0')];   // only 40 countries report debt
    thin.series.debt.OLD = [[2005, 30], [2012, 33]]; thin.countries.add('OLD');
    const ctx = makeCtx(thin);
    expect(ctx.ref.debt).toBe(2023);
    expect(computeMetric(metricById('debt.level')!, 'OLD', ctx)).toEqual({ missing: 'stale' });
  });
  it('financing gap needs FDI and current account in the same year', () => {
    const inp = world({ fdi: { AAA: [[2021, 2], [2022, 3]] }, cab: { AAA: [[2021, -6], [2023, -1]] } }); inp.countries.add('AAA');
    expect(computeMetric(metricById('fingap.level')!, 'AAA', makeCtx(inp))).toEqual({ ok: { value: -4, year: 2021, basis: '2021' } });
  });
  it('inflation measures: share of years above 10% and change in 5-year averages', () => {
    const v = [3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 12, 15, 12, 15, 20];   // 20 years 2004..2023
    const inp = world({ inflation: { AAA: pts(2004, v) } }); inp.countries.add('AAA'); const ctx = makeCtx(inp);
    expect((computeMetric(metricById('infl.high20')!, 'AAA', ctx) as any).ok.value).toBeCloseTo(25, 9);       // 5 of 20
    expect((computeMetric(metricById('infl.trend')!, 'AAA', ctx) as any).ok.value).toBeCloseTo((12 + 15 + 12 + 15 + 20) / 5 - 3, 9);   // last five average 14.8, previous five 3
  });
  it('fuel share and import concentration come from the trade snapshot', () => {
    const inp = { ...world(), summary: { AAA: { year: 2023, X: 10, M: 200, fuelX: 1, fuelM: 50 } }, conc: { AAA: { year: 2023, impHHI: 1234, expHHI: 900 } } };
    inp.countries.add('AAA'); const ctx = makeCtx(inp);
    expect(computeMetric(metricById('fuelimp.share')!, 'AAA', ctx)).toMatchObject({ ok: { value: 25, year: 2023 } });
    expect(computeMetric(metricById('imphhi.level')!, 'AAA', ctx)).toMatchObject({ ok: { value: 1234 } });
    expect(computeMetric(metricById('fuelimp.share')!, 'ZZZ', ctx)).toEqual({ missing: 'no-data' });
  });
});

describe('peer position and category summary', () => {
  it('percentile is the mid-rank among reporting countries and flips for "lower is more exposed" indicators', () => {
    const ctx = makeCtx(world());
    const debt = peerTable(metricById('debt.level')!, ctx);       // values 1..120
    expect(exposurePercentile(debt, 90)).toBeCloseTo(((89 + 0.5) / 120) * 100, 9);
    const cab = peerTable(metricById('cab.level')!, ctx);          // -12 .. -0.1 : most negative = most exposed
    expect(exposurePercentile(cab, -12)).toBeGreaterThan(99);
    expect(exposurePercentile(cab, -0.1)).toBeLessThan(1);
  });
  it('counts highest-quartile indicators but never produces a score or a label', () => {
    const inp = world({ debt: { AAA: pts(2010, years(2010, 2023).map(() => 200)) }, cab: { AAA: pts(2010, years(2010, 2023).map(() => -30)) } }); inp.countries.add('AAA');
    const ctx = makeCtx(inp); const risk = assessCountry('AAA', ctx, allTables(ctx));
    const ext = risk.categories.find((c) => c.category === 'external')!;
    expect(ext.results.find((r) => r.def.id === 'cab.level')!.highQuartile).toBe(true);
    expect(JSON.stringify(risk)).not.toMatch(/"score"|"rating"|unsafe|safe/);
    expect(risk.categories.map((c) => c.category)).toEqual(CATEGORY_ORDER);
  });
  it('refuses to summarise a category with fewer than three comparable indicators', () => {
    const inp = world(); inp.countries.add('AAA'); inp.series.debt.AAA = [[2023, 50], [2013, 40]].sort((a, b) => a[0] - b[0]) as Point[];
    const ctx = makeCtx(inp); const fiscal = assessCountry('AAA', ctx, allTables(ctx)).categories[0];
    expect(fiscal.comparable).toBe(2); expect(fiscal.sufficient).toBe(false); expect(fiscal.statement).toMatch(/Too few comparable/);
  });
  it('indicators with no direction are shown but never counted', () => {
    const ctx = makeCtx(world()); const risk = assessCountry('C001', ctx, allTables(ctx));
    for (const c of risk.categories) for (const r of c.results) if (r.def.direction === 'none') { expect(r.percentile).toBeNull(); expect(r.highQuartile).toBeNull(); }
  });
  it('every metric documents how it is calculated, why it matters and its caveat', () => {
    for (const m of METRICS) { expect(m.how.length).toBeGreaterThan(20); expect(m.why.length).toBeGreaterThan(10); expect(m.caveat.length).toBeGreaterThan(10); }
  });
});

describe('risk CSV', () => {
  it('has one row per country and indicator with provenance and missing reasons', () => {
    const ctx = makeCtx(world()); const t = allTables(ctx);
    const csv = riskCsv([{ country: 'A', risk: assessCountry('C001', ctx, t) }, { country: 'B', risk: assessCountry('C002', ctx, t) }]);
    const lines = csv.trim().split('\n');
    expect(lines[0]).toMatch(/^country,category,indicator,value/);
    expect(lines.length).toBe(1 + 2 * METRICS.length);
    expect(csv).toMatch(/World Bank WDI GC\.DOD\.TOTL\.GD\.ZS/);
    expect(csv).toMatch(/Not reported in the platform data/);         // external debt is absent in the synthetic world
  });
});
