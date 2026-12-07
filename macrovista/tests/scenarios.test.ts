import { describe, expect, it } from 'vitest';
import { currencyDepreciation, globalRecession, interestRates, obsAtOrBefore, oilShock, olsBeta, regionExposure, tradeDisruption, type Baseline, type Obs } from '../shared/scenarios';
import type { TradeFile } from '../shared/trade';

// Test fixtures: round invented numbers chosen so the expected results can be checked by hand. Not real data.
const o = (v: number | null): Obs => ({ value: v, year: v === null ? null : 2022 });
const base = (over: Partial<Baseline> = {}): Baseline => ({
  iso3: 'TST', name: 'Testland', year: 2022, gdpUsd: o(1e12), importsPctGdp: o(30), exportsPctGdp: o(25), growth: o(3), inflation: o(4), debtPctGdp: o(60),
  extDebtPctGni: o(40), gcfPct: o(25), consPct: o(60), realRate: o(1.5), unemployment: o(5), currentAccountPctGdp: o(-1),
  exportsUsd: 200e9, importsUsd: 250e9, fuelExportsUsd: 10e9, fuelImportsUsd: 50e9, ...over,
});
const trade: TradeFile = {
  iso3: 'TST', unit: 'US$ thousand', firstYear: 2000, latestYear: 2022,
  totals: { X: [[2022, 100]], M: [[2022, 100]] }, products: { X: { '27-27_Fuels': [[2022, 40]], '72-83_Metals': [[2022, 10]] }, M: {} },
  partners: { '2022': { X: { BBB: 20, EEE: 80 }, M: { BBB: 40, CCC: 30, DDD: 30 } } },
};
const nm = (i: string) => i;
const row = (r: ReturnType<typeof oilShock>, k: string) => r.rows.find((x) => x.key === k)!;

describe('oil price shock', () => {
  const r = oilShock(base(), { priceChangePct: 30, passThrough: 0.5, importDemandElasticity: 0 });
  it('scales fuel imports and exports by the price change', () => { expect(row(r, 'fuelM').after).toBeCloseTo(65e9); expect(row(r, 'fuelX').after).toBeCloseTo(13e9); });
  it('net fuel trade and balance move by the right amount for a net importer', () => { expect(row(r, 'net').after! - row(r, 'net').before!).toBeCloseTo(-12e9); expect(row(r, 'bal').after).toBeCloseTo(-50e9 - 12e9); });
  it('import bill and price pressure', () => { expect(row(r, 'bill').before).toBeCloseTo(5); expect(row(r, 'bill').after).toBeCloseTo(6.5); expect(row(r, 'cpi').after).toBeCloseTo(0.75); });
  it('a net exporter gains', () => { const e = oilShock(base({ fuelExportsUsd: 80e9, fuelImportsUsd: 5e9 }), { priceChangePct: 50, passThrough: 0.5, importDemandElasticity: 0 }); expect(row(e, 'net').after! - row(e, 'net').before!).toBeGreaterThan(0); });
  it('a price fall reverses the sign', () => { const f = oilShock(base(), { priceChangePct: -20, passThrough: 0.5, importDemandElasticity: 0 }); expect(row(f, 'cpi').after!).toBeLessThan(0); });
  it('demand elasticity lowers the import bill rise', () => { const e = oilShock(base(), { priceChangePct: 30, passThrough: 0.5, importDemandElasticity: 0.5 }); expect(row(e, 'fuelM').after!).toBeLessThan(65e9); });
  it('missing fuel data gives nulls and a warning, never a made-up number', () => { const m = oilShock(base({ fuelImportsUsd: null }), { priceChangePct: 30, passThrough: 0.5, importDemandElasticity: 0 }); expect(row(m, 'net').after).toBeNull(); expect(m.warnings.length).toBeGreaterThan(0); });
  it('missing GDP leaves share-of-GDP rows null', () => { const m = oilShock(base({ gdpUsd: o(null) }), { priceChangePct: 30, passThrough: 0.5, importDemandElasticity: 0 }); expect(row(m, 'bill').after).toBeNull(); expect(row(m, 'cpi').after).toBeNull(); });
});

