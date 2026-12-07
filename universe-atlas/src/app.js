// App shell: routing, menu, global search, onboarding, back-to-position, graceful no-WebGL fallback.
// The heavy 3D scene (three.js) is loaded lazily and only when the device can run WebGL.
import './style.css';
import './views.css';
import { h, store, showModal, closeModal, toast } from './ui.js';
import { OBJECTS } from './content/objects.js';
import { EXOPLANETS } from './content/exoplanets.js';
import { MISSIONS } from './content/missions.js';
import { JOURNEYS } from './content/journeys.js';
import { setDetailContext, openObject } from './views/detail.js';
import * as journeysMod from './views/journeys.js';
const { journeyById, needs3D, playJourney } = journeysMod;
const openPlanet = (p) => import('./views/exoplanets.js').then((m) => m.openPlanet(p));

const $ = (s) => document.querySelector(s);
const SCALE_IDS = ['solar-system', 'milky-way', 'local-group'];

function detectGL() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch { return false; }
}
let hasGL = detectGL();
let atlas = null, atlasPromise = null, atlasFailed = false;
function loadAtlas() {
  if (!hasGL) return Promise.resolve(null);
  atlasPromise ||= import('./scene3d.js').then((m) => (atlas = m.api)).catch((e) => { console.error('3D scene failed to start', e); atlasFailed = true; hasGL = false; return null; });
  return atlasPromise;
}

// ------------------------------------------------------------------ views
const VIEWS = {
  journeys: { title: 'Cosmic Journeys', blurb: 'Seven guided tours with checkpoints, from the Solar System to the history of the universe.', icon: '➜', load: () => Promise.resolve(journeysMod) },
  scale: { title: 'Cosmic Scale Comparison', blurb: 'How big is big? Compare planets, stars, black holes, galaxies and clusters, with a log scale.', icon: '◐', load: () => import('./views/scale.js') },
  explorer: { title: 'Object Explorer', blurb: 'Search and filter a sourced database of planets, moons, stars, nebulae, galaxies and more.', icon: '⌕', load: () => import('./views/explorer.js') },
  exoplanets: { title: 'Exoplanet Discovery Lab', blurb: 'Confirmed, candidate and theoretical worlds, compared with Earth, with habitable-zone explanations.', icon: '◍', load: () => import('./views/exoplanets.js') },
  observatory: { title: 'Space Observatory', blurb: 'A computed sky chart for your location plus live NASA pictures, asteroid approaches and new discoveries.', icon: '✦', load: () => import('./views/observatory.js') },
  missions: { title: 'Mission Control', blurb: 'Voyager, Webb, Hubble, Parker, Perseverance, Curiosity and Artemis, with dated, verified status.', icon: '⌁', load: () => import('./views/missions.js') },
  time: { title: 'Cosmic Time Machine', blurb: 'Scrub from the Big Bang to today, with every epoch labelled observed, inferred or theoretical.', icon: '◔', load: () => import('./views/timemachine.js') },
  quiz: { title: 'Cosmic Quiz', blurb: 'Questions by topic and difficulty with explanations, badges and saved progress.', icon: '?', load: () => import('./views/quiz.js') },
  tools: { title: 'Tools', blurb: 'Distance calculator, planet comparison, stellar classification and Observatory mode.', icon: '⚙', load: () => import('./views/tools.js') },
  about: { title: 'About, Sources & Feedback', blurb: 'Rudra Labs, technology, scientific references, credits and how to send feedback.', icon: 'i', load: () => import('./views/about.js') },
};

// ------------------------------------------------------------------ position memory
const stack = [];
function markPosition() {
  if (!atlas) return;
  const s = atlas.getState(); stack.push(s); if (stack.length > 10) stack.shift();
  store.set('lastPos', s); updateBack();
}
function updateBack() { const b = $('#back-pos'); if (b) b.hidden = !(document.body.classList.contains('view-atlas') && stack.length); }
function backToPosition() {
  const s = stack.pop(); if (!s || !atlas) return;
  atlas.restoreState(s); store.set('lastPos', atlas.getState()); updateBack(); toast('Returned to your previous position.');
}

// ------------------------------------------------------------------ routing
let cleanup = null, stopJourney = null;
const view = $('#view'), jplayer = $('#jplayer');
const atlasMode = (on) => {
  document.body.classList.toggle('view-atlas', on); view.hidden = on;
  if (atlas) atlas.setActive(on);
  if (!on) { document.body.classList.remove('journey-mode'); jplayer.replaceChildren(); jplayer.hidden = true; }
  updateBack();
};
function teardown() { cleanup?.(); cleanup = null; stopJourney?.(); stopJourney = null; closeModal(); }
const goto = (hash) => { if (location.hash === hash) route(); else location.hash = hash; };
const parse = () => { const hs = location.hash.slice(1); if (SCALE_IDS.includes(hs)) return { name: 'atlas', scale: hs }; if (!hs.startsWith('/')) return { name: hs ? 'menu' : 'atlas' }; const [name, param] = hs.slice(1).split('/'); return { name: name || 'menu', param }; };

