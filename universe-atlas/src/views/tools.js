import { h, fmtNum, tabs, sourcesList } from '../ui.js';
import { SPECTRAL, HR_STARS } from '../content/stellar.js';
import { AU_KM } from '../astro/ephemeris.js';
import { mountSky } from './sky.js';

const C = 299792.458, LY = 9.4607304725808e12, PC = 3.0856775814913673e13;
const UNITS = { km: 1, AU: AU_KM, ly: LY, pc: PC, 'light-minutes': C * 60, 'light-seconds': C };
const PRESETS = [['Earth → Moon', 384400, 'km'], ['Earth → Sun', 1, 'AU'], ['Sun → Neptune', 30.07, 'AU'], ['Sun → Proxima Centauri', 4.25, 'ly'], ['Sun → Galactic centre', 26700, 'ly'], ['Sun → Andromeda', 2.5e6, 'ly']];
const SPEEDS = [['Speed of light', C], ['Parker Solar Probe, record speed (≈ 692,000 km/h)', 692000 / 3600], ['Voyager 1 (≈ 61,000 km/h)', 61000 / 3600], ['Passenger jet (≈ 900 km/h)', 0.25]];
export function human(sec) {
  if (!isFinite(sec)) return '—';
  const U = [['years', 31557600], ['days', 86400], ['hours', 3600], ['minutes', 60], ['seconds', 1]];
  if (sec < 1) return `${fmtNum(sec * 1000)} milliseconds`;
  for (const [n, s] of U) if (sec >= s) { const v = sec / s; return `${v >= 1e6 ? fmtNum(v) : v.toLocaleString('en-US', { maximumFractionDigits: v < 10 ? 2 : 0 })} ${n}`; }
  return `${fmtNum(sec)} seconds`;
}
function distanceTab(root) {
  const val = h('input', { type: 'number', min: 0, step: 'any', value: 1, 'aria-label': 'Distance value', oninput: calc });
  const unit = h('select', { 'aria-label': 'Unit', onchange: calc }, Object.keys(UNITS).map((u) => h('option', { value: u, selected: u === 'AU' }, u)));
  const out = h('div'), err = h('p', { class: 'error', role: 'alert' });
  function calc() {
    const v = parseFloat(val.value);
    if (!isFinite(v) || v < 0) { err.textContent = 'Enter a number that is zero or greater.'; out.replaceChildren(); return; }
    err.textContent = '';
    const km = v * UNITS[unit.value];
    out.replaceChildren(
      h('dl', { class: 'stats' }, [['Kilometres', km], ['Astronomical units', km / AU_KM], ['Light-years', km / LY], ['Parsecs', km / PC]].map(([l, x]) => h('div', { class: 'stat' }, h('dt', l), h('dd', fmtNum(x, 4))))),
      h('h4', 'Travel time'), h('ul', { class: 'facts' }, SPEEDS.map(([l, s]) => h('li', `${l}: ${human(km / s)}`))),
      h('p', { class: 'muted small' }, 'Straight-line travel at constant speed, ignoring acceleration and gravity. Constants: 1 AU = 149,597,870.7 km; 1 ly = 9.4607304725808 × 10¹² km; 1 pc = 3.0856775814914 × 10¹³ km; c = 299,792.458 km/s.'));
  }
  root.append(h('div', { class: 'toolbar wrap' }, val, unit), h('div', { class: 'chips' }, PRESETS.map(([l, v, u]) => h('button', { class: 'chip', type: 'button', onclick: () => { val.value = v; unit.value = u; calc(); } }, l))), err, out, sourcesList(['jplSSD']));
  calc();
}

