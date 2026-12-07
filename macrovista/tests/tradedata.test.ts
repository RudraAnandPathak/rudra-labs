import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { TradeFile } from '../shared/trade';

const idx = JSON.parse(readFileSync('public/data/trade/index.json', 'utf8'));
const countries = JSON.parse(readFileSync('public/data/countries.json', 'utf8')).countries as { iso3: string; aggregate?: boolean }[];
const ids = new Set(countries.filter((c) => !c.aggregate).map((c) => c.iso3));
const avail = Object.entries(idx.reporters as Record<string, { available: boolean }>).filter(([, v]) => v.available).map(([k]) => k);
const load = (iso: string) => JSON.parse(readFileSync(`public/data/trade/${iso}.json`, 'utf8')) as TradeFile;

describe('trade snapshot', () => {
  it('records source, unit, coverage, classification and download date', () => {
    for (const k of ['organisation', 'dataset', 'url', 'api', 'unit', 'coverage', 'productClassification', 'licence']) expect(idx.source[k], k).toBeTruthy();
    expect(idx.fetchedAt).toMatch(/^\d{4}-\d{2}-\d{2}/); expect(idx.source.coverage).toMatch(/services excluded/i);
  });
  it('has a file for every available reporter and none for unavailable ones', () => {
    expect(avail.length).toBeGreaterThan(150);
    for (const [iso, v] of Object.entries(idx.reporters as Record<string, { available: boolean }>)) expect(existsSync(`public/data/trade/${iso}.json`)).toBe(v.available);
  });
  it('lists countries without trade data rather than hiding them', () => { const missing = Object.entries(idx.reporters as Record<string, { available: boolean }>).filter(([, v]) => !v.available); expect(missing.length).toBeGreaterThan(0); });
  it('has ascending years, positive values and only country partners', () => {
    for (const iso of avail) {
      const t = load(iso);
      for (const fl of ['X', 'M'] as const) {
        const ys = t.totals[fl].map((p) => p[0]); expect(ys, `${iso} ${fl} order`).toEqual([...ys].sort((a, b) => a - b)); expect(new Set(ys).size).toBe(ys.length);
        for (const [, v] of t.totals[fl]) expect(v).toBeGreaterThanOrEqual(0);
        for (const p of Object.values(t.partners)) for (const k of Object.keys(p[fl])) { expect(ids.has(k), `${iso} partner ${k}`).toBe(true); expect(k).not.toBe(iso); expect(p[fl][k]).toBeGreaterThan(0); }
      }
      expect(t.partners[String(t.latestYear)], `${iso} latest year partners`).toBeTruthy();
    }
  });
  it('partner and product sums stay within the world total (small source rounding or free-zone differences are tolerated, large ones are not)', () => {
    for (const iso of avail) {
      const t = load(iso);
      for (const fl of ['X', 'M'] as const) {
        const tot = new Map(t.totals[fl]);
        for (const [y, p] of Object.entries(t.partners)) { const s = Object.values(p[fl]).reduce((a, b) => a + b, 0), T = tot.get(Number(y)); if (T) expect(s / T, `${iso} ${fl} ${y} partners`).toBeLessThan(1.15); }
        for (const [y, T] of tot) { const s = Object.values(t.products[fl]).reduce((a, pts) => a + (pts.find((q) => q[0] === y)?.[1] ?? 0), 0); if (T) expect(s / T, `${iso} ${fl} ${y} products`).toBeLessThan(1.15); }
      }
    }
  });
  it('spot checks: magnitudes of well-known figures are plausible', () => {
    const us = load('USA'), india = load('IND'), de = load('DEU');
    const x = (t: TradeFile) => t.totals.X.at(-1)![1] * 1000;
    expect(x(us)).toBeGreaterThan(1.5e12); expect(x(us)).toBeLessThan(3.5e12);
    expect(x(india)).toBeGreaterThan(2e11); expect(x(india)).toBeLessThan(8e11);
    expect(x(de)).toBeGreaterThan(1e12); expect(x(de)).toBeLessThan(2.5e12);
    // largest export partner for India includes the United States in its top three
    const top = Object.entries(india.partners[String(india.latestYear)].X).sort((a, b) => b[1] - a[1]).slice(0, 3).map((e) => e[0]);
    expect(top).toContain('USA');
  });
  it('the summary file agrees with the country files', () => {
    const s = JSON.parse(readFileSync('public/data/trade/summary.json', 'utf8')).rows;
    expect(Object.keys(s).length).toBe(avail.length);
    const t = load('IND'); expect(s.IND.X).toBe(t.totals.X.at(-1)![1]); expect(s.IND.fuelM).toBe(t.products.M['27-27_Fuels'].at(-1)![1]);
  });
});
