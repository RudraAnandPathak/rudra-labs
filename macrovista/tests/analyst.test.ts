import { describe, expect, it } from 'vitest';
import { extractNumbers, scenarioContext, unsupportedNumbers } from '../shared/analyst-context';
import { oilShock, type Baseline, type Obs } from '../shared/scenarios';

const o = (v: number | null): Obs => ({ value: v, year: 2022 });
const b: Baseline = { iso3: 'TST', name: 'Testland', year: 2022, gdpUsd: o(1e12), importsPctGdp: o(30), exportsPctGdp: o(25), growth: o(3), inflation: o(4), debtPctGdp: o(60), extDebtPctGni: o(40), gcfPct: o(25), consPct: o(60), realRate: o(1.5), unemployment: o(5), currentAccountPctGdp: o(-1), exportsUsd: 200e9, importsUsd: 250e9, fuelExportsUsd: 10e9, fuelImportsUsd: 50e9 };
const ctx = scenarioContext(oilShock(b, { priceChangePct: 30, passThrough: 0.5, importDemandElasticity: 0 }), 'Testland');

describe('analyst context', () => {
  it('carries the facts, formulas, warnings and the rules for a future model', () => {
    expect(ctx.facts.length).toBeGreaterThan(10); expect(ctx.formulas.length).toBeGreaterThan(0); expect(ctx.rules.join(' ')).toMatch(/Do not add statistics/); expect(ctx.facts.some((f) => f.origin === 'assumption')).toBe(true);
  });
  it('extracts numbers across formats', () => { expect(extractNumbers('rose by 12.5% to $1,200 billion, −3 pp in 2022')).toEqual([12.5, 1200, -3, 2022]); });
  it('accepts numbers that come from the context, including rounded and scaled forms', () => {
    expect(unsupportedNumbers('Fuel imports rise from $50 billion to $65 billion, a $15 billion increase; the import bill goes from 5% to 6.5% of GDP.', ctx)).toEqual([]);
  });
  it('flags an invented number', () => {
    expect(unsupportedNumbers('Fuel imports rise to $65 billion and unemployment will reach 11.3%.', ctx)).toEqual([11.3]);
  });
  it('flags an invented statistic even when it sounds reasonable', () => { expect(unsupportedNumbers('Oil prices rose 82% in 2008.', ctx)).toEqual([82]); });
});
