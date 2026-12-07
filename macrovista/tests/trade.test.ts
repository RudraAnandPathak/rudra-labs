import { describe, expect, it } from 'vitest';
import { balanceAt, bilateralWith, egoNetwork, formatUsdThousand, hhi, partnerBreakdown, partnerYears, productBreakdown, topShare, totalAt, tradeGrowthPct, type TradeFile } from '../shared/trade';
import { layoutEgo } from '../src/lib/layout';

// Fixtures: small invented files with round numbers so every expectation can be checked by hand.
const A: TradeFile = {
  iso3: 'AAA', unit: 'US$ thousand', firstYear: 2010, latestYear: 2020,
  totals: { X: [[2010, 100], [2020, 200]], M: [[2010, 120], [2020, 150]] },
  products: { X: { '27-27_Fuels': [[2020, 50]], '84-85_MachElec': [[2020, 100]] }, M: { '84-85_MachElec': [[2020, 30]] } },
  partners: {
    '2010': { X: { BBB: 40 }, M: { BBB: 60 } },
    '2020': { X: { BBB: 100, CCC: 60 }, M: { BBB: 90, CCC: 30 } },
  },
};
const B: TradeFile = { iso3: 'BBB', unit: 'US$ thousand', firstYear: 2010, latestYear: 2020, totals: { X: [[2020, 95]], M: [[2020, 90]] }, products: { X: {}, M: {} }, partners: { '2020': { X: { AAA: 80 }, M: { AAA: 100 } } } };

describe('totals and balance', () => {
  it('reads totals and computes balance only when both flows exist', () => {
    expect(totalAt(A, 'X', 2020)).toBe(200); expect(balanceAt(A, 2020)).toBe(50); expect(balanceAt(A, 2015)).toBeNull(); expect(totalAt(A, 'X', 1999)).toBeNull();
  });
  it('growth is annualised and null when a year is missing', () => { expect(tradeGrowthPct(A, 'X', 2010, 2020)).toBeCloseTo((Math.pow(2, 0.1) - 1) * 100); expect(tradeGrowthPct(A, 'X', 2005, 2020)).toBeNull(); });
  it('lists partner years in order', () => expect(partnerYears(A)).toEqual([2010, 2020]));
});

describe('partner breakdown', () => {
  const b = partnerBreakdown(A, 'X', 2020)!;
  it('sorts by value and computes shares of the reported world total', () => { expect(b.rows.map((r) => r.iso3)).toEqual(['BBB', 'CCC']); expect(b.rows[0].share).toBeCloseTo(0.5); expect(b.rows[1].share).toBeCloseTo(0.3); });
  it('reports what is not attributed to a country instead of hiding it', () => { expect(b.attributed).toBe(160); expect(b.unattributed).toBe(40); });
  it('returns null where no partner data exists for the year', () => expect(partnerBreakdown(A, 'X', 2015)).toBeNull());
  it('top-N share and HHI', () => { expect(topShare(b.rows, 1)).toBeCloseTo(0.5); expect(hhi(b.rows)).toBeCloseTo((100 / 160) ** 2 * 1e4 + (60 / 160) ** 2 * 1e4); });
  it('HHI is null with fewer than two partners', () => { expect(hhi([{ value: 5 }])).toBeNull(); expect(hhi([])).toBeNull(); });
});

describe('product breakdown', () => {
  it('sorts groups, drops missing ones and reports the unclassified remainder', () => {
    const p = productBreakdown(A, 'X', 2020)!;
    expect(p.rows.map((r) => r.code)).toEqual(['84-85_MachElec', '27-27_Fuels']); expect(p.rows[0].share).toBeCloseTo(0.5); expect(p.unclassified).toBe(50);
  });
  it('is null when a year has no product data', () => expect(productBreakdown(A, 'X', 2010)).toBeNull());
});

describe('bilateral trade', () => {
  it('uses the reporter’s own figures and the mirror when available', () => {
    const r = bilateralWith(A, 'BBB', B, 2020);
    expect(r.reportedByA).toEqual({ exportsToB: 100, importsFromB: 90, balance: 10 });
    expect(r.reportedByB).toEqual({ exportsToA: 80, importsFromA: 100 });
    expect(r.mirrorRatioAtoB).toBeCloseTo(1.0);
  });
  it('mirror asymmetry is visible: A reports imports from B of 90 but B reports exports to A of 80', () => { const r = bilateralWith(A, 'BBB', B, 2020); expect(r.reportedByA.importsFromB).not.toBe(r.reportedByB!.exportsToA); });
  it('no partner row in a year with a breakdown means zero recorded trade', () => { const r = bilateralWith(A, 'ZZZ', null, 2020); expect(r.reportedByA.exportsToB).toBe(0); expect(r.reportedByB).toBeNull(); expect(r.mirrorRatioAtoB).toBeNull(); });
  it('a year without any breakdown gives null, not zero', () => { const r = bilateralWith(A, 'BBB', null, 2015); expect(r.reportedByA.exportsToB).toBeNull(); expect(r.reportedByA.balance).toBeNull(); });
});

describe('ego network', () => {
  it('keeps the top partners by exports plus imports; every link carries reported values', () => {
    const n = egoNetwork(A, 2020, 1)!;
    expect(n.nodes).toHaveLength(1); expect(n.nodes[0]).toMatchObject({ id: 'BBB', exports: 100, imports: 90 }); expect(n.links[0]).toMatchObject({ source: 'AAA', target: 'BBB', total: 190 });
    expect(n.nodes[0].share).toBeCloseTo(190 / 350);
  });
  it('returns null without a partner breakdown for the year', () => expect(egoNetwork(A, 2015, 5)).toBeNull());
});

describe('layout', () => {
  it('is deterministic, keeps the centre fixed and stays inside the canvas', () => {
    const ids = ['B', 'C', 'D', 'E', 'F'], vals = [50, 40, 30, 20, 10];
    const a = layoutEgo(ids, vals, 'A', 800, 500), b = layoutEgo(ids, vals, 'A', 800, 500);
    expect(a.map((n) => [n.id, Math.round(n.x!), Math.round(n.y!)])).toEqual(b.map((n) => [n.id, Math.round(n.x!), Math.round(n.y!)]));
    expect(a[0]).toMatchObject({ id: 'A', center: true, x: 400, y: 250 });
    for (const n of a) { expect(n.x).toBeGreaterThanOrEqual(0); expect(n.x).toBeLessThanOrEqual(800); expect(n.y).toBeGreaterThanOrEqual(0); expect(n.y).toBeLessThanOrEqual(500); }
  });
  it('larger trade values get larger nodes', () => { const n = layoutEgo(['B', 'C'], [100, 10], 'A', 800, 500); expect(n[1].r).toBeGreaterThan(n[2].r); });
});

describe('formatting', () => {
  it('converts US$ thousand to readable units', () => { expect(formatUsdThousand(431_411_977)).toBe('$431.4 billion'); expect(formatUsdThousand(2_500_000_000)).toBe('$2.50 trillion'); expect(formatUsdThousand(1500)).toBe('$1.5 million'); expect(formatUsdThousand(0.5)).toBe('$500'); });
});