const PL = [
  ['Mercury', 2439.7, 0.330, 3.7, 0.387, 88.0, '4,222.6 h (176 days)', '167', '0'], ['Venus', 6051.8, 4.87, 8.9, 0.723, 224.7, '2,802 h (116.75 days)', '464', '0'],
  ['Earth', 6371.0, 5.97, 9.8, 1.0, 365.2, '24 h', '15', '1'], ['Mars', 3389.5, 0.642, 3.7, 1.524, 687.0, '24.7 h', '−65', '2'],
  ['Jupiter', 69911, 1898, 23.1, 5.204, 4331, '9.9 h', '−110 (at 1 bar)', 'Dozens (count changes)'], ['Saturn', 58232, 568, 9.0, 9.582, 10747, '10.7 h', '−140 (at 1 bar)', 'Dozens (count changes)'],
  ['Uranus', 25362, 86.8, 8.7, 19.20, 30589, '17.2 h', '−195 (at 1 bar)', 'Dozens'], ['Neptune', 24622, 102, 11.0, 30.05, 59800, '16.1 h', '−200 (at 1 bar)', 'Dozens'],
];
function planetsTab(root) {
  const sel = [0, 1, 2].map((i) => h('select', { 'aria-label': `Planet ${i + 1}`, onchange: draw }, PL.map((p, j) => h('option', { value: j, selected: j === [2, 3, 4][i] }, p[0]))));
  const wt = h('input', { type: 'number', min: 0, step: 'any', value: 60, 'aria-label': 'Your weight in kilograms on Earth', oninput: draw });
  const out = h('div', { class: 'table-wrap' }), w = h('p');
  const rows = [['Mean radius', (p) => `${fmtNum(p[1])} km`], ['Mass', (p) => `${fmtNum(p[2])} × 10²⁴ kg`], ['Surface gravity', (p) => `${p[3]} m/s²`], ['Distance from Sun', (p) => `${p[4]} AU`], ['Orbital period', (p) => (p[5] > 800 ? `${fmtNum(p[5] / 365.25)} years` : `${p[5]} days`)], ['Solar day length', (p) => p[6]], ['Mean temperature (°C)', (p) => p[7]], ['Moons', (p) => p[8]]];
  function draw() {
    const ps = [...new Set(sel.map((s) => +s.value))].map((i) => PL[i]);
    out.replaceChildren(h('table', { class: 'data' }, h('thead', h('tr', h('th', ''), ps.map((p) => h('th', { scope: 'col' }, p[0])))), h('tbody', rows.map(([l, f]) => h('tr', h('th', { scope: 'row' }, l), ps.map((p) => h('td', f(p))))))));
    const m = parseFloat(wt.value);
    w.textContent = isFinite(m) && m >= 0 ? `At the gravity of: ${ps.map((p) => `${p[0]} ${fmtNum(m * p[3] / 9.8, 3)} kg-equivalent`).join(' · ')} (cloud-top gravity for gas and ice giants).` : '';
  }
  root.append(h('div', { class: 'toolbar wrap' }, 'Compare:', sel), out, h('div', { class: 'toolbar' }, h('label', { class: 'sel' }, 'If you weigh (kg) ', wt)), w,
    h('p', { class: 'muted small' }, 'Values from the NASA Planetary Fact Sheets, rounded. Temperatures for the giants are at the 1-bar pressure level, not a solid surface. Venus and Mercury solar-day lengths are the time from one noon to the next.'), sourcesList(['nasaFact']));
  draw();
}