async function route() {
  teardown();
  const r = parse();
  if (r.name === 'atlas') {
    const a = await loadAtlas();
    if (!a) { r.name = 'menu'; r.noGL = true; if (location.hash && !location.hash.startsWith('#/')) history.replaceState(null, '', '#/menu'); }
    else { atlasMode(true); atlas.resize(); document.title = 'Universe Atlas · Rudra Labs'; return; }
  }
  if (r.name === 'journeys' && r.param) return runJourney(r.param);
  atlasMode(false);
  if (r.name === 'menu' || !VIEWS[r.name]) return renderMenu();
  const v = VIEWS[r.name];
  document.title = `${v.title} · Universe Atlas`;
  const body = h('div', { class: 'view-body' });
  view.replaceChildren(header(v.title, r.param ? `#/${r.name}` : null), body);
  body.append(h('p', { class: 'muted' }, 'Loading…'));
  try {
    const mod = await v.load();
    body.replaceChildren();
    const out = mod.mount(body, { param: r.param, goto, hasGL, replayTour: () => { goto('#/menu'); startTour(); } });
    if (typeof out === 'function') cleanup = out;
  } catch (e) { console.error(e); body.replaceChildren(h('p', { class: 'error' }, 'This section failed to load. Check your connection and reload the page.')); }
  view.scrollTop = 0; view.querySelector('h1')?.focus();
}
function header(title, backHash) {
  return h('header', { class: 'view-head' },
    h('button', { class: 'ghost-btn small', type: 'button', onclick: () => goto(backHash || '#/menu') }, backHash ? '‹ Back' : '‹ Menu'),
    h('h1', { tabindex: '-1' }, title),
    h('button', { class: 'ghost-btn small', type: 'button', onclick: () => goto(hasGL ? '#solar-system' : '#/menu'), hidden: !hasGL }, '3D Atlas'));
}

async function runJourney(id) {
  const j = journeyById(id);
  if (!j) return goto('#/journeys');
  document.title = `${j.title} · Universe Atlas`;
  const want3D = needs3D(j) && hasGL;
  if (want3D) {
    const a = await loadAtlas();
    if (a) {
      markPosition();
      const startState = stack[stack.length - 1];
      atlasMode(true); document.body.classList.add('journey-mode'); jplayer.hidden = false; atlas.resize();
      stopJourney = playJourney(jplayer, j, { atlas: a, exit: () => goto('#/journeys'), restart: () => route(), chooseAnother: () => goto('#/journeys'), backToStart: () => { if (startState) a.restoreState(startState); document.body.classList.remove('journey-mode'); jplayer.hidden = true; } });
      return;
    }
  }
  atlasMode(false);
  const stage = h('div', { class: 'jstage' });
  view.replaceChildren(header(j.title, '#/journeys'), h('div', { class: 'view-body' }, needs3D(j) ? h('p', { class: 'note-box' }, '3D graphics are unavailable here, so this tour is shown as cards.') : null, stage));
  stopJourney = playJourney(stage, j, { atlas: null, exit: () => goto('#/journeys'), restart: () => route(), chooseAnother: () => goto('#/journeys') });
}

