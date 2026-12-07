import './style.css';
import { createGlobe } from './globe.js';
import {
  satrecFromOMM, propagateAt, orbitalSummary, epochAgeDays, launchIdOf, predictPasses,
  compass, orbitRing, groundTrack, sunDirectionEcf, groupLaunches, lookAngles,
} from './lib/orbit.js';
import { CATEGORIES, CATEGORY_INDEX, categorize, LAUNCH_SITES, OWNERS } from './lib/categories.js';
import { CITIES } from './lib/cities.js';
import { renderMarkdown } from './lib/markdown.js';
import { store } from './lib/store.js';

const $ = (id) => document.getElementById(id);
const fmt = new Intl.NumberFormat('en-IN');
const DEBRIS_GROUPS = ['fengyun-1c-debris', 'iridium-33-debris', 'cosmos-2251-debris'];

// ---------------------------------------------------------------- state
const state = {
  objects: [],          // { omm, norad, name, cat, owner, orbit, launch, satrec? }
  byNorad: new Map(),
  satcat: new Map(),    // norad -> SATCAT record
  visibleCats: new Set(CATEGORIES.filter((c) => c.id !== 'debris').map((c) => c.id)),
  orbitFilter: 'ALL',
  selected: -1,
  follow: false,
  highlight: null,      // Set of indices (launch highlight)
  launches: null,
  activeLaunch: null,
  observer: store.get('observer'),
  debrisLoaded: false,
  dataFetchedAt: null,
};

// ---------------------------------------------------------------- clock
const clock = {
  base: Date.now(), realBase: performance.now(), speed: 1, paused: false,
  now() { return this.paused ? this.base : this.base + (performance.now() - this.realBase) * this.speed; },
  set({ time = this.now(), speed = this.speed, paused = this.paused }) {
    this.base = time; this.realBase = performance.now(); this.speed = speed; this.paused = paused; frames.reset();
  },
};

// ---------------------------------------------------------------- globe + worker
const globe = createGlobe($('globe'));
const worker = new Worker(new URL('./propagator.worker.js', import.meta.url), { type: 'module' });

const frames = {
  tA: 0, tB: 0, pending: false, have: 0, gen: 0,
  reset() { this.have = 0; this.gen++; },
  request() {
    if (this.pending || !state.objects.length) return;
    const sim = clock.now();
    const step = clock.paused ? 0 : Math.max(500, clock.speed * 500);
    const t = this.have === 0 ? sim : Math.max(this.tB, sim) + step;
    this.pending = true;
    worker.postMessage({ type: 'tick', time: t, id: this.gen });
  },
};
worker.onmessage = (e) => {
  const m = e.data;
  if (m.type === 'loaded') { frames.reset(); frames.pending = false; frames.request(); return; }
  if (m.type === 'positions') {
    frames.pending = false;
    if (m.id !== frames.gen) { frames.request(); return; }
    const first = frames.have === 0;
    globe.pushFrame(m.buffer, first);
    frames.tA = first ? m.time : frames.tB;
    frames.tB = m.time;
    frames.have++;
  }
};

function loadWorker() {
  worker.postMessage({ type: 'load', objects: state.objects.map((o) => o.omm) });
  applyStyle(true);
}

// ---------------------------------------------------------------- data
async function getJSON(url, { retries = 3 } = {}) {
  for (let i = 0; ; i++) {
    const r = await fetch(url);
    if (r.ok) return { data: await r.json(), fetchedAt: r.headers.get('x-orbitwatch-fetched-at') };
    if (i >= retries || (r.status !== 503 && r.status !== 409)) {
      let msg = `Request failed (${r.status})`;
      try { msg = (await r.json()).error || msg; } catch { /* keep */ }
      throw new Error(msg);
    }
    await new Promise((res) => setTimeout(res, 2500 * (i + 1)));
  }
}

function addObjects(list, extra = {}) {
  let added = 0;
  for (const omm of list) {
    const norad = Number(omm.NORAD_CAT_ID);
    if (!norad || state.byNorad.has(norad)) continue;
    const o = { omm: extra.debris ? { ...omm, __debris: true } : omm, norad, name: omm.OBJECT_NAME, launch: launchIdOf(omm.OBJECT_ID) };
    try { o.orbit = orbitalSummary(omm).orbitClass; } catch { o.orbit = 'LEO'; }
    o.owner = state.satcat.get(norad)?.OWNER;
    o.cat = categorize(o.omm, o.owner);
    state.byNorad.set(norad, state.objects.length);
    state.objects.push(o);
    added++;
  }
  return added;
}

