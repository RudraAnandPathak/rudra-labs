// LOCAL DEVELOPMENT ONLY — a stand-in for celestrak.org so the app can be run and
// tested offline. Every object here is SYNTHETIC (generated orbits), except the ISS,
// which uses a real CelesTrak element set saved in tests/fixtures.
// Usage: node scripts/mock-celestrak.mjs   (listens on http://127.0.0.1:8790)
//        then set CELESTRAK_BASE=http://127.0.0.1:8790 in .dev.vars
import http from 'node:http';
import { readFileSync } from 'node:fs';

const ISS = JSON.parse(readFileSync(new URL('../tests/fixtures/iss-gp.json', import.meta.url)))[0];
const LAST30 = JSON.parse(readFileSync(new URL('../tests/fixtures/satcat-last30.json', import.meta.url)));
const MU = 398600.4418; const RE = 6378.137;
let seed = 42; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const pad = (n, w = 2) => String(n).padStart(w, '0');
const epochStr = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}.000000`;
const mmFor = (altKm) => { const a = RE + altKm; return Math.sqrt(MU / a ** 3) * 86400 / (2 * Math.PI); };

function omm(id, name, altKm, inc, { e = 0.0001, raan = rnd() * 360, ma = rnd() * 360, intl } = {}) {
  return {
    OBJECT_NAME: name, OBJECT_ID: intl || `2025-${pad(1 + (id % 300), 3)}A`, EPOCH: epochStr(new Date(Date.now() - 3600e3)),
    MEAN_MOTION: mmFor(altKm), ECCENTRICITY: e, INCLINATION: inc, RA_OF_ASC_NODE: raan, ARG_OF_PERICENTER: rnd() * 360,
    MEAN_ANOMALY: ma, EPHEMERIS_TYPE: 0, CLASSIFICATION_TYPE: 'U', NORAD_CAT_ID: id, ELEMENT_SET_NO: 999, REV_AT_EPOCH: 1000,
    BSTAR: 0.0001, MEAN_MOTION_DOT: 0.00001, MEAN_MOTION_DDOT: 0,
  };
}

const active = [ISS]; const satcat = [];
let id = 70000;
for (let plane = 0; plane < 72; plane++) for (let k = 0; k < 22; k++) active.push(omm(++id, `STARLINK-${id - 70000}`, 550, 53, { raan: plane * 5, ma: k * (360 / 22) + plane }));
for (let i = 0; i < 31; i++) active.push(omm(++id, `GPS BIII-${i} (PRN ${pad(i + 1)})`, 20200, 55, { raan: (i % 6) * 60 }));
for (let i = 0; i < 180; i++) active.push(omm(++id, `GEO COMSAT ${i}`, 35786, 0.05, { raan: 0, ma: i * 2 }));
for (let i = 0; i < 40; i++) { const n = ++id; active.push(omm(n, i % 2 ? `CARTOSAT-${i}` : `IRNSS-1${String.fromCharCode(65 + (i % 9))}`, i % 2 ? 505 : 35786, i % 2 ? 97.5 : 29, { raan: rnd() * 360 })); satcat.push({ NORAD_CAT_ID: n, OBJECT_NAME: 'x', OBJECT_ID: '2020-001A', OWNER: 'ISRO', OBJECT_TYPE: 'PAY', LAUNCH_DATE: '2020-01-01', LAUNCH_SITE: 'SRILR' }); }
for (let i = 0; i < 60; i++) active.push(omm(++id, `NOAA ${i}`, 820, 98.7));
for (let i = 0; i < 900; i++) active.push(omm(++id, `MISC SAT ${i}`, 400 + rnd() * 1100, 30 + rnd() * 70));
for (const r of LAST30) active.push(omm(r.NORAD_CAT_ID, r.OBJECT_NAME, 520, 45, { intl: r.OBJECT_ID }));
satcat.push({ NORAD_CAT_ID: 25544, OBJECT_NAME: 'ISS (ZARYA)', OBJECT_ID: '1998-067A', OBJECT_TYPE: 'PAY', OWNER: 'ISS', LAUNCH_DATE: '1998-11-20', LAUNCH_SITE: 'TYMSC', PERIOD: 92.92, APOGEE: 423, PERIGEE: 413 });
const debris = Array.from({ length: 600 }, () => omm(++id, 'FENGYUN 1C DEB', 750 + rnd() * 300, 98.8, { e: rnd() * 0.02 }));

const routes = {
  'GROUP=ACTIVE': active, 'GROUP=FENGYUN-1C-DEBRIS': debris, 'GROUP=IRIDIUM-33-DEBRIS': [], 'GROUP=COSMOS-2251-DEBRIS': [],
  'GROUP=LAST-30-DAYS': null, 'GROUP=STATIONS': [ISS], 'GROUP=VISUAL': [ISS],
};
http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  const q = [...u.searchParams].filter(([k]) => k !== 'FORMAT').map(([k, v]) => `${k}=${v}`.toUpperCase())[0] || '';
  const isSatcat = u.pathname.startsWith('/satcat');
  let body;
  if (q.startsWith('CATNR=')) {
    const n = Number(q.slice(6));
    body = isSatcat ? satcat.filter((s) => s.NORAD_CAT_ID === n).concat(LAST30.filter((s) => s.NORAD_CAT_ID === n)) : active.concat(debris).filter((o) => o.NORAD_CAT_ID === n);
    if (!body.length) body = null;
  } else if (isSatcat) body = q === 'GROUP=LAST-30-DAYS' ? LAST30 : q === 'GROUP=ACTIVE' ? satcat : null;
  else body = q === 'GROUP=LAST-30-DAYS' ? active.filter((o) => LAST30.some((r) => r.NORAD_CAT_ID === o.NORAD_CAT_ID)) : routes[q];
  console.log(req.method, req.url, body ? body.length : 'none');
  if (!body) { res.writeHead(200, { 'content-type': 'text/plain' }); res.end('No GP data found'); return; }
  res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(body));
}).listen(8790, '127.0.0.1', () => console.log(`mock CelesTrak (synthetic data, ${active.length} active) on :8790`));