function renderMenu() {
  document.title = 'Explore · Universe Atlas';
  const last = store.get('lastPos');
  const cards = [];
  cards.push(h('button', { class: 'card feature' + (hasGL ? '' : ' disabled'), type: 'button', disabled: !hasGL, onclick: () => goto('#solar-system') },
    h('span', { class: 'card-icon' }, '☉'), h('span', { class: 'card-title' }, '3D Atlas'), h('span', { class: 'card-sub' }, hasGL ? 'Fly from the Sun through the Milky Way to the Local Group. Planet positions follow today\'s sky.' : 'Needs WebGL, which this browser or device could not start. Everything else works.')));
  for (const [k, v] of Object.entries(VIEWS)) cards.push(h('button', { class: 'card feature', type: 'button', onclick: () => goto(`#/${k}`) }, h('span', { class: 'card-icon' }, v.icon), h('span', { class: 'card-title' }, v.title), h('span', { class: 'card-sub' }, v.blurb)));
  view.replaceChildren(
    h('header', { class: 'view-head menu-head' }, h('div', h('p', { class: 'eyebrow' }, 'Rudra Labs · Project 01'), h('h1', { tabindex: '-1' }, 'Universe Atlas'), h('p', { class: 'tagline' }, 'Explore Beyond What You Know.')),
      hasGL ? h('button', { class: 'ghost-btn small', type: 'button', onclick: () => goto('#solar-system') }, 'Open 3D Atlas') : null),
    h('div', { class: 'view-body' },
      !hasGL ? h('p', { class: 'note-box', role: 'status' }, atlasFailed ? '3D graphics failed to start on this device, so the 3D Atlas is switched off. All other features work normally.' : 'This browser or device cannot run WebGL, so the 3D Atlas is switched off. All other features work normally.') : null,
      last && hasGL ? h('button', { class: 'resume', type: 'button', onclick: async () => { await loadAtlas(); goto('#' + (last.scale || 'solar-system')); setTimeout(() => atlas?.restoreState(last), 150); } }, '↩ Resume where you left off in the 3D Atlas') : null,
      h('div', { class: 'cards' }, cards),
      h('p', { class: 'muted small foot' }, 'Universe Atlas · Developed by Rudra Labs · Facts from NASA, ESA and other cited sources; see About.')));
  view.scrollTop = 0; view.querySelector('h1')?.focus();
}
window.addEventListener('hashchange', route);

// ------------------------------------------------------------------ search
const INDEX = [
  ...OBJECTS.map((o) => ({ type: 'Object', label: o.name, sub: o.cls, text: `${o.name} ${o.cls} ${o.cat}`, run: () => (o.atlas && atlas && hasGL ? toAtlas(o.atlas) : openObject(o)), details: o.atlas ? () => openObject(o) : null })),
  ...EXOPLANETS.map((p) => ({ type: p.status === 'confirmed' ? 'Exoplanet' : p.status === 'candidate' ? 'Candidate' : 'Theoretical', label: p.name, sub: p.host, text: `${p.name} ${p.host} exoplanet`, run: () => openPlanet(p) })),
  ...MISSIONS.map((m) => ({ type: 'Mission', label: m.name, sub: m.agency, text: `${m.name} ${m.agency} mission`, run: () => goto(`#/missions/${m.id}`) })),
  ...JOURNEYS.map((j) => ({ type: 'Journey', label: j.title, sub: j.blurb, text: `${j.title} journey tour ${j.blurb}`, run: () => goto(`#/journeys/${j.id}`) })),
  ...Object.entries(VIEWS).map(([k, v]) => ({ type: 'Feature', label: v.title, sub: v.blurb, text: `${v.title} ${v.blurb}`, run: () => goto(`#/${k}`) })),
  { type: 'Tool', label: 'Distance calculator', sub: 'km, AU, light-years, parsecs', text: 'distance calculator km au light-year parsec', run: () => goto('#/tools/distance') },
  { type: 'Tool', label: 'Stellar classification', sub: 'Spectral classes and HR diagram', text: 'stellar classification spectral hr diagram', run: () => goto('#/tools/stellar') },
  { type: 'Tool', label: 'Observatory mode (sky chart)', sub: 'Computed sky for your location', text: 'observatory sky chart tonight planets moon phase', run: () => goto('#/tools/sky') },
  { type: 'Tool', label: 'Planet comparison', sub: 'Compare up to three planets', text: 'planet comparison weight gravity', run: () => goto('#/tools/planets') },
];
async function toAtlas(id) { teardown(); await loadAtlas(); if (!atlas) return; markPosition(); atlasMode(true); atlas.resize(); if (!SCALE_IDS.includes(location.hash.slice(1))) history.replaceState(null, '', '#' + (atlas.scale || 'solar-system')); atlas.goTo(id); }
setDetailContext({ openAtlas: (id) => toAtlas(id) });