function applySatcat(records) {
  for (const r of records) state.satcat.set(Number(r.NORAD_CAT_ID), r);
  for (const o of state.objects) { o.owner = state.satcat.get(o.norad)?.OWNER; o.cat = categorize(o.omm, o.owner); }
  applyStyle(false);
  renderLayers();
}

function hexToRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }
const CAT_RGB = CATEGORIES.map((c) => hexToRgb(c.color));
const CAT_SIZE = { stations: 2.4, india: 1.6, starlink: 0.85, debris: 0.75 };

function applyStyle(rebuild) {
  const n = state.objects.length;
  const colors = new Float32Array(n * 3); const sizes = new Float32Array(n);
  state.objects.forEach((o, i) => { colors.set(CAT_RGB[CATEGORY_INDEX[o.cat]], i * 3); sizes[i] = CAT_SIZE[o.cat] ?? 1.1; });
  if (rebuild) globe.setObjects(colors, sizes); else globe.updateStyle(colors, sizes);
  applyVisibility();
}

function applyVisibility() {
  const vis = new Uint8Array(state.objects.length);
  state.objects.forEach((o, i) => {
    vis[i] = (state.visibleCats.has(o.cat) && (state.orbitFilter === 'ALL' || o.orbit === state.orbitFilter)) || i === state.selected || state.highlight?.has(i) ? 1 : 0;
  });
  globe.setVisibility(vis, state.highlight);
  updateLive();
}

async function boot() {
  renderLayers();
  renderCities();
  try {
    const gp = await getJSON('/api/gp/active');
    state.dataFetchedAt = gp.fetchedAt;
    addObjects(gp.data);
    loadWorker();
    renderLayers();
  } catch (e) {
    $('liveStatus').textContent = `Couldn't load orbit data: ${e.message}`;
    return;
  }
  // owners (for the India layer and details) — not blocking
  getJSON('/api/satcat/active').then((r) => applySatcat(r.data)).catch(() => toast('Owner data is unavailable right now; India layer uses names only.'));
  await handleDeepLink();
}

async function ensureDebris() {
  if (state.debrisLoaded) return;
  state.debrisLoaded = true;
  toast('Loading debris fields…');
  const results = await Promise.allSettled(DEBRIS_GROUPS.map((g) => getJSON(`/api/gp/${g}`)));
  let added = 0;
  for (const r of results) if (r.status === 'fulfilled') added += addObjects(r.value.data, { debris: true });
  if (!added) { state.debrisLoaded = false; toast("Debris data couldn't be loaded. Try again shortly."); return; }
  const sel = state.selected >= 0 ? state.objects[state.selected].norad : null;
  loadWorker();
  if (sel) state.selected = state.byNorad.get(sel);
  renderLayers();
  toast(`${fmt.format(added)} debris fragments added`);
}

async function ensureObject(norad) {
  if (state.byNorad.has(norad)) return state.byNorad.get(norad);
  const { data } = await getJSON(`/api/object/${norad}`, { retries: 1 });
  if (data.satcat) state.satcat.set(norad, data.satcat);
  if (!data.gp) throw new Error('No current orbit data for this object');
  const isDebris = data.satcat?.OBJECT_TYPE === 'DEB';
  addObjects([data.gp], { debris: isDebris });
  if (isDebris) state.visibleCats.add('debris');
  loadWorker();
  renderLayers();
  return state.byNorad.get(norad);
}

// ---------------------------------------------------------------- live status / clock UI
function updateLive() {
  let shown = 0;
  const size = state.objects.length;
  const vis = state.visibleCats; const of = state.orbitFilter;
  for (let i = 0; i < size; i++) { const o = state.objects[i]; if (vis.has(o.cat) && (of === 'ALL' || o.orbit === of)) shown++; }
  const age = state.dataFetchedAt ? Math.round((Date.now() - Date.parse(state.dataFetchedAt)) / 60000) : null;
  $('liveStatus').innerHTML = `<strong>${fmt.format(shown)}</strong> objects on the globe${age != null ? ` · data refreshed ${age < 1 ? 'just now' : `${age} min ago`}` : ''}`;
}

const timeFmt = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'medium' });
function tickClockUI() {
  const t = clock.now();
  $('simTime').textContent = timeFmt.format(new Date(t));
  $('nowBtn').hidden = Math.abs(t - Date.now()) < 5000 && clock.speed === 1 && !clock.paused;
}