function stellarTab(root) {
  const canvas = h('canvas', { width: 640, height: 420, class: 'hrcanvas', role: 'img', 'aria-label': 'Hertzsprung–Russell diagram of example stars; see the table below for the same data.' });
  const teffI = h('input', { type: 'number', min: 1000, max: 60000, step: 50, value: 5772, 'aria-label': 'Star surface temperature in kelvin', oninput: classify });
  const res = h('p', { 'aria-live': 'polite' });
  function classify() {
    const t = parseFloat(teffI.value);
    if (!isFinite(t) || t < 1000) { res.textContent = 'Enter a temperature in kelvin (1,000–60,000).'; return; }
    const cls = t >= 30000 ? 'O' : t >= 10000 ? 'B' : t >= 7500 ? 'A' : t >= 6000 ? 'F' : t >= 5200 ? 'G' : t >= 3700 ? 'K' : 'M';
    const s = SPECTRAL.find((x) => x.cls === cls);
    res.replaceChildren(h('span', { class: 'swatch', style: { background: s.color } }), ` Spectral class ${cls}: ${s.colorName.toLowerCase()} (${s.teff}), typical mass ${s.mass}, lifetime ${s.life.toLowerCase()}.`, t < 2400 ? ' Below 2,400 K objects are brown dwarfs or later types (L, T, Y), not covered here.' : '');
  }
  function plot() {
    const c = canvas.getContext('2d'), W = canvas.width, H = canvas.height, L = 56, R = 16, T = 16, B = 44;
    c.clearRect(0, 0, W, H); c.fillStyle = '#050a1c'; c.fillRect(0, 0, W, H);
    const x = (t) => L + (W - L - R) * (1 - (Math.log10(t) - Math.log10(2500)) / (Math.log10(30000) - Math.log10(2500)));
    const y = (l) => T + (H - T - B) * (1 - (Math.log10(l) + 3) / 8.2);
    c.strokeStyle = 'rgba(160,190,255,0.15)'; c.fillStyle = '#95a0bf'; c.font = '11px Inter, sans-serif'; c.textAlign = 'right';
    const SUPL = { '-3': '10⁻³', '-1': '10⁻¹', 1: '10¹', 3: '10³', 5: '10⁵' };
    for (let e = -3; e <= 5; e += 2) { const yy = y(10 ** e); c.beginPath(); c.moveTo(L, yy); c.lineTo(W - R, yy); c.stroke(); c.fillText(SUPL[e], L - 6, yy + 4); }
    c.textAlign = 'center';
    for (const t of [3000, 5000, 7500, 10000, 20000]) { const xx = x(t); c.beginPath(); c.moveTo(xx, T); c.lineTo(xx, H - B); c.stroke(); c.fillText(t.toLocaleString('en-US'), xx, H - B + 16); }
    c.fillText('Surface temperature (K), hotter to the left', (W + L) / 2, H - 8);
    c.save(); c.translate(14, H / 2); c.rotate(-Math.PI / 2); c.fillText('Luminosity (Sun = 1)', 0, 0); c.restore();
    for (const [n, t, l, type] of HR_STARS) {
      const cls = t >= 30000 ? SPECTRAL[0] : t >= 10000 ? SPECTRAL[1] : t >= 7500 ? SPECTRAL[2] : t >= 6000 ? SPECTRAL[3] : t >= 5200 ? SPECTRAL[4] : t >= 3700 ? SPECTRAL[5] : SPECTRAL[6];
      const xx = x(t), yy = y(l); c.fillStyle = cls.color; c.beginPath(); c.arc(xx, yy, type === 'Supergiant' ? 8 : type === 'Giant' ? 6 : 4, 0, 7); c.fill();
      c.fillStyle = '#cfd6ea'; c.textAlign = 'left'; c.font = '11px Inter, sans-serif'; c.fillText(n, xx + 9, yy + 4);
    }
  }
  root.append(h('p', { class: 'lede-sm' }, 'Stars are sorted by surface temperature into classes O, B, A, F, G, K, M. Plotting temperature against luminosity gives the Hertzsprung–Russell diagram, where stars group by life stage.'),
    h('div', { class: 'table-wrap' }, h('table', { class: 'data' }, h('thead', h('tr', ['Class', 'Colour', 'Temperature', 'Typical mass', 'Luminosity', 'Main-sequence life', 'Examples', 'Share of stars'].map((t) => h('th', { scope: 'col' }, t)))),
      h('tbody', SPECTRAL.map((s) => h('tr', h('th', { scope: 'row' }, h('span', { class: 'swatch', style: { background: s.color } }), ' ' + s.cls), h('td', s.colorName), h('td', s.teff), h('td', s.mass), h('td', s.lum), h('td', s.life), h('td', s.example), h('td', s.share)))))),
    h('p', { class: 'muted small' }, 'Share is the approximate fraction of main-sequence stars. Mass and luminosity ranges are approximate.'),
    h('h4', 'Classify a temperature'), h('div', { class: 'toolbar' }, h('label', { class: 'sel' }, 'Temperature (K) ', teffI)), res,
    h('h4', 'Hertzsprung–Russell diagram'), canvas,
    h('p', { class: 'muted small' }, 'Examples use rounded literature values (Betelgeuse and Rigel are approximate; Betelgeuse is variable and its luminosity is uncertain). Giants and supergiants sit above the main sequence; white dwarfs sit below it.'),
    h('div', { class: 'table-wrap' }, h('table', { class: 'data' }, h('thead', h('tr', ['Star', 'Temperature (K)', 'Luminosity (L☉)', 'Type'].map((t) => h('th', { scope: 'col' }, t)))), h('tbody', HR_STARS.map(([n, t, l, ty, note]) => h('tr', h('td', n), h('td', t.toLocaleString('en-US')), h('td', fmtNum(l)), h('td', ty + (note ? ` · ${note}` : ''))))))),
    sourcesList(['simbad', 'esaGaia']));
  classify(); plot();
}

export function mount(root, { param } = {}) {
  const order = ['distance', 'planets', 'stellar', 'sky'];
  const t = tabs([
    { label: 'Distance calculator', build: distanceTab }, { label: 'Planet comparison', build: planetsTab },
    { label: 'Stellar classes', build: stellarTab }, { label: 'Observatory mode', build: (el) => mountSky(el) },
  ], { start: Math.max(0, order.indexOf(param)) });
  root.append(t.el);
  return () => t.destroy();
}