(function initSearch() {
  const input = $('#search'), list = $('#search-results');
  let items = [], sel = -1;
  const close = () => { list.hidden = true; input.setAttribute('aria-expanded', 'false'); sel = -1; };
  function render() {
    const q = input.value.trim().toLowerCase();
    if (!q) { close(); return; }
    const words = q.split(/\s+/);
    items = INDEX.filter((i) => words.every((w) => i.text.toLowerCase().includes(w)))
      .sort((a, b) => (b.label.toLowerCase().startsWith(q) ? 1 : 0) - (a.label.toLowerCase().startsWith(q) ? 1 : 0)).slice(0, 8);
    list.replaceChildren(...(items.length ? items.map((it, n) => h('li', { role: 'option', id: `sr-${n}`, 'aria-selected': 'false', onmousedown: (e) => { e.preventDefault(); pick(n); } },
      h('span', { class: 'sr-type' }, it.type), h('span', { class: 'sr-label' }, it.label), h('span', { class: 'sr-sub' }, it.sub))) : [h('li', { class: 'sr-none', role: 'option', 'aria-selected': 'false' }, 'No matches. Try a planet, star, mission or topic.')]));
    list.hidden = false; input.setAttribute('aria-expanded', 'true'); sel = items.length ? 0 : -1; mark();
  }
  function mark() { [...list.children].forEach((li, n) => li.setAttribute('aria-selected', n === sel)); input.setAttribute('aria-activedescendant', sel >= 0 ? `sr-${sel}` : ''); }
  function pick(n) { const it = items[n]; if (!it) return; close(); input.value = ''; input.blur(); it.run(); }
  input.addEventListener('input', render);
  input.addEventListener('focus', render);
  input.addEventListener('blur', () => setTimeout(close, 120));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(items.length - 1, sel + 1); mark(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); mark(); }
    else if (e.key === 'Enter') { e.preventDefault(); pick(Math.max(sel, 0)); }
    else if (e.key === 'Escape') { input.value = ''; close(); input.blur(); }
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === '/' && !e.target.closest?.('input, textarea, select')) { e.preventDefault(); input.focus(); }
    else if (e.key === 'Escape' && !document.body.classList.contains('view-atlas') && !document.body.classList.contains('modal-open') && document.activeElement === document.body) {
      const r = parse(); if (r.param) goto(`#/${r.name}`); else if (r.name !== 'menu') goto('#/menu');
    }
  });
})();

// ------------------------------------------------------------------ onboarding
const TOUR = [
  ['Move around', 'Drag to rotate, scroll or pinch to zoom, and click any label to fly to it. Keys 1, 2 and 3 switch between the Solar System, Milky Way and Local Group.'],
  ['Explore more', 'The Explore button opens guided journeys, the object database, the exoplanet lab, live NASA feeds, missions, the time machine, a quiz and tools.'],
  ['Find anything', 'Press / or use the search box to jump to any planet, star, galaxy, mission or tool.'],
  ['Never get lost', 'After a jump or a tour, "Previous position" returns the camera to where you were. Your last position is also remembered for next time.'],
];
function startTour() {
  const root = $('#coach'); let n = 0;
  const done = () => { root.hidden = true; root.replaceChildren(); store.set('onboarded', true); };
  const draw = () => {
    const [t, x] = TOUR[n]; root.hidden = false;
    root.replaceChildren(h('div', { class: 'coach-card glass', role: 'dialog', 'aria-label': 'Quick tour' }, h('p', { class: 'muted small' }, `Quick tour · ${n + 1} of ${TOUR.length}`), h('h3', t), h('p', x),
      h('div', { class: 'jctl' }, h('button', { class: 'ghost-btn small', type: 'button', onclick: done }, 'Skip tour'), h('button', { class: 'primary-btn small', type: 'button', onclick: () => { n++; n < TOUR.length ? draw() : done(); } }, n < TOUR.length - 1 ? 'Next' : 'Got it'))));
    root.querySelector('.primary-btn').focus();
  };
  draw();
}

// ------------------------------------------------------------------ boot
$('#menu-btn').addEventListener('click', () => goto('#/menu'));
$('.brand').addEventListener('click', () => goto('#/menu'));
$('#back-pos').addEventListener('click', backToPosition);
$('#help-btn').addEventListener('click', () => $('#help').classList.toggle('open'));
$('#help').addEventListener('click', (e) => { if (e.target.id === 'help' || e.target.closest('[data-close]')) $('#help').classList.remove('open'); });

const intro = $('#intro');
function begin() {
  intro.classList.add('gone'); document.body.classList.add('started');
  atlas?.resetTimeToNow?.();
  if (!store.get('onboarded') && hasGL) setTimeout(startTour, 700);
  route();
}
$('#begin').addEventListener('click', begin);
if (location.hash.startsWith('#/')) { intro.classList.add('gone'); document.body.classList.add('started'); }
if (hasGL) loadAtlas().then((a) => { if (!a) { route(); } else { a.resize(); a.setActive(document.body.classList.contains('view-atlas') || !document.body.classList.contains('started')); } });
else { $('#gl-note').hidden = false; }
// Before "Begin" the 3D scene runs behind the intro; deep links to other views route immediately.
if (location.hash.startsWith('#/')) route(); else if (!hasGL) { /* menu shown on Begin */ } else { document.body.classList.add('view-atlas'); }
window.addEventListener('pagehide', () => { try { if (atlas) store.set('lastPos', atlas.getState()); } catch { /* ignore */ } });