$('playBtn').addEventListener('click', () => {
  const paused = !clock.paused;
  clock.set({ paused });
  $('playBtn').textContent = paused ? '▶' : '❚❚';
  $('playBtn').setAttribute('aria-label', paused ? 'Play' : 'Pause');
});
$('speeds').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-speed]'); if (!b) return;
  clock.set({ speed: Number(b.dataset.speed) });
  for (const x of $('speeds').children) x.setAttribute('aria-checked', String(x === b));
});
$('nowBtn').addEventListener('click', () => {
  clock.set({ time: Date.now(), speed: 1, paused: false });
  $('playBtn').textContent = '❚❚';
  for (const x of $('speeds').children) x.setAttribute('aria-checked', String(x.dataset.speed === '1'));
});

// ---------------------------------------------------------------- layers
function renderLayers() {
  const counts = Object.fromEntries(CATEGORIES.map((c) => [c.id, 0]));
  for (const o of state.objects) counts[o.cat]++;
  $('layers').innerHTML = CATEGORIES.map((c) => `
    <li><label>
      <input type="checkbox" data-cat="${c.id}" ${state.visibleCats.has(c.id) ? 'checked' : ''}>
      <span class="swatch" style="color:${c.color}"></span>
      <span>${c.label}</span>
      <span class="n">${c.id === 'debris' && !state.debrisLoaded ? 'off' : fmt.format(counts[c.id])}</span>
    </label></li>`).join('');
}
$('layers').addEventListener('change', async (e) => {
  const cat = e.target.dataset.cat; if (!cat) return;
  if (e.target.checked) state.visibleCats.add(cat); else state.visibleCats.delete(cat);
  if (cat === 'debris' && e.target.checked) await ensureDebris();
  applyVisibility();
});
$('orbitFilter').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-orbit]'); if (!b) return;
  state.orbitFilter = b.dataset.orbit;
  for (const x of $('orbitFilter').children) x.setAttribute('aria-checked', String(x === b));
  applyVisibility();
});

// ---------------------------------------------------------------- search
let results = []; let activeResult = -1;
$('search').addEventListener('input', () => {
  const q = $('search').value.trim().toUpperCase();
  if (q.length < 2 && !/^\d+$/.test(q)) { $('results').hidden = true; return; }
  const num = /^\d+$/.test(q) ? Number(q) : null;
  results = [];
  for (let i = 0; i < state.objects.length && results.length < 12; i++) {
    const o = state.objects[i];
    if ((num && String(o.norad).startsWith(q)) || o.name.toUpperCase().includes(q)) results.push(i);
  }
  if (!results.length && num) results = [-num]; // offer a lookup for objects not on the globe
  activeResult = 0;
  renderResults();
});
function renderResults() {
  const ul = $('results');
  if (!results.length) { ul.innerHTML = '<li aria-disabled="true">No matches on the globe</li>'; ul.hidden = false; return; }
  ul.innerHTML = results.map((i, k) => {
    if (i < 0) return `<li role="option" data-k="${k}" aria-selected="${k === activeResult}">Look up NORAD ${-i}<small>catalog</small></li>`;
    const o = state.objects[i];
    return `<li role="option" data-k="${k}" aria-selected="${k === activeResult}"><span>${escapeHtml(o.name)}</span><small>${o.norad}</small></li>`;
  }).join('');
  ul.hidden = false;
}
$('search').addEventListener('keydown', (e) => {
  if ($('results').hidden) return;
  if (e.key === 'ArrowDown') { activeResult = Math.min(results.length - 1, activeResult + 1); renderResults(); e.preventDefault(); }
  if (e.key === 'ArrowUp') { activeResult = Math.max(0, activeResult - 1); renderResults(); e.preventDefault(); }
  if (e.key === 'Enter' && results.length) { chooseResult(activeResult); e.preventDefault(); }
  if (e.key === 'Escape') { $('results').hidden = true; }
});
$('results').addEventListener('click', (e) => { const li = e.target.closest('li[data-k]'); if (li) chooseResult(Number(li.dataset.k)); });
async function chooseResult(k) {
  const i = results[k];
  $('results').hidden = true;
  $('search').value = '';
  try { select(i < 0 ? await ensureObject(-i) : i, { fly: true }); } catch (err) { toast(err.message); }
}

