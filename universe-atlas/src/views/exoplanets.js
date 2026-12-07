import { h, badge, fmtNum, sourcesList, showModal, tabs } from '../ui.js';
import { EXOPLANETS, EARTH } from '../content/exoplanets.js';
import { habitableZone } from '../astro/ephemeris.js';
import { getExoCatalog } from '../live.js';

const sizeClass = (r) => (r == null ? 'Unknown size' : r < 1.25 ? 'Earth-size' : r < 2 ? 'Super-Earth' : r < 6 ? 'Neptune-size' : 'Jupiter-size');
const STATUS = { confirmed: ['Confirmed', 'ok'], candidate: ['Candidate · unconfirmed', 'warn'], theoretical: ['Theoretical / hypothetical', 'bad'] };
const HZ_RANGE = (T) => T >= 2600 && T <= 7200;

export function hzFor(p) {
  if (!p.hostTeff || !p.hostL || !p.a) return null;
  const z = habitableZone(p.hostL, p.hostTeff);
  const verdict = p.a < z.innerAU ? 'inside the inner edge' : p.a > z.outerAU ? 'beyond the outer edge' : 'within';
  return { ...z, verdict, inRange: HZ_RANGE(p.hostTeff) };
}
export const HZ_DISCLAIMER = 'The habitable zone is the range of distances where a planet with a suitable atmosphere and enough water could, in principle, keep liquid water on its surface. It is a calculation based on starlight alone. It does not mean a planet is habitable or has life: atmosphere, water, magnetic field, flares and tidal locking can all matter, and for most listed planets they are unknown.';