describe('currency depreciation', () => {
  const r = currencyDepreciation(base(), { depreciationPct: 20, passThrough: 0.3, exportElasticity: 0.5, importElasticity: 0.5, fxDebtShare: 1 });
  it('local price of a dollar rises 1/(1-d)-1', () => expect(row(r, 'localPrice').after).toBeCloseTo(25));
  it('price pressure and real depreciation', () => { expect(row(r, 'cpi').after).toBeCloseTo(2.25); expect(row(r, 'real').after).toBeCloseTo(17.75); });
  it('trade volumes respond to real depreciation', () => { expect(row(r, 'X').after).toBeCloseTo(200e9 * 1.08875); expect(row(r, 'M').after).toBeCloseTo(250e9 * (1 - 0.08875)); });
  it('external debt revalues by (1 + s f)', () => expect(row(r, 'ext').after).toBeCloseTo(50));
  it('no external debt figure → not calculated, with a warning', () => { const m = currencyDepreciation(base({ extDebtPctGni: o(null) }), { depreciationPct: 20, passThrough: 0.3, exportElasticity: 0.5, importElasticity: 0.5, fxDebtShare: 1 }); expect(row(m, 'ext').after).toBeNull(); expect(m.warnings.join(' ')).toMatch(/external-debt/); });
  it('zero depreciation changes nothing', () => { const z = currencyDepreciation(base(), { depreciationPct: 0, passThrough: 0.3, exportElasticity: 0.5, importElasticity: 0.5, fxDebtShare: 1 }); expect(row(z, 'X').after).toBeCloseTo(200e9); expect(row(z, 'ext').after).toBeCloseTo(40); });
  it('limits absurd inputs', () => { const m = currencyDepreciation(base(), { depreciationPct: 200, passThrough: 0.3, exportElasticity: 0.5, importElasticity: 0.5, fxDebtShare: 1 }); expect(m.warnings.join(' ')).toMatch(/limited/); expect(Number.isFinite(row(m, 'localPrice').after!)).toBe(true); });
});

describe('interest rates', () => {
  const r = interestRates(base(), { changePp: 2, repricingShare: 0.3, growthSensitivity: 0.3, years: 2 });
  it('government interest cost', () => { expect(row(r, 'extra').after).toBeCloseTo(0.36); expect(row(r, 'cumInt').after).toBeCloseTo(0.72); });
  it('growth effect and level gap', () => { expect(row(r, 'growth').after).toBeCloseTo(2.4); expect(row(r, 'level').after).toBeCloseTo(-1.2); });
  it('real rate and UIP identity', () => { expect(row(r, 'rr').after).toBeCloseTo(3.5); expect(row(r, 'uip').after).toBe(2); });
  it('rate cut reverses the signs', () => { const c = interestRates(base(), { changePp: -1, repricingShare: 0.3, growthSensitivity: 0.3, years: 1 }); expect(row(c, 'extra').after!).toBeLessThan(0); expect(row(c, 'growth').after!).toBeGreaterThan(3); });
  it('missing debt → no public-finance number', () => { const m = interestRates(base({ debtPctGdp: o(null) }), { changePp: 2, repricingShare: 0.3, growthSensitivity: 0.3, years: 2 }); expect(row(m, 'extra').after).toBeNull(); });
});