// ---------------------------------------------------------------- selection + detail
function select(i, { fly = false } = {}) {
  state.selected = i;
  if (i < 0 || i == null) {
    globe.select(-1); $('detail').hidden = true; state.follow = false;
    setUrl({ sat: null });
    applyVisibility();
    return;
  }
  const o = state.objects[i];
  o.satrec ||= satrecFromOMM(o.omm);
  o.summary ||= orbitalSummary(o.omm);
  $('timeline').hidden = true;
  $('detail').hidden = false;
  $('dName').textContent = o.name;
  const sc = state.satcat.get(o.norad);
  $('dIds').textContent = [`NORAD ${o.norad}`, o.omm.OBJECT_ID && `COSPAR ${o.omm.OBJECT_ID}`, sc?.OWNER && (OWNERS[sc.OWNER] || sc.OWNER)].filter(Boolean).join('  ·  ');
  drawOrbit(o);
  renderOrbitTab(o);
  showTab('tNow');
  updateDetail();
  $('passList').innerHTML = ''; o.passes = null;
  setUrl({ sat: o.norad, launch: null });
  applyVisibility();
  if (fly) {
    const p = propagateAt(o.satrec, new Date(clock.now()));
    if (p) globe.flyTo(p.lat, p.lon, Math.max(3.2, 1 + (p.alt / 6371) * 1.6 + 2.2));
  }
  $('chatCtx').textContent = `AI analyst · talking about ${o.name}`;
}

function drawOrbit(o) {
  const t = new Date(clock.now());
  const ring = orbitRing(o.satrec, t, o.summary.periodMin);
  const track = o.summary.orbitClass === 'LEO' || o.summary.orbitClass === 'MEO' ? groundTrack(o.satrec, t, o.summary.periodMin) : [];
  globe.select(state.selected, ring, track);
  o.drawnAt = t.getTime();
}

function readoutHTML(rows) {
  return rows.map(([k, v, cls]) => `<div class="${cls || ''}"><dt>${k}</dt><dd class="${cls === 'wide big' || cls === 'big' ? 'big' : ''}">${v}</dd></div>`).join('');
}

function updateDetail() {
  if (state.selected < 0) return;
  const o = state.objects[state.selected];
  const t = new Date(clock.now());
  const p = propagateAt(o.satrec, t);
  if (!p) { $('dNow').innerHTML = '<div class="wide"><dt>Position</dt><dd>Unavailable — this element set can no longer be propagated (object may have decayed).</dd></div>'; return; }
  const rows = [
    ['Altitude', `${fmt.format(Math.round(p.alt))} <small>km</small>`, 'big'],
    ['Speed', `${p.speed.toFixed(2)} <small>km/s</small>`, 'big'],
    ['Latitude', `${Math.abs(p.lat).toFixed(2)}° ${p.lat >= 0 ? 'N' : 'S'}`],
    ['Longitude', `${Math.abs(p.lon).toFixed(2)}° ${p.lon >= 0 ? 'E' : 'W'}`],
  ];
  if (state.observer) {
    const la = lookAngles(o.satrec, state.observer, t);
    if (la) rows.push(['From ' + state.observer.name, la.el > 0 ? `${la.el.toFixed(0)}° up, ${compass(la.az)}` : 'Below your horizon', 'wide']);
  }
  $('dNow').innerHTML = readoutHTML(rows);
  if (state.follow) globe.flyTo(p.lat, p.lon); // continuous follow (no animation when already close)
  if (Math.abs(t.getTime() - (o.drawnAt || 0)) > Math.max(20000, clock.speed * 2000)) drawOrbit(o);
}

