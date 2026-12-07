import { describe, it, expect } from 'vitest';
import { fitModel, backtest, metrics, intervalFrom, lastRun, forecastSeries, evaluatePool, quantile, ols, coverage, MODELS } from '../shared/forecast';
import type { Point } from '../shared/types';

const mk = (f: (i: number) => number, n = 40, start = 1980): Point[] => Array.from({ length: n }, (_, i) => [start + i, f(i)] as Point);
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - 0.5; };

describe('forecast engine', () => {
  it('ols recovers a known line', () => { const b = ols([[0], [1], [2], [3]], [1, 3, 5, 7])!; expect(b[0]).toBeCloseTo(1); expect(b[1]).toBeCloseTo(2); });
  it('naive repeats the last value; linear trend extends a straight line', () => {
    const y = Array.from({ length: 20 }, (_, i) => 10 + 2 * i);
    expect(fitModel('naive', y)!(3)).toBe(48); expect(fitModel('trend15', y)!(2)).toBeCloseTo(52, 6);
  });
  it('AR(1) reverts toward its mean', () => {
    const y = [1]; for (let i = 1; i < 60; i++) y.push(0.5 * y[i - 1] + 2 + rnd() * 0.1);
    const f = fitModel('ar1', y)!; expect(Math.abs(f(30) - 4)).toBeLessThan(0.3);
  });
  it('refuses short or non-finite input', () => { expect(fitModel('holt', [1, 2, 3])).toBeNull(); expect(fitModel('naive', [1, NaN, 3])).toBeNull(); });
  it('every model returns finite numbers on a noisy series', () => { const y = mk(() => 3 + rnd() * 4).map((p) => p[1]); for (const m of MODELS) { const f = fitModel(m.id, y); expect(f, m.id).not.toBeNull(); expect(Number.isFinite(f!(3))).toBe(true); } });
  it('lastRun stops at gaps and never bridges them', () => { const r = lastRun([[2000, 1], [2001, 2], [2003, 3], [2004, 4]])!; expect(r.years).toEqual([2003, 2004]); });
  it('backtest uses only data before the origin (no look-ahead)', () => {
    const run = { years: Array.from({ length: 30 }, (_, i) => 1990 + i), y: Array.from({ length: 30 }, (_, i) => (i === 29 ? 1000 : 1)) };
    const bt = backtest(run, 'naive', 1, 15); const last = bt.find((r) => r.origin === 2018)!; expect(last.forecast).toBe(1); expect(last.actual).toBe(1000);
    expect(bt.filter((r) => r.origin === 2018 && r.h === 1)[0].forecast).toBe(1);
  });
  it('metrics: MAE/RMSE/bias and MAPE undefined near zero', () => {
    const recs = [{ origin: 1, h: 1, forecast: 0, actual: 0.01, error: 0.01 }, { origin: 2, h: 1, forecast: 1, actual: 3, error: 2 }];
    const m = metrics(recs, [1, 2, 3, 4])!; expect(m.mae).toBeCloseTo(1.005); expect(m.mape).toBeNull(); expect(m.mapeNote).toMatch(/Undefined/); expect(m.mase).toBeCloseTo(1.005);
    const ok = metrics([{ origin: 1, h: 1, forecast: 9, actual: 10, error: 1 }, { origin: 2, h: 1, forecast: 11, actual: 10, error: -1 }], [1, 2])!; expect(ok.mape).toBeCloseTo(10);
  });
  it('intervals need enough errors; quantile works', () => { expect(intervalFrom(1, [1, 2, 3])).toBeNull(); const e = Array.from({ length: 100 }, (_, i) => i - 50); const iv = intervalFrom(0, e)!; expect(iv.lower).toBeLessThan(iv.upper); expect(quantile([1, 2, 3, 4, 5], 0.5)).toBe(3); });
  it('coverage on well-behaved noise is near nominal', () => {
    const run = { years: Array.from({ length: 400 }, (_, i) => i), y: Array.from({ length: 400 }, () => rnd() * 4) };
    const bt = backtest(run, 'mean10', 1, 15); const c = coverage(bt, 1)!; expect(c.coverage).toBeGreaterThan(0.7); expect(c.coverage).toBeLessThan(0.92);
  });
  it('forecastSeries refuses short, stale and empty series with a reason', () => {
    expect((forecastSeries(undefined, 'growth', 2024) as any).refused).toBe(true);
    expect((forecastSeries(mk(() => 1, 10, 2010), 'growth', 2024) as any).reason).toMatch(/at least 25/);
    expect((forecastSeries(mk((i) => i, 30, 1980), 'growth', 2024) as any).reason).toMatch(/more than 2 years/);
  });
  it('forecastSeries on a trending series selects a model, labels uncertainty and warns', () => {
    const f = forecastSeries(mk((i) => 100 + 3 * i + rnd(), 40, 1985), 'trade', 2024) as any; expect(f.refused).toBeUndefined();
    expect(f.years).toEqual([2025, 2026, 2027]); expect(f.models.length).toBeGreaterThan(5); expect(f.warnings.join(' ')).toMatch(/not predictions/);
    const sel = f.models.find((m: any) => m.id === f.selected); expect(sel.path[0]).toBeGreaterThan(200);
    expect(['trend15', 'holt', 'ari1', 'combo', 'naive']).toContain(f.selected);
  });
  it('pooled evaluation ranks models and returns errors for intervals', () => {
    const list = Array.from({ length: 4 }, (_, k) => ({ id: 'C' + k, pts: mk(() => 2 + rnd() * 3, 35, 1990) }));
    const p = evaluatePool(list, 'growth', 2024); expect(p.n).toBe(4); expect(Object.keys(p.models)).toContain('naive'); expect(p.errors['1'].naive!.length).toBeGreaterThan(20);
  });
});

