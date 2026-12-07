// Observatory Mode: a computed sky chart. Planet, Sun and Moon positions are MODEL values (JPL approximate elements,
// low-precision lunar series). Bright-star positions are catalogue (J2000) values, precessed to the chosen date.
// Nothing here is a live observation.
import { h, fmtNum, store, toast } from '../ui.js';
import * as E from '../astro/ephemeris.js';

const STARS = [
  ['Sirius', 6, 45, 8.9, -1, 16, 42, 58, -1.46], ['Canopus', 6, 23, 57.1, -1, 52, 41, 45, -0.74], ['Alpha Centauri', 14, 39, 36.5, -1, 60, 50, 2, -0.27],
  ['Arcturus', 14, 15, 39.7, 1, 19, 10, 57, -0.05], ['Vega', 18, 36, 56.3, 1, 38, 47, 1, 0.03], ['Capella', 5, 16, 41.4, 1, 45, 59, 53, 0.08],
  ['Rigel', 5, 14, 32.3, -1, 8, 12, 6, 0.13], ['Procyon', 7, 39, 18.1, 1, 5, 13, 30, 0.34], ['Achernar', 1, 37, 42.8, -1, 57, 14, 12, 0.46],
  ['Betelgeuse', 5, 55, 10.3, 1, 7, 24, 25, 0.42], ['Altair', 19, 50, 47.0, 1, 8, 52, 6, 0.76], ['Aldebaran', 4, 35, 55.2, 1, 16, 30, 33, 0.85],
  ['Antares', 16, 29, 24.5, -1, 26, 25, 55, 0.96], ['Spica', 13, 25, 11.6, -1, 11, 9, 41, 0.97], ['Pollux', 7, 45, 18.9, 1, 28, 1, 34, 1.14],
  ['Fomalhaut', 22, 57, 39.0, -1, 29, 37, 20, 1.16], ['Deneb', 20, 41, 25.9, 1, 45, 16, 49, 1.25], ['Regulus', 10, 8, 22.3, 1, 11, 58, 2, 1.36], ['Polaris', 2, 31, 49.1, 1, 89, 15, 51, 1.98],
].map(([n, a, b, c, s, d, e, f, m]) => ({ name: n, ra: a + b / 60 + c / 3600, dec: s * (d + e / 60 + f / 3600), mag: m }));
const D2R = Math.PI / 180;
function precessStar(raH, dec, jd) {
  // equatorial J2000 -> ecliptic J2000 -> add precession in longitude -> equatorial of date
  const eps = 23.43928 * D2R, ra = raH * 15 * D2R, d = dec * D2R;
  const x = Math.cos(d) * Math.cos(ra), y = Math.cos(d) * Math.sin(ra), z = Math.sin(d);
  const ye = y * Math.cos(eps) + z * Math.sin(eps), ze = -y * Math.sin(eps) + z * Math.cos(eps);
  const T = (jd - 2451545) / 36525, lon = Math.atan2(ye, x) + (1.396971 * T) * D2R, lat = Math.asin(ze);
  const e2 = (23.439291 - 0.0130042 * T) * D2R;
  const v = E.eclToEq(Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat), e2);
  return { ra: ((Math.atan2(v.y, v.x) / D2R + 360) % 360) / 15, dec: Math.asin(v.z) / D2R };
}
const BODIES = [['mercury', 'Mercury', '#c9c3bd'], ['venus', 'Venus', '#f3e3b2'], ['mars', 'Mars', '#ff8a5c'], ['jupiter', 'Jupiter', '#f0d9a8'], ['saturn', 'Saturn', '#e6d49a'], ['uranus', 'Uranus', '#9fe3ee'], ['neptune', 'Neptune', '#7f9bff']];
const hms = (h24) => { const x = (h24 % 24 + 24) % 24, hh = Math.floor(x), mm = Math.floor((x - hh) * 60); return `${hh}h ${String(mm).padStart(2, '0')}m`; };
const dms = (d) => `${d < 0 ? '−' : '+'}${Math.abs(d).toFixed(1)}°`;
const utc = (d) => d.toISOString().replace('T', ' ').slice(0, 16) + ' UTC';