function renderOrbitTab(o) {
  const s = o.summary; const sc = state.satcat.get(o.norad);
  const rows = [
    ['Orbit type', { LEO: 'Low Earth orbit', MEO: 'Medium Earth orbit', GEO: 'Geostationary', HEO: 'Highly elliptical' }[s.orbitClass], 'wide'],
    ['Period', `${s.periodMin.toFixed(1)} <small>min</small>`],
    ['Inclination', `${s.inclination.toFixed(2)}°`],
    ['Perigee', `${fmt.format(Math.round(s.perigeeKm))} <small>km</small>`],
    ['Apogee', `${fmt.format(Math.round(s.apogeeKm))} <small>km</small>`],
    ['Eccentricity', s.eccentricity.toFixed(5)],
    ['Orbits per day', Number(o.omm.MEAN_MOTION).toFixed(3)],
  ];
  if (sc) {
    if (sc.LAUNCH_DATE) rows.push(['Launched', sc.LAUNCH_DATE]);
    if (sc.OBJECT_TYPE) rows.push(['Object type', { PAY: 'Payload', 'R/B': 'Rocket body', DEB: 'Debris', UNK: 'Unknown' }[sc.OBJECT_TYPE] || sc.OBJECT_TYPE]);
    if (sc.LAUNCH_SITE) rows.push(['Launch site', escapeHtml(LAUNCH_SITES[sc.LAUNCH_SITE] || sc.LAUNCH_SITE), 'wide']);
    if (sc.OWNER) rows.push(['Owner', escapeHtml(OWNERS[sc.OWNER] || sc.OWNER), 'wide']);
  }
  $('dOrbit').innerHTML = readoutHTML(rows);
  const age = epochAgeDays(o.omm);
  $('epochHint').textContent = `Element set epoch ${o.omm.EPOCH} UTC (${age.toFixed(1)} days old). Positions are SGP4 estimates; accuracy drops as the element set ages${age > 14 ? ' — this one is old, so treat positions as approximate' : ''}.`;
}

function showTab(id) {
  for (const t of ['tNow', 'tPasses', 'tAbout']) {
    const on = t === id;
    $(t).setAttribute('aria-selected', String(on));
    $($(t).getAttribute('aria-controls')).hidden = !on;
  }
  if (id === 'tPasses') renderPasses();
}
for (const t of ['tNow', 'tPasses', 'tAbout']) $(t).addEventListener('click', () => showTab(t));
$('closeDetail').addEventListener('click', () => select(-1));
$('followBtn').addEventListener('click', () => {
  state.follow = !state.follow;
  $('followBtn').setAttribute('aria-pressed', String(state.follow));
  $('followBtn').textContent = state.follow ? 'Following' : 'Follow';
});
$('shareBtn').addEventListener('click', () => {
  const o = state.objects[state.selected];
  copy(`${location.origin}/s/${o.norad}`, 'Share link copied');
});
$('askAbout').addEventListener('click', () => {
  openChat();
  $('ask').value = `Tell me about ${state.objects[state.selected].name}: what it does and where it is right now.`;
  $('ask').focus();
});

function renderPasses() {
  if (state.selected < 0) return;
  const o = state.objects[state.selected];
  if (!state.observer) {
    $('passHint').innerHTML = 'Set your location to see when this object passes over you. <button class="btn small" id="passLoc">Set my location</button>';
    $('passLoc').addEventListener('click', openLocation);
    $('passList').innerHTML = '';
    return;
  }
  if (!o.passes || o.passesFor !== state.observer.name) {
    $('passHint').textContent = 'Calculating…';
    setTimeout(() => {
      o.passes = predictPasses(o.satrec, state.observer, { start: new Date(clock.now()), hours: 72 });
      o.passesFor = state.observer.name;
      renderPasses();
    }, 10);
    return;
  }
  const dfmt = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  if (!o.passes.length) {
    const la = lookAngles(o.satrec, state.observer, new Date(clock.now()));
    $('passHint').textContent = la && la.el > 10
      ? `${o.name} stays above your horizon from ${state.observer.name} (about ${la.el.toFixed(0)}° up, toward ${compass(la.az)}) — typical for a geostationary satellite.`
      : `No passes above 10° over ${state.observer.name} in the next 3 days.`;
    $('passList').innerHTML = '';
    return;
  }
  const vis = o.passes.filter((p) => p.visible).length;
  $('passHint').textContent = `Next 3 days from ${state.observer.name}, above 10° elevation. ${vis ? `${vis} can be seen with the naked eye (marked “visible”: sunlit object, dark sky).` : 'None happen in a dark sky with the object sunlit, so they won’t be visible to the eye.'}`;
  $('passList').innerHTML = o.passes.map((p) => `
    <li>
      <span class="when">${dfmt.format(p.rise)}</span>
      <span class="el">${p.maxEl.toFixed(0)}° max</span>
      <span class="meta">${compass(p.riseAz)} → ${compass(p.setAz)} · ${Math.round(p.durationSec / 60)} min${p.visible ? ' · <span class="vis">visible</span>' : ''}</span>
    </li>`).join('');
}