describe('global recession', () => {
  const region = (i: string) => (i === 'BBB' ? 'North' : 'South');
  it('OLS recovers an exact line', () => {
    const x = Array.from({ length: 20 }, (_, i) => [1990 + i, i % 7] as [number, number]); const y = x.map(([yr, v]) => [yr, 2 * v + 1] as [number, number]);
    const b = olsBeta(y, x)!; expect(b.beta).toBeCloseTo(2); expect(b.r2).toBeCloseTo(1); expect(b.n).toBe(20);
  });
  it('OLS refuses short or degenerate samples', () => { expect(olsBeta([[2000, 1]], [[2000, 1]])).toBeNull(); expect(olsBeta(Array.from({ length: 20 }, (_, i) => [1990 + i, 1] as [number, number]), Array.from({ length: 20 }, (_, i) => [1990 + i, 2] as [number, number]))).toBeNull(); });
  it('uniform shock', () => {
    const r = globalRecession(base(), trade, region, { worldGrowthShockPp: -3, beta: 1.5, tradeElasticity: 1.5, commodityElasticity: 2, okun: 0.3 });
    expect(row(r, 'growth').after).toBeCloseTo(-1.5); expect(row(r, 'X').after).toBeCloseTo(200e9 * 0.955); expect(row(r, 'M').after).toBeCloseTo(250e9 * (1 - 0.0675)); expect(row(r, 'u').after).toBeCloseTo(6.35);
    expect(row(r, 'comm').before).toBeCloseTo(50e3); expect(row(r, 'comm').after).toBeCloseTo(50e3 * 0.94);
  });
  it('regional shocks weight export destinations by their share', () => {
    const r = globalRecession(base(), trade, region, { worldGrowthShockPp: -3, beta: 1, tradeElasticity: 1, commodityElasticity: 1, okun: 0.3, regionShocks: { North: -10, South: 0 } });
    expect(row(r, 'X').after).toBeCloseTo(200e9 * (1 - 0.01 * 10 * 0.2));   // North is 20 of 100 attributed exports
  });
  it('unemployment never goes below zero', () => { const r = globalRecession(base({ unemployment: o(0.5) }), trade, region, { worldGrowthShockPp: 5, beta: 2, tradeElasticity: 1, commodityElasticity: 1, okun: 0.5 }); expect(row(r, 'u').after).toBe(0); });
  it('regionExposure sums to the attributed share', () => { const e = regionExposure(trade, region); expect(e.reduce((s, x) => s + x.share, 0)).toBeCloseTo(1); });
  it('warns when history is weak or absent', () => {
    expect(globalRecession(base(), trade, region, { worldGrowthShockPp: -3, beta: 1, tradeElasticity: 1, commodityElasticity: 1, okun: 0.3 }, null).warnings.join(' ')).toMatch(/historical sensitivity/);
    expect(globalRecession(base(), trade, region, { worldGrowthShockPp: -3, beta: 1, tradeElasticity: 1, commodityElasticity: 1, okun: 0.3 }, { beta: 0.1, r2: 0.05, n: 30, from: 1990, to: 2022 }).warnings.join(' ')).toMatch(/weak/);
  });
});

describe('trade disruption', () => {
  const p = { partner: 'BBB', lossPct: 50, flows: 'both' as const, substitutionShare: 0.6, pricePremiumPct: 10, redirectShare: 0.3 };
  const r = tradeDisruption(base(), trade, p, nm);
  it('dependency shares come from reported partner data', () => { expect(row(r, 'depM').before).toBeCloseTo(40); expect(row(r, 'depX').before).toBeCloseTo(20); });
  it('imports and exports after the disruption', () => { expect(row(r, 'M').after).toBeCloseTo(93.2e3); expect(row(r, 'X').after).toBeCloseTo(93e3); });
  it('supplier concentration before and after', () => { expect(row(r, 'hhi').before).toBeCloseTo(3400); expect(row(r, 'hhi').after).toBeCloseTo(3535, 0); });
  it('unreplaced imports as share of GDP', () => expect(row(r, 'unrep').after).toBeCloseTo(((20 - 12) * 1000 / 1e12) * 100));
  it('only affects the selected flows', () => { const m = tradeDisruption(base(), trade, { ...p, flows: 'imports' }, nm); expect(row(m, 'X').after).toBeCloseTo(100e3); });
  it('a partner with no recorded trade gives a warning and no change', () => { const m = tradeDisruption(base(), trade, { ...p, partner: 'ZZZ' }, nm); expect(m.warnings.join(' ')).toMatch(/not among/); expect(row(m, 'M').after).toBeCloseTo(100e3); });
  it('100% loss with no substitution removes the whole flow', () => { const m = tradeDisruption(base(), trade, { ...p, lossPct: 100, substitutionShare: 0, flows: 'imports' }, nm); expect(row(m, 'M').after).toBeCloseTo(60e3); });
});

describe('obsAtOrBefore', () => {
  it('uses the nearest earlier year and reports which year', () => { expect(obsAtOrBefore([[2019, 5], [2020, 6]], 2022)).toEqual({ value: 6, year: 2020 }); });
  it('does not reach back further than the allowed lag', () => { expect(obsAtOrBefore([[2010, 5]], 2022)).toEqual({ value: null, year: null }); });
});