import { buildPanel, evaluate, fitLogit, predict, auc, countryProbability } from '../shared/recession';
describe('contraction-risk model', () => {
  it('auc: perfect, random and tied cases', () => { expect(auc([0.1, 0.2, 0.8, 0.9], [0, 0, 1, 1])).toBe(1); expect(auc([0.5, 0.5], [0, 1])).toBe(0.5); expect(auc([0.1], [1])).toBeNull(); });
  it('logit learns a separable signal and stays within 0..1', () => {
    seed = 11; const rows = Array.from({ length: 600 }, (_, i) => { const x = rnd() * 10; return { iso: 'X', year: 1990 + (i % 30), x: [x, 0, 0, 0], y: (x + rnd() * 2 < 0 ? 1 : 0) as 0 | 1 }; });
    const m = fitLogit(rows); expect(predict(m, [-4, 0, 0, 0])).toBeGreaterThan(0.7); expect(predict(m, [4, 0, 0, 0])).toBeLessThan(0.3);
  });
  it('buildPanel labels next-year contraction and drops rows with missing inputs', () => {
    const g: any = { AAA: [[2000, 3], [2001, 2], [2002, -1], [2003, 1]] }, i: any = { AAA: [[2001, 5], [2002, 5], [2003, 5]] }, c: any = { AAA: [[2001, 1], [2002, 1], [2003, 1]] };
    const rows = buildPanel(['AAA'], g, i, c); expect(rows.map((r) => [r.year, r.y])).toEqual([[2001, 1], [2002, 0]]);
  });
  it('refuses to evaluate on too little data and returns null probability when an input is missing', () => {
    expect(evaluate([], 2005)).toBeNull(); expect(countryProbability({ mu: [0, 0, 0, 0], sd: [1, 1, 1, 1], w: [0, 0, 0, 0], b: 0 }, [[2023, 1], [2022, 1]], [], [], 2024)).toBeNull();
  });
  it('real-data evaluation is honest: reports FNR and compares to the base rate', async () => {
    const { fsSource } = await import('./fs-source'); const cs = await fsSource.countries(); const L = async (id: string) => (await fsSource.series(id)) as any;
    const rows = buildPanel(cs.map((c: any) => c.iso3), await L('growth'), await L('inflation'), await L('cab')); const r = evaluate(rows, 2005)!;
    expect(r.ev.nTest).toBeGreaterThan(1000); expect(r.ev.auc!).toBeGreaterThan(0.55); expect(r.ev.fnr!).toBeGreaterThan(0); expect(r.ev.brierBase).toBeGreaterThan(0);
  });
});
