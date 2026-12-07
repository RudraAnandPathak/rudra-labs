import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import registry from '../shared/registry.json';

const d = (p: string) => JSON.parse(readFileSync(`public/data/${p}`, 'utf8'));
describe('data snapshot', () => {
  const meta = d('indicators.json');
  const countries = (d('countries.json').countries) as { iso3: string; aggregate?: boolean }[];
  it('has one series file and metadata entry for every registered indicator', () => {
    const files = new Set(readdirSync('public/data/series'));
    for (const i of registry.indicators) { expect(files.has(`${i.id}.json`)).toBe(true); expect(meta[i.id]).toBeTruthy(); }
  });
  it('exposes the required provenance fields for each indicator', () => {
    for (const i of registry.indicators) for (const k of ['apiLastUpdated', 'fetchedAt', 'firstYear', 'lastYear', 'countries']) expect(meta[i.id][k], `${i.id}.${k}`).toBeTruthy();
    expect(registry.source.licence && registry.source.apiDocs && registry.source.indicatorUrl).toBeTruthy();
  });
  it('series are ascending, finite, unique years, and only for known countries', () => {
    const known = new Set(countries.map((c) => c.iso3));
    for (const i of registry.indicators) {
      const s = d(`series/${i.id}.json`) as Record<string, [number, number][]>;
      for (const [iso, pts] of Object.entries(s)) {
        expect(known.has(iso), `${i.id}:${iso}`).toBe(true);
        for (let k = 0; k < pts.length; k++) { expect(Number.isFinite(pts[k][1])).toBe(true); if (k) expect(pts[k][0]).toBeGreaterThan(pts[k - 1][0]); }
      }
    }
  });
  it('spot-checks well-known values are plausible (guards against unit or parsing mistakes)', () => {
    const gdp = d('series/gdp.json'); const usa = gdp.USA.at(-1)[1];
    expect(usa).toBeGreaterThan(2e13); expect(usa).toBeLessThan(5e13);
    const pop = d('series/pop.json'); expect(pop.IND.at(-1)[1]).toBeGreaterThan(1.3e9);
  });
});