// ---------------------------------------------------------------- location
function renderCities() {
  $('city').innerHTML = '<option value="">Choose a city</option>' + CITIES.map((c, i) => `<option value="${i}">${c.name}</option>`).join('');
}
function openLocation() { $('locDialog').showModal(); }
$('openLocation').addEventListener('click', openLocation);
$('saveCity').addEventListener('click', () => {
  const i = $('city').value; if (i === '') return;
  setObserver({ ...CITIES[Number(i)] });
});
$('useGps').addEventListener('click', () => {
  if (!navigator.geolocation) { toast('Location is not available in this browser.'); return; }
  $('useGps').disabled = true;
  navigator.geolocation.getCurrentPosition((pos) => {
    $('useGps').disabled = false;
    setObserver({ name: 'your location', lat: +pos.coords.latitude.toFixed(3), lon: +pos.coords.longitude.toFixed(3), altM: pos.coords.altitude || 0 });
    $('locDialog').close();
  }, () => { $('useGps').disabled = false; toast('Location permission was denied. Pick a city instead.'); }, { timeout: 10000 });
});
function setObserver(obs) {
  state.observer = obs;
  store.set('observer', obs);
  globe.setObserver(obs.lat, obs.lon);
  $('openLocation').textContent = `Location: ${obs.name}`;
  toast(`Passes will be predicted for ${obs.name}`);
  if (state.selected >= 0) { state.objects[state.selected].passes = null; if ($('tPasses').getAttribute('aria-selected') === 'true') renderPasses(); }
}
if (state.observer) { globe.setObserver(state.observer.lat, state.observer.lon); $('openLocation').textContent = `Location: ${state.observer.name}`; }

// ---------------------------------------------------------------- launch timeline
async function openTimeline(focusId) {
  $('detail').hidden = true;
  $('timeline').hidden = false;
  if (!state.launches) {
    try {
      const [sc, gp] = await Promise.all([getJSON('/api/satcat/last-30-days'), getJSON('/api/gp/last-30-days')]);
      for (const r of sc.data) state.satcat.set(Number(r.NORAD_CAT_ID), r);
      if (addObjects(gp.data)) loadWorker();
      state.launches = groupLaunches(sc.data);
      renderLayers();
    } catch (e) {
      $('tlList').innerHTML = `<li class="hint">Couldn't load launches: ${escapeHtml(e.message)}</li>`;
      return;
    }
  }
  renderTimeline();
  if (focusId) {
    const L = state.launches.find((l) => l.id === focusId);
    if (L) focusLaunch(L);
    else focusLaunch({ id: focusId, name: `Launch ${focusId}`, objects: state.objects.filter((o) => o.launch === focusId).map((o) => ({ norad: o.norad })) });
  }
}
function renderTimeline() {
  if (!state.launches.length) { $('tlList').innerHTML = '<li class="hint">No launches were catalogued in the last 30 days.</li>'; return; }
  const byDay = new Map();
  for (const L of state.launches) { if (!byDay.has(L.date)) byDay.set(L.date, []); byDay.get(L.date).push(L); }
  const dfmt = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'long' });
  $('tlList').innerHTML = [...byDay].map(([date, list]) => `
    <li class="day"><span class="date">${date ? dfmt.format(new Date(`${date}T00:00:00Z`)) : 'Date unknown'}</span>
      ${list.map((L) => `
        <button class="launch" data-id="${L.id}" aria-pressed="${state.activeLaunch === L.id}">
          <span class="lname">${escapeHtml(L.name)}</span>
          <span class="lmeta">${escapeHtml(LAUNCH_SITES[L.site] || L.site || 'Unknown site')}</span>
          <span class="lmeta">${L.payloads} payload${L.payloads === 1 ? '' : 's'}, ${L.objects.length} object${L.objects.length === 1 ? '' : 's'} · ${escapeHtml(L.owners.map((x) => OWNERS[x] || x).join(', '))} · ${L.id}</span>
        </button>
        ${state.activeLaunch === L.id ? `<button class="btn ghost small lshare" data-share="${L.id}">Copy launch link</button>` : ''}`).join('')}
    </li>`).join('');
}
$('tlList').addEventListener('click', (e) => {
  const sh = e.target.closest('[data-share]');
  if (sh) { copy(`${location.origin}/l/${sh.dataset.share}`, 'Launch link copied'); return; }
  const b = e.target.closest('button.launch'); if (!b) return;
  const L = state.launches.find((l) => l.id === b.dataset.id);
  if (state.activeLaunch === L.id) { clearLaunch(); renderTimeline(); return; }
  focusLaunch(L);
});
function focusLaunch(L) {
  state.activeLaunch = L.id;
  const idx = L.objects.map((x) => state.byNorad.get(Number(x.norad))).filter((i) => i != null);
  state.highlight = new Set(idx);
  applyVisibility();
  setUrl({ launch: L.id, sat: null });
  if (state.launches) renderTimeline();
  if (idx.length) {
    const o = state.objects[idx[0]];
    o.satrec ||= satrecFromOMM(o.omm);
    const p = o.satrec && propagateAt(o.satrec, new Date(clock.now()));
    if (p) globe.flyTo(p.lat, p.lon, 3);
    toast(`${idx.length} object${idx.length === 1 ? '' : 's'} from ${L.name} highlighted`);
  } else {
    toast('This launch has no objects with current orbit data yet.');
  }
}
function clearLaunch() { state.activeLaunch = null; state.highlight = null; applyVisibility(); setUrl({ launch: null }); }
$('openTimeline').addEventListener('click', () => openTimeline());
$('closeTimeline').addEventListener('click', () => { $('timeline').hidden = true; clearLaunch(); });

