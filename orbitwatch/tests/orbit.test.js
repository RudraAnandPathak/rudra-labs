import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  satrecFromOMM, propagateAt, orbitalSummary, epochAgeDays, launchIdOf, predictPasses,
  compass, geoToScene, ecfToScene, groupLaunches, sunDirectionEcf, classifyOrbit,
} from '../src/lib/orbit.js';
import { categorize } from '../src/lib/categories.js';

const ISS = JSON.parse(readFileSync(new URL('./fixtures/iss-gp.json', import.meta.url)))[0];
const LAST30 = JSON.parse(readFileSync(new URL('./fixtures/satcat-last30.json', import.meta.url)));
const EPOCH = new Date('2026-12-03T21:48:28.371Z');

describe('SGP4 propagation (real CelesTrak ISS element set)', () => {
  const rec = satrecFromOMM(ISS);
  it('builds a satrec from OMM JSON', () => expect(rec).toBeTruthy());

  it('puts the ISS at a plausible altitude/speed for 24 h', () => {
    for (let h = 0; h <= 24; h += 3) {
      const p = propagateAt(rec, new Date(EPOCH.getTime() + h * 3600e3));
      expect(p.alt).toBeGreaterThan(380);
      expect(p.alt).toBeLessThan(460);
      expect(p.speed).toBeGreaterThan(7.5);
      expect(p.speed).toBeLessThan(7.8);
      expect(Math.abs(p.lat)).toBeLessThanOrEqual(52.0); // geodetic lat slightly exceeds inclination
    }
  });

  it('rejects garbage elements', () => {
    expect(satrecFromOMM({ OBJECT_NAME: 'X' })).toBeNull();
  });
});

describe('orbital summary', () => {
  it('derives ISS period and altitudes close to SATCAT values', () => {
    const s = orbitalSummary(ISS);
    expect(s.periodMin).toBeCloseTo(92.92, 1); // SATCAT PERIOD 92.92
    expect(s.apogeeKm).toBeGreaterThan(405); // SATCAT APOGEE 423
    expect(s.apogeeKm).toBeLessThan(440);
    expect(s.perigeeKm).toBeGreaterThan(400); // SATCAT PERIGEE 413
    expect(s.orbitClass).toBe('LEO');
  });
  it('classifies GEO and HEO', () => {
    expect(classifyOrbit({ periodMin: 1436, e: 0.0002, apogee: 35790, perigee: 35780 })).toBe('GEO');
    expect(classifyOrbit({ periodMin: 717, e: 0.74, apogee: 39000, perigee: 500 })).toBe('HEO');
    expect(classifyOrbit({ periodMin: 718, e: 0.01, apogee: 20400, perigee: 20000 })).toBe('MEO');
  });
});

describe('helpers', () => {
  it('epoch age treats CelesTrak EPOCH as UTC', () => {
    expect(epochAgeDays(ISS, new Date('2026-12-04T21:48:28.371Z'))).toBeCloseTo(1, 5);
  });
  it('launch id', () => {
    expect(launchIdOf('2026-249D')).toBe('2026-249');
    expect(launchIdOf('bad')).toBeNull();
  });
  it('compass points', () => {
    expect(compass(0)).toBe('N');
    expect(compass(91)).toBe('E');
    expect(compass(225)).toBe('SW');
    expect(compass(359)).toBe('N');
  });
  it('scene mapping: lon 0 -> +x, 90E -> -z, north -> +y', () => {
    const a = geoToScene(0, 0); expect(a.x).toBeCloseTo(1); expect(a.z).toBeCloseTo(0);
    const b = geoToScene(0, 90); expect(b.z).toBeCloseTo(-1);
    const c = geoToScene(90, 0); expect(c.y).toBeCloseTo(1);
    const d = ecfToScene({ x: 0, y: 6371, z: 0 }); expect(d.z).toBeCloseTo(-1);
  });
  it('sun direction is a unit vector and near the subsolar point (Dec solstice-ish: south)', () => {
    const s = sunDirectionEcf(new Date('2026-12-21T12:00:00Z'));
    expect(Math.hypot(s.x, s.y, s.z)).toBeCloseTo(1, 6);
    const lat = Math.asin(s.z) * 180 / Math.PI;
    expect(lat).toBeCloseTo(-23.4, 0);
  });
});

describe('pass prediction', () => {
  it('finds ISS passes over New Delhi with sane geometry', () => {
    const rec = satrecFromOMM(ISS);
    const passes = predictPasses(rec, { lat: 28.6139, lon: 77.209, altM: 216 }, { start: EPOCH, hours: 72 });
    expect(passes.length).toBeGreaterThan(3);
    for (const p of passes) {
      expect(p.set > p.rise).toBe(true);
      expect(p.durationSec).toBeGreaterThan(30);
      expect(p.durationSec).toBeLessThan(15 * 60);
      expect(p.maxEl).toBeGreaterThanOrEqual(10);
      expect(p.maxEl).toBeLessThanOrEqual(90);
      expect(p.peak >= p.rise && p.peak <= p.set).toBe(true);
    }
  });
});

describe('launch grouping & categories', () => {
  it('groups SATCAT objects by launch', () => {
    const L = groupLaunches(LAST30);
    expect(L).toHaveLength(1);
    expect(L[0]).toMatchObject({ id: '2026-249', date: '2026-11-05', site: 'XICLF', payloads: 3, name: 'YAOGAN-51' });
    expect(L[0].objects).toHaveLength(4);
  });
  it('categorises objects', () => {
    expect(categorize(ISS)).toBe('stations');
    expect(categorize({ NORAD_CAT_ID: 1, OBJECT_NAME: 'STARLINK-1234' })).toBe('starlink');
    expect(categorize({ NORAD_CAT_ID: 2, OBJECT_NAME: 'CARTOSAT-3' }, 'ISRO')).toBe('india');
    expect(categorize({ NORAD_CAT_ID: 3, OBJECT_NAME: 'IRNSS-1I' }, 'IND')).toBe('india');
    expect(categorize({ NORAD_CAT_ID: 4, OBJECT_NAME: 'GPS BIIF-2  (PRN 01)' }, 'US')).toBe('navigation');
    expect(categorize({ NORAD_CAT_ID: 5, OBJECT_NAME: 'NOAA 19' }, 'US')).toBe('weather');
    expect(categorize({ NORAD_CAT_ID: 6, OBJECT_NAME: 'FENGYUN 1C DEB', __debris: true })).toBe('debris');
  });
});