function orbitSVG(p) {
  const siblings = EXOPLANETS.filter((x) => x.host === p.host && x.a && x.status !== 'theoretical');
  if (!siblings.find((s) => s.id === p.id) && p.a) siblings.push(p);
  const hz = hzFor(p);
  const S = 360, C = S / 2, lo = Math.log10(0.005), hi = Math.log10(120);
  const R = (a) => 14 + (C - 24) * ((Math.log10(Math.max(a, 0.005)) - lo) / (hi - lo));
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${S} ${S}`); svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `Orbit diagram for ${p.host}, logarithmic distance scale`);
  const add = (tag, attrs, text) => { const e = document.createElementNS(ns, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); if (text) e.textContent = text; svg.append(e); return e; };
  if (hz && hz.inRange) {
    const ri = R(hz.innerAU), ro = R(hz.outerAU);
    add('path', { d: `M ${C - ro} ${C} a ${ro} ${ro} 0 1 0 ${2 * ro} 0 a ${ro} ${ro} 0 1 0 ${-2 * ro} 0 M ${C - ri} ${C} a ${ri} ${ri} 0 1 1 ${2 * ri} 0 a ${ri} ${ri} 0 1 1 ${-2 * ri} 0`, fill: 'rgba(111,240,192,0.16)', 'fill-rule': 'evenodd' });
  }
  add('circle', { cx: C, cy: C, r: R(1), fill: 'none', stroke: 'rgba(255,255,255,0.18)', 'stroke-dasharray': '3 4' });
  add('text', { x: C + 4, y: C - R(1) - 3, fill: '#95a0bf', 'font-size': 9 }, '1 AU (Earth)');
  add('circle', { cx: C, cy: C, r: 6, fill: '#ffc46b' });
  siblings.forEach((s, i) => {
    const r = R(s.a), ang = (i * 2.4 + 0.6);
    add('circle', { cx: C, cy: C, r, fill: 'none', stroke: s.id === p.id ? '#ffc46b' : 'rgba(127,178,255,0.35)' });
    add('circle', { cx: C + r * Math.cos(ang), cy: C + r * Math.sin(ang), r: s.id === p.id ? 5 : 3.5, fill: s.id === p.id ? '#ffc46b' : '#7fb2ff' });
    add('text', { x: C + r * Math.cos(ang) + 7, y: C + r * Math.sin(ang) + 3, fill: '#e9eefc', 'font-size': 10 }, s.name.replace(p.host + ' ', ''));
  });
  return svg;
}

const row = (label, value, note) => h('div', { class: 'stat' }, h('dt', label), h('dd', value, note ? h('small', { class: 'muted' }, ' ' + note) : null));
const cmp = (label, v, e, unit) => v == null ? null : h('div', { class: 'cmp' }, h('span', label), h('div', { class: 'cmp-bars' },
  h('div', { class: 'cmp-bar earth', style: { width: Math.max(2, 100 * e / Math.max(v, e)) + '%' } }, 'Earth'),
  h('div', { class: 'cmp-bar planet', style: { width: Math.max(2, 100 * v / Math.max(v, e)) + '%' } }, '')),
  h('span', { class: 'muted small' }, `${fmtNum(v)}${unit} (${fmtNum(v / e, 3)} × Earth)`));

export function planetCard(p) {
  const [stLabel, stKind] = STATUS[p.status];
  const hz = hzFor(p);
  const el = h('div', { class: 'detail' },
    h('p', { class: 'kind' }, p.status === 'confirmed' ? `${sizeClass(p.rE)} · ${p.method}` : p.method),
    h('h2', p.name),
    h('div', { class: 'badges' }, badge(stLabel, stKind), p.mMin ? badge('Minimum mass', 'warn') : null),
    h('p', p.note),
    h('dl', { class: 'stats' },
      row('Host', p.host), row('Discovered / proposed', String(p.year)),
      row('Distance from us', p.distLy ? `${fmtNum(p.distLy)} light-years` : 'Not applicable'),
      row('Radius', p.rE ? `${fmtNum(p.rE)} R⊕` : 'Not measured'),
      row('Mass', p.mE ? `${fmtNum(p.mE)} M⊕` : 'Not measured', p.mMin ? '(minimum)' : ''),
      row('Orbital period', p.P ? (p.P > 800 ? `${fmtNum(p.P / 365.25)} years` : `${fmtNum(p.P)} days`) : 'Unknown'),
      row('Orbit size (semi-major axis)', p.a ? `${fmtNum(p.a)} AU` : 'Unknown'),
      row('Equilibrium temperature', p.teq ? `${fmtNum(p.teq)} K` : 'Not given', p.teq ? '(model value, not a surface temperature)' : '')),
  );
  if (p.status === 'confirmed' || p.status === 'candidate') {
    const cmps = [cmp('Radius', p.rE, 1, ' R⊕'), cmp('Mass', p.mE, 1, ' M⊕'), cmp('Orbit', p.a, 1, ' AU'), cmp('Period', p.P, 365.25, ' d')].filter(Boolean);
    if (cmps.length) el.append(h('h4', 'Compared with Earth'), h('div', { class: 'cmps' }, cmps));
  }
  if (p.a) el.append(h('h4', 'System view'), h('div', { class: 'orbit' }, orbitSVG(p)), h('p', { class: 'muted small' }, 'Distances use a logarithmic scale. Orbit shapes are drawn circular; angular positions are arbitrary. Green band = habitable zone (Kopparapu et al. 2013), where calculated.'));
  if (hz) {
    el.append(h('h4', 'Habitable-zone position'),
      h('p', `The conservative habitable zone around ${p.host} spans about ${fmtNum(hz.innerAU)}–${fmtNum(hz.outerAU)} AU. This orbit (${fmtNum(p.a)} AU) lies ${hz.verdict} that range.`),
      !hz.inRange ? h('p', { class: 'muted small' }, 'The host star\'s temperature is outside the range (≈ 2,600–7,200 K) where the model is calibrated, so treat this as rough.') : null);
  } else if (p.a) el.append(h('p', { class: 'muted small' }, 'Habitable-zone position is not computed: the star\'s temperature or luminosity is missing, or the host is not a single star.'));
  el.append(h('p', { class: 'note-box' }, HZ_DISCLAIMER), sourcesList([...(p.refs || []), 'kopparapu']));
  return el;
}
export const openPlanet = (p) => showModal(planetCard(p), { title: p.name, wide: true });

function listView(root) {
  let status = 'all', method = 'all', size = 'all', hzOnly = false, q = '';
  const methods = ['all', ...new Set(EXOPLANETS.map((p) => p.method.split(' (')[0]))];
  const sel = (opts, on, label) => h('label', { class: 'sel' }, label, h('select', { onchange: (e) => on(e.target.value) }, opts.map(([v, t]) => h('option', { value: v }, t))));
  const list = h('div', { class: 'cards' }), count = h('p', { class: 'muted small', 'aria-live': 'polite' });
  function draw() {
    const rows = EXOPLANETS.filter((p) => (status === 'all' || p.status === status) && (method === 'all' || p.method.startsWith(method)) && (size === 'all' || sizeClass(p.rE) === size)
      && (!hzOnly || hzFor(p)?.verdict === 'within') && (!q || `${p.name} ${p.host}`.toLowerCase().includes(q)));
    count.textContent = `${rows.length} of ${EXOPLANETS.length} curated worlds shown`;
    list.replaceChildren(...(rows.length ? rows.map((p) => h('button', { class: 'card', type: 'button', onclick: () => openPlanet(p) },
      h('span', { class: 'card-kind' }, STATUS[p.status][0]), h('span', { class: 'card-title' }, p.name), h('span', { class: 'card-sub' }, `${p.distLy ? fmtNum(p.distLy) + ' ly · ' : ''}${sizeClass(p.rE)} · ${p.year}`))) : [h('p', { class: 'muted' }, 'No worlds match these filters.')]));
  }
  root.append(
    h('p', { class: 'lede-sm' }, 'Confirmed planets, unconfirmed candidates and purely theoretical worlds are kept strictly separate, and each card says which it is.'),
    h('div', { class: 'toolbar wrap' },
      h('input', { type: 'search', placeholder: 'Search planet or star…', 'aria-label': 'Search exoplanets', oninput: (e) => { q = e.target.value.toLowerCase(); draw(); } }),
      sel([['all', 'All'], ['confirmed', 'Confirmed'], ['candidate', 'Candidates'], ['theoretical', 'Theoretical']], (v) => { status = v; draw(); }, 'Status '),
      sel(methods.map((m) => [m, m === 'all' ? 'All' : m]), (v) => { method = v; draw(); }, 'Method '),
      sel([['all', 'All'], ['Earth-size', 'Earth-size'], ['Super-Earth', 'Super-Earth'], ['Neptune-size', 'Neptune-size'], ['Jupiter-size', 'Jupiter-size']], (v) => { size = v; draw(); }, 'Size '),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', onchange: (e) => { hzOnly = e.target.checked; draw(); } }), ' Orbit in habitable zone')),
    count, list);
  draw();
}

function hzTab(root) {
  let T = 5772, L = 1;
  const out = h('div', { class: 'note-box' });
  const rT = h('input', { type: 'range', min: 2600, max: 7200, step: 50, value: T, 'aria-label': 'Star temperature in kelvin' });
  const lg = h('input', { type: 'range', min: -4, max: 1, step: 0.05, value: 0, 'aria-label': 'Star luminosity, log10 of solar luminosities' });
  const tv = h('strong'), lv = h('strong');
  function upd() {
    T = +rT.value; L = 10 ** +lg.value;
    const z = habitableZone(L, T);
    tv.textContent = `${T} K`; lv.textContent = `${fmtNum(L, 3)} L☉`;
    out.replaceChildren(h('p', `Conservative habitable zone: ${fmtNum(z.innerAU)} to ${fmtNum(z.outerAU)} AU from the star.`),
      h('p', { class: 'muted small' }, 'Inner edge: runaway-greenhouse limit. Outer edge: maximum-greenhouse limit (Kopparapu et al. 2013). A real star\'s temperature and luminosity are linked; choose them to match an actual star for meaningful results (the Sun: 5,772 K, 1 L☉ gives ≈ 0.95–1.68 AU).'));
  }
  rT.addEventListener('input', upd); lg.addEventListener('input', upd);
  root.append(h('p', { class: 'lede-sm' }, HZ_DISCLAIMER),
    h('div', { class: 'sliders' }, h('label', 'Star temperature ', tv, rT), h('label', 'Star luminosity ', lv, lg)), out, sourcesList(['kopparapu']));
  upd();
}

function archiveTab(root) {
  const status = h('p', { class: 'muted' }, 'Load the full NASA Exoplanet Archive confirmed-planet catalogue (several thousand rows). This is a live request to NASA; if it fails, the curated list above still works.');
  const body = h('div');
  const btn = h('button', { class: 'primary-btn small', type: 'button', onclick: load }, 'Load live catalogue');
  root.append(status, btn, body);
  async function load() {
    btn.disabled = true; btn.textContent = 'Loading…';
    const r = await getExoCatalog();
    if (!r.ok) { btn.disabled = false; btn.textContent = 'Try again'; status.textContent = `The NASA Exoplanet Archive could not be reached from this browser (${r.error}). Its public service may not allow direct browser requests, so no live table is shown and nothing is substituted. The curated, sourced lists above are unaffected; the full catalogue is at exoplanetarchive.ipac.caltech.edu.`; return; }
    btn.remove();
    status.textContent = `${r.data.length.toLocaleString()} confirmed planets · fetched ${r.fetchedAt.toUTCString()} · Source: ${r.source}`;
    table(body, r.data);
  }
}
function table(root, data) {
  let q = '', sortKey = 'year', dir = -1, page = 0, size = 'all', method = 'all';
  const PAGE = 25;
  const cols = [['name', 'Planet'], ['host', 'Host'], ['year', 'Year'], ['method', 'Method'], ['distLy', 'Distance (ly)'], ['rE', 'Radius (R⊕)'], ['mE', 'Mass (M⊕)'], ['P', 'Period (d)'], ['a', 'a (AU)']];
  const methods = ['all', ...[...new Set(data.map((p) => p.method).filter(Boolean))].sort()];
  const tb = h('tbody'), info = h('p', { class: 'muted small', 'aria-live': 'polite' }), pager = h('div', { class: 'pager' });
  const head = h('tr', cols.map(([k, t]) => h('th', { scope: 'col' }, h('button', { type: 'button', onclick: () => { dir = sortKey === k ? -dir : 1; sortKey = k; page = 0; draw(); } }, t))));
  function draw() {
    let rows = data.filter((p) => (!q || `${p.name} ${p.host}`.toLowerCase().includes(q)) && (method === 'all' || p.method === method) && (size === 'all' || sizeClass(p.rE) === size));
    rows.sort((a, b) => { const x = a[sortKey], y = b[sortKey]; if (x == null) return 1; if (y == null) return -1; return (x > y ? 1 : x < y ? -1 : 0) * dir; });
    const pages = Math.max(1, Math.ceil(rows.length / PAGE)); page = Math.min(page, pages - 1);
    info.textContent = `${rows.length.toLocaleString()} planets · page ${page + 1} of ${pages}`;
    tb.replaceChildren(...rows.slice(page * PAGE, (page + 1) * PAGE).map((p) => h('tr', { tabindex: 0, onclick: () => openPlanet(archivePlanet(p)), onkeydown: (e) => { if (e.key === 'Enter') openPlanet(archivePlanet(p)); } },
      h('td', p.name), h('td', p.host), h('td', p.year ?? '—'), h('td', p.method ?? '—'), h('td', p.distLy ? fmtNum(p.distLy) : '—'), h('td', p.rE ? fmtNum(p.rE) : '—'), h('td', p.mE ? fmtNum(p.mE) : '—'), h('td', p.P ? fmtNum(p.P) : '—'), h('td', p.a ? fmtNum(p.a) : '—'))));
    pager.replaceChildren(h('button', { class: 'ghost-btn small', type: 'button', disabled: page === 0, onclick: () => { page--; draw(); } }, '‹ Prev'), h('button', { class: 'ghost-btn small', type: 'button', disabled: page >= pages - 1, onclick: () => { page++; draw(); } }, 'Next ›'));
  }
  root.append(h('div', { class: 'toolbar wrap' }, h('input', { type: 'search', placeholder: 'Search planet or host…', 'aria-label': 'Search catalogue', oninput: (e) => { q = e.target.value.toLowerCase(); page = 0; draw(); } }),
    h('label', { class: 'sel' }, 'Method ', h('select', { onchange: (e) => { method = e.target.value; page = 0; draw(); } }, methods.map((m) => h('option', { value: m }, m === 'all' ? 'All' : m)))),
    h('label', { class: 'sel' }, 'Size ', h('select', { onchange: (e) => { size = e.target.value; page = 0; draw(); } }, ['all', 'Earth-size', 'Super-Earth', 'Neptune-size', 'Jupiter-size'].map((m) => h('option', { value: m }, m === 'all' ? 'All' : m))))),
    info, h('div', { class: 'table-wrap' }, h('table', { class: 'data' }, h('thead', head), tb)), pager, sourcesList(['exoArchive']));
  draw();
}
const archivePlanet = (p) => ({ ...p, id: 'arc-' + p.name, note: `Confirmed planet from the NASA Exoplanet Archive (composite parameters). ${p.facility ? 'Discovery facility: ' + p.facility + '. ' : ''}Values are the archive's defaults at fetch time; some may be missing or model-derived.`, mMin: false, refs: ['exoArchive'] });

export function mount(root) {
  const t = tabs([
    { label: 'Curated worlds', build: listView },
    { label: 'Habitable-zone explainer', build: hzTab },
    { label: 'Live archive', build: archiveTab },
  ]);
  root.append(t.el);
  return () => t.destroy();
}