// ---------------------------------------------------------------- chat
const chat = { messages: [], busy: false };
function openChat() { $('chat').hidden = false; $('askFab').hidden = true; syncBody(); $('ask').focus(); }
$('askFab').addEventListener('click', openChat);
$('closeChat').addEventListener('click', () => { $('chat').hidden = true; $('askFab').hidden = false; syncBody(); $('askFab').focus(); });
$('suggest').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { $('ask').value = b.textContent; send(); } });
$('compose').addEventListener('submit', (e) => { e.preventDefault(); send(); });
$('ask').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });
$('ask').addEventListener('input', () => { const a = $('ask'); a.style.height = 'auto'; a.style.height = `${Math.min(120, a.scrollHeight)}px`; });

function chatContext() {
  const lines = [`Simulation time: ${new Date(clock.now()).toISOString()} (real time ${clock.speed === 1 && !clock.paused ? 'yes' : 'no'})`];
  const counts = {}; for (const o of state.objects) counts[o.cat] = (counts[o.cat] || 0) + 1;
  lines.push(`Objects loaded: ${state.objects.length} (${CATEGORIES.map((c) => `${c.label}: ${counts[c.id] || 0}`).join(', ')})`);
  if (state.observer) lines.push(`User location: ${state.observer.name} (${state.observer.lat}, ${state.observer.lon})`);
  if (state.selected >= 0) {
    const o = state.objects[state.selected]; const s = o.summary; const sc = state.satcat.get(o.norad);
    const p = propagateAt(o.satrec, new Date(clock.now()));
    lines.push(`Selected object: ${o.name}, NORAD ${o.norad}, COSPAR ${o.omm.OBJECT_ID}`);
    if (sc) lines.push(`SATCAT: type ${sc.OBJECT_TYPE}, owner ${OWNERS[sc.OWNER] || sc.OWNER}, launched ${sc.LAUNCH_DATE} from ${LAUNCH_SITES[sc.LAUNCH_SITE] || sc.LAUNCH_SITE}`);
    lines.push(`Orbit: ${s.orbitClass}, period ${s.periodMin.toFixed(1)} min, inclination ${s.inclination.toFixed(2)}°, perigee ${Math.round(s.perigeeKm)} km, apogee ${Math.round(s.apogeeKm)} km, element set ${epochAgeDays(o.omm).toFixed(1)} days old`);
    if (p) lines.push(`Now: altitude ${Math.round(p.alt)} km, speed ${p.speed.toFixed(2)} km/s, over ${p.lat.toFixed(2)}, ${p.lon.toFixed(2)}`);
    if (o.passes?.length) lines.push(`Next passes for user: ${o.passes.slice(0, 4).map((x) => `${x.rise.toISOString()} max ${x.maxEl.toFixed(0)}°${x.visible ? ' (visible)' : ''}`).join('; ')}`);
  }
  const iss = state.byNorad.get(25544);
  if (state.observer && iss != null && state.selected !== iss) {
    const o = state.objects[iss]; o.satrec ||= satrecFromOMM(o.omm);
    const ps = predictPasses(o.satrec, state.observer, { start: new Date(clock.now()), hours: 48, max: 6 });
    if (ps.length) lines.push(`ISS passes for user (48 h): ${ps.map((x) => `${x.rise.toISOString()} max ${x.maxEl.toFixed(0)}°${x.visible ? ' visible' : ''}`).join('; ')}`);
  }
  return lines.join('\n').slice(0, 5800);
}

