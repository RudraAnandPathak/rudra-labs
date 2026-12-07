// Unit tests for the astronomy engine and the data modules. Run: npm test
import assert from 'node:assert/strict';
import * as E from '../src/astro/ephemeris.js';
import { OBJECTS } from '../src/content/objects.js';
import { EXOPLANETS } from '../src/content/exoplanets.js';
import { QUIZ } from '../src/content/quiz.js';
import { JOURNEYS } from '../src/content/journeys.js';
import { MISSIONS } from '../src/content/missions.js';
import { REFS } from '../src/content/refs.js';
import { validateApod, parseCSV } from '../src/live.js';
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok -', name); };
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

t('Kopparapu HZ for the Sun is about 0.95 to 1.67 AU', () => { const z = E.habitableZone(1, 5772); near(z.innerAU, 0.95, 0.02, 'inner'); near(z.outerAU, 1.68, 0.03, 'outer'); });
t('equinox and solstice dates 2026 (within 15 minutes)', () => {
  const s = E.seasons(2026); const ref = ['2026-03-20T14:46', '2026-06-21T08:24', '2026-09-23T00:05', '2026-12-21T20:50'];
  s.forEach((x, i) => near(x.jd, E.jdFromDate(new Date(ref[i] + ':00Z')), 15 / 1440, x.name));
});
t('Jupiter opposition 2026-01-10 and Mars 2027-02-19', () => {
  assert.equal(E.dateFromJD(E.nextOppositions('jupiter', E.jdFromDate(new Date('2025-12-01Z')), 1)[0]).toISOString().slice(0, 10), '2026-01-10');
  assert.equal(E.dateFromJD(E.nextOppositions('mars', E.jdFromDate(new Date('2026-06-01Z')), 1)[0]).toISOString().slice(0, 10), '2027-02-19');
});
t('Full Moon 2026-11-24 within 1 day; phases ordered', () => {
  const p = E.nextPhases(E.jdFromDate(new Date('2026-11-23T00:00Z')), 4);
  assert.equal(p[0].name, 'Full Moon'); near(p[0].jd, E.jdFromDate(new Date('2026-11-24T14:53:00Z')), 0.1, 'full moon time');
  assert.deepEqual(p.map((x) => x.name), ['Full Moon', 'Last Quarter', 'New Moon', 'First Quarter']);
});
t('Earth is ~1 AU from the Sun and Sun-planet distances are sane', () => {
  const jd = E.jdFromDate(new Date('2026-07-04T00:00Z')); near(E.helio('earth', jd).r, 1.0167, 0.001, 'aphelion');
  near(E.helio('jupiter', jd).r, 5.2, 0.3, 'jupiter');
});
t('altAz: Polaris altitude ≈ latitude', () => { const jd = E.jdFromDate(new Date('2026-06-01T00:00Z')); near(E.altAz(2.53, 89.26, jd, 45, 10).alt, 45, 1.0, 'polaris within its 0.7° offset from the pole'); });
t('Moon distance in range', () => { const d = E.moon(E.jdFromDate(new Date('2026-11-23Z'))).distKm; assert.ok(d > 356000 && d < 407000); });
t('object database integrity', () => {
  const ids = new Set(); for (const o of OBJECTS) { assert.ok(!ids.has(o.id), 'dup ' + o.id); ids.add(o.id); assert.ok(o.name && o.cls && o.dist?.text && o.size && o.disc && o.facts.length && o.refs.length && ['measured', 'estimated'].includes(o.conf), o.id); o.refs.forEach((r) => assert.ok(REFS[r], `${o.id}: ref ${r}`)); }
  assert.ok(OBJECTS.length >= 45);
});
t('exoplanet integrity and status separation', () => {
  for (const p of EXOPLANETS) { assert.ok(['confirmed', 'candidate', 'theoretical'].includes(p.status)); assert.ok(p.note && p.refs.length, p.id); p.refs.forEach((r) => assert.ok(REFS[r], p.id + r)); }
  assert.ok(EXOPLANETS.some((p) => p.status === 'candidate') && EXOPLANETS.some((p) => p.status === 'theoretical'));
});
t('quiz integrity', () => { for (const q of QUIZ) { assert.ok(q.a >= 0 && q.a < q.opts.length && q.why && new Set(q.opts).size === q.opts.length, q.q); } });
t('journey integrity', () => { assert.equal(JOURNEYS.length, 7); for (const j of JOURNEYS) for (const s of j.stops) { assert.ok(s.title && s.text && s.find && s.scale, j.id + s.title); if (s.check) assert.ok(s.check.a < s.check.opts.length); } });
t('missions have dated status and official sources', () => { for (const m of MISSIONS) { assert.ok(m.asOf && m.status && m.refs.length && m.timeline.length); } });
t('APOD validation rejects placeholder payloads', () => {
  assert.ok(validateApod({ media_type: 'image', url: 'https://apod.nasa.gov/apod/image/nasa-logo-web-rgb.png', title: 'NASA Science', explanation: 'x'.repeat(100) }, '2026-11-10'));
  assert.ok(validateApod({ media_type: 'image', url: 'https://apod.nasa.gov/apod/image/2611/x.jpg', title: 'A Real Title', explanation: 'x'.repeat(100), date: '2026-11-09' }, '2026-11-10'));
  assert.equal(validateApod({ media_type: 'image', url: 'https://apod.nasa.gov/apod/image/2611/x.jpg', title: 'A Real Title', explanation: 'x'.repeat(100), date: '2026-11-10' }, '2026-11-10'), null);
});
t('CSV parser handles quotes and commas', () => { assert.deepEqual(parseCSV('a,b\n"x, y",2\n'), [['a', 'b'], ['x, y', '2']]); });
console.log(`\n${n} tests passed`);