export function mountSky(root) {
  let loc = store.get('loc', null), when = null; // when === null → live clock
  const status = h('p', { class: 'muted small', 'aria-live': 'polite' });
  const latI = h('input', { type: 'number', step: 'any', min: -90, max: 90, 'aria-label': 'Latitude in degrees, north positive', value: loc?.lat ?? '' });
  const lonI = h('input', { type: 'number', step: 'any', min: -180, max: 180, 'aria-label': 'Longitude in degrees, east positive', value: loc?.lon ?? '' });
  const timeI = h('input', { type: 'datetime-local', 'aria-label': 'Choose a date and time (UTC)', onchange: (e) => { when = e.target.value ? new Date(e.target.value + ':00Z') : null; draw(); } });
  const canvas = h('canvas', { width: 520, height: 520, role: 'img', class: 'skycanvas' });
  const table = h('div', { class: 'table-wrap' }), events = h('div');
  const useLoc = () => {
    if (!navigator.geolocation) { toast('Geolocation is not available in this browser. Enter coordinates instead.'); return; }
    navigator.geolocation.getCurrentPosition((p) => { latI.value = p.coords.latitude.toFixed(3); lonI.value = p.coords.longitude.toFixed(3); setLoc(); }, () => toast('Location permission was not granted. You can type coordinates instead.'), { timeout: 8000 });
  };
  function setLoc() {
    const lat = parseFloat(latI.value), lon = parseFloat(lonI.value);
    loc = isFinite(lat) && isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : null;
    if (loc) store.set('loc', loc);
    draw();
  }
  latI.addEventListener('change', setLoc); lonI.addEventListener('change', setLoc);

  function draw() {
    const date = when || new Date(), jd = E.jdFromDate(date);
    status.textContent = `${when ? 'Chosen time' : 'Live clock (your device)'}: ${utc(date)}${loc ? ` · observer ${fmtNum(loc.lat)}°, ${fmtNum(loc.lon)}°` : ' · set a location to see altitude and the sky chart'}`;
    const bodies = [{ id: 'sun', name: 'Sun', color: '#ffd36b', sky: E.sunSky(jd), dist: `${fmtNum(E.sunSky(jd).distAU)} AU` }];
    const mp = E.moonPhase(jd), ms = E.moonSky(jd);
    bodies.push({ id: 'moon', name: 'Moon', color: '#e8e8e8', sky: ms, dist: `${fmtNum(ms.distKm)} km`, extra: `${E.phaseName(mp.elongation)}, ${Math.round(mp.illumination * 100)}% lit` });
    for (const [id, name, color] of BODIES) { const s = E.planetSky(id, jd); bodies.push({ id, name, color, sky: s, dist: `${fmtNum(s.distAU)} AU`, extra: `elongation ${Math.abs(s.elongation).toFixed(0)}° ${s.elongation > 0 ? 'E' : 'W'} of Sun` }); }
    for (const b of bodies) b.aa = loc ? E.altAz(b.sky.ra, b.sky.dec, jd, loc.lat, loc.lon) : null;
    table.replaceChildren(h('table', { class: 'data' }, h('thead', h('tr', ['Body', 'RA', 'Dec', 'Distance', loc ? 'Altitude / direction' : 'Note'].map((t) => h('th', { scope: 'col' }, t)))),
      h('tbody', bodies.map((b) => h('tr', h('td', h('strong', b.name)), h('td', hms(b.sky.ra)), h('td', dms(b.sky.dec)), h('td', b.dist),
        h('td', b.aa ? (b.aa.alt > 0 ? `${b.aa.alt.toFixed(0)}° up, ${E.compass(b.aa.az)} (${b.aa.az.toFixed(0)}°)` : `below horizon (${b.aa.alt.toFixed(0)}°)`) : (b.extra || '')))))));
    drawChart(date, jd, bodies);
    // events
    const now = jd, y = date.getUTCFullYear();
    const se = [...E.seasons(y), ...E.seasons(y + 1)].filter((s) => s.jd > now).slice(0, 2);
    const ph = E.nextPhases(now, 4);
    const opp = ['mars', 'jupiter', 'saturn'].map((id) => [id, E.nextOppositions(id, now, 1)[0]]).filter((x) => x[1]);
    events.replaceChildren(h('h4', 'Upcoming events (computed)'), h('ul', { class: 'facts' },
      ph.map((p) => h('li', `${p.name}: ${utc(E.dateFromJD(p.jd))}`)), se.map((s) => h('li', `${s.name}: ${utc(E.dateFromJD(s.jd))}`)),
      opp.map(([id, j]) => h('li', `${id[0].toUpperCase() + id.slice(1)} at opposition (opposite the Sun, closest and brightest): ${E.dateFromJD(j).toISOString().slice(0, 10)}`))),
      h('p', { class: 'muted small' }, `Computed locally. Accuracy: planets ${E.ACCURACY.planets}; Moon ${E.ACCURACY.moon}. Times are UTC. Not an observation.`));
  }
  function drawChart(date, jd, bodies) {
    const c = canvas.getContext('2d'), W = canvas.width, R = W / 2 - 34, cx = W / 2, cy = W / 2;
    c.clearRect(0, 0, W, W);
    c.fillStyle = '#050a1c'; c.beginPath(); c.arc(cx, cy, R, 0, 7); c.fill();
    c.strokeStyle = 'rgba(160,190,255,0.25)'; c.lineWidth = 1;
    for (const a of [30, 60]) { c.beginPath(); c.arc(cx, cy, R * (1 - a / 90), 0, 7); c.stroke(); }
    c.beginPath(); c.arc(cx, cy, R, 0, 7); c.stroke();
    c.fillStyle = '#95a0bf'; c.font = '13px Inter, sans-serif'; c.textAlign = 'center';
    c.fillText('N', cx, cy - R - 10); c.fillText('S', cx, cy + R + 20); c.fillText('E', cx - R - 16, cy + 4); c.fillText('W', cx + R + 16, cy + 4);
    if (!loc) { c.fillStyle = '#95a0bf'; c.font = '15px Inter, sans-serif'; c.fillText('Enter a location to draw the sky chart', cx, cy); canvas.setAttribute('aria-label', 'Sky chart unavailable until a location is set.'); return; }
    const pos = (alt, az) => { const r = R * (1 - alt / 90), a = az * D2R; return [cx - r * Math.sin(a), cy - r * Math.cos(a)]; }; // east on the left (looking up)
    let n = 0;
    for (const s of STARS) {
      const p = precessStar(s.ra, s.dec, jd), aa = E.altAz(p.ra, p.dec, jd, loc.lat, loc.lon);
      if (aa.alt <= 0) continue; n++;
      const [x, y] = pos(aa.alt, aa.az), r = Math.max(1.4, 3.8 - s.mag * 0.9);
      c.fillStyle = '#cfd8ff'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
      c.fillStyle = 'rgba(207,216,255,0.75)'; c.font = '11px Inter, sans-serif'; c.textAlign = 'left'; c.fillText(s.name, x + r + 3, y + 3);
    }
    let up = [];
    for (const b of bodies) {
      if (!b.aa || b.aa.alt <= 0) continue; up.push(b.name);
      const [x, y] = pos(b.aa.alt, b.aa.az), r = b.id === 'sun' ? 8 : b.id === 'moon' ? 7 : 4.5;
      c.fillStyle = b.color; c.beginPath(); c.moveTo(x, y - r - 2); c.lineTo(x + r + 2, y); c.lineTo(x, y + r + 2); c.lineTo(x - r - 2, y); c.closePath(); c.fill();
      c.fillStyle = b.color; c.font = '600 12px Inter, sans-serif'; c.textAlign = 'left'; c.fillText(b.name, x + r + 6, y + 4);
    }
    canvas.setAttribute('aria-label', `Computed sky chart. ${n} bright stars and ${up.length ? up.join(', ') : 'no solar-system bodies'} above the horizon.`);
  }
  root.append(
    h('p', { class: 'lede-sm' }, 'What is above your horizon, computed on your device. Diamonds are computed positions of the Sun, Moon and planets (a model); dots are bright stars at their catalogue positions. This is a simulation for planning, not a live observation.'),
    h('div', { class: 'toolbar wrap' }, h('label', { class: 'sel' }, 'Latitude° (N+) ', latI), h('label', { class: 'sel' }, 'Longitude° (E+) ', lonI),
      h('button', { class: 'ghost-btn', type: 'button', onclick: useLoc }, 'Use my location'),
      h('label', { class: 'sel' }, 'Time (UTC) ', timeI), h('button', { class: 'ghost-btn', type: 'button', onclick: () => { when = null; timeI.value = ''; draw(); } }, 'Now')),
    status,
    h('div', { class: 'two-col' }, h('div', canvas, h('p', { class: 'legend' }, h('span', { class: 'dot-lg star' }), ' Catalogue star (real, fixed positions)   ', h('span', { class: 'dia' }), ' Computed Sun/Moon/planet (model)')), h('div', table, events)));
  draw();
  const t = setInterval(() => { if (!when && document.contains(canvas)) draw(); }, 30000);
  return () => clearInterval(t);
}