function addMsg(role, html, cls = '') {
  const div = document.createElement('div');
  div.className = `msg ${role} ${cls}`;
  div.innerHTML = html;
  $('msgs').appendChild(div);
  $('msgs').scrollTop = $('msgs').scrollHeight;
  return div;
}
async function send() {
  const text = $('ask').value.trim();
  if (!text || chat.busy) return;
  $('ask').value = ''; $('ask').style.height = 'auto';
  $('suggest').hidden = true;
  chat.messages.push({ role: 'user', text });
  addMsg('user', `<p>${escapeHtml(text)}</p>`);
  const pending = addMsg('model', '<p>Thinking…</p>', 'pending');
  chat.busy = true; $('sendBtn').disabled = true;
  try {
    const r = await fetch('/api/chat', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ messages: chat.messages.slice(-12), context: chatContext() }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || `Request failed (${r.status})`);
    pending.className = 'msg model';
    pending.innerHTML = renderMarkdown(j.text);
    chat.messages.push({ role: 'model', text: j.text.slice(0, 2000) });
  } catch (e) {
    chat.messages.pop();
    pending.className = 'msg model error';
    pending.textContent = e.message;
  } finally {
    chat.busy = false; $('sendBtn').disabled = false;
    $('msgs').scrollTop = $('msgs').scrollHeight;
  }
}

// ---------------------------------------------------------------- globe picking
let down = null;
const canvas = globe.renderer.domElement;
canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
canvas.addEventListener('pointerup', (e) => {
  if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) return;
  const i = globe.pick(e.clientX, e.clientY);
  if (i >= 0) select(i);
});
canvas.addEventListener('pointerdown', () => { if (state.follow) { state.follow = false; $('followBtn').setAttribute('aria-pressed', 'false'); $('followBtn').textContent = 'Follow'; } });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('chat').hidden && document.activeElement?.closest('#chat')) { $('closeChat').click(); return; }
  if (e.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') { e.preventDefault(); $('search').focus(); }
});

// ---------------------------------------------------------------- URL state
function setUrl(params) {
  const u = new URL(location.href);
  for (const [k, v] of Object.entries(params)) { if (v == null) u.searchParams.delete(k); else u.searchParams.set(k, v); }
  history.replaceState(null, '', u);
}
async function handleDeepLink() {
  const q = new URLSearchParams(location.search);
  const sat = Number(q.get('sat'));
  const launch = q.get('launch');
  if (sat > 0) {
    try { select(await ensureObject(sat), { fly: true }); } catch (e) { toast(`Couldn't open NORAD ${sat}: ${e.message}`); }
  } else if (launch && /^\d{4}-\d{3}$/.test(launch)) {
    openTimeline(launch);
  }
}

// ---------------------------------------------------------------- layout state
const mobile = window.matchMedia('(max-width: 820px)');
function syncBody() {
  document.body.classList.toggle('chat-open', !$('chat').hidden);
  document.body.classList.toggle('sheet-open', !$('chat').hidden || !$('detail').hidden || !$('timeline').hidden);
}
new MutationObserver(syncBody).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['hidden'] });
if (mobile.matches) $('layersBlock').open = false;

// ---------------------------------------------------------------- utilities
function escapeHtml(s) { return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
let toastTimer;
function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2800); }
async function copy(text, done) {
  try { await navigator.clipboard.writeText(text); toast(done); } catch { window.prompt('Copy this link:', text); }
}

// ---------------------------------------------------------------- main loop
let last = performance.now(); let slow = 0;
function loop(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  const sim = clock.now();
  if (frames.have >= 2 && frames.tB > frames.tA) globe.setMix((sim - frames.tA) / (frames.tB - frames.tA));
  else globe.setMix(1);
  // Ask the worker for the next frame shortly before the current interval runs out.
  if (!frames.pending && state.objects.length && (frames.have === 0 || (!clock.paused && sim >= frames.tB - clock.speed * 200))) frames.request();
  slow += dt;
  if (slow > 0.5) {
    slow = 0;
    globe.setSun(sunDirectionEcf(new Date(sim)));
    tickClockUI();
    updateDetail();
  }
  globe.render(dt);
  requestAnimationFrame(loop);
}
globe.setSun(sunDirectionEcf(new Date()));
requestAnimationFrame(loop);
boot();
