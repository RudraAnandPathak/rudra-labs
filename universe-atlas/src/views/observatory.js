import { h, fmtNum, sourcesList, tabs, badge } from '../ui.js';
import { getApod, recentImages, getNeos, getRecentExoplanets } from '../live.js';
import { mountSky } from './sky.js';
import { MISSIONS } from '../content/missions.js';

const stamp = (r) => h('p', { class: 'muted small' }, `Source: ${r.source} · fetched ${r.fetchedAt.toUTCString()}`);
const unavailable = (msg, detail) => h('div', { class: 'note-box' }, h('strong', 'Unavailable right now. '), msg, h('br'), h('span', { class: 'muted small' }, 'No substitute content is shown. ', detail ? `(${detail})` : ''));
function loading(el, text) { el.replaceChildren(h('p', { class: 'muted' }, text)); }

function apodSection(root) {
  const box = h('div'); root.append(h('h3', 'Astronomy Picture of the Day'), box); loading(box, 'Contacting NASA…');
  getApod().then((r) => {
    if (!r.ok) { box.replaceChildren(unavailable(r.error, r.detail?.join('; ')), h('p', h('a', { href: 'https://apod.nasa.gov/apod/', target: '_blank', rel: 'noopener noreferrer' }, 'Open APOD on apod.nasa.gov'))); return; }
    const d = r.data;
    box.replaceChildren(h('figure', { class: 'apod' }, d.media_type === 'image' ? h('a', { href: d.hdurl || d.url, target: '_blank', rel: 'noopener noreferrer' }, h('img', { src: d.url, alt: d.title, loading: 'lazy' })) : h('a', { href: d.url, target: '_blank', rel: 'noopener noreferrer' }, 'Watch the video on the source site'),
      h('figcaption', h('strong', d.title), ` · ${d.date}`, d.copyright ? ` · Image credit & copyright: ${String(d.copyright).replace(/\s+/g, ' ').trim()}` : ' · NASA')), h('p', d.explanation), stamp(r),
      h('p', { class: 'muted small' }, 'APOD images may be copyrighted by their creators; see the APOD page for usage terms.'));
  });
}
function imagesSection(root) {
  const box = h('div'); root.append(h('h3', 'Recent images'), box); loading(box, 'Contacting NASA…');
  recentImages().then((r) => {
    if (!r.ok) { box.replaceChildren(unavailable(r.error)); return; }
    box.replaceChildren(h('div', { class: 'gallery wide' }, r.data.map((i) => h('figure', h('a', { href: i.page, target: '_blank', rel: 'noopener noreferrer' }, h('img', { src: i.thumb, alt: i.title, loading: 'lazy' })),
      h('figcaption', h('strong', i.title), h('br'), `${(i.date || '').slice(0, 10)} · Credit: ${i.credit}`)))), stamp(r), h('p', { class: 'muted small' }, 'Newest items found for Webb, Hubble, Perseverance and galaxies in the library. Credits as listed by NASA.'));
  });
}
function neoSection(root) {
  const box = h('div'); root.append(h('h3', 'Near-Earth asteroid close approaches (next 3 days)'), box); loading(box, 'Contacting NASA…');
  getNeos().then((r) => {
    if (!r.ok) { box.replaceChildren(unavailable(r.error)); return; }
    if (!r.data.length) { box.replaceChildren(h('p', 'No close approaches are listed for this window.'), stamp(r)); return; }
    box.replaceChildren(h('div', { class: 'table-wrap' }, h('table', { class: 'data' }, h('thead', h('tr', ['Object', 'Closest approach (UTC)', 'Miss distance', 'Speed', 'Estimated size'].map((t) => h('th', { scope: 'col' }, t)))),
      h('tbody', r.data.map((n) => h('tr', h('td', n.url ? h('a', { href: n.url, target: '_blank', rel: 'noopener noreferrer' }, n.name) : n.name, n.hazardous ? [' ', badge('NASA "potentially hazardous" class', 'warn')] : null),
        h('td', n.when), h('td', `${fmtNum(n.lunar)} × Moon distance (${fmtNum(n.km)} km)`), h('td', `${fmtNum(n.kms)} km/s`), h('td', `${fmtNum(n.dMin)}–${fmtNum(n.dMax)} m (estimate)`)))))),
      stamp(r), h('p', { class: 'muted small' }, 'Miss distance is measured from Earth\'s centre; one lunar distance ≈ 384,400 km. "Potentially hazardous" is a technical size and orbit category, not a prediction of impact.'));
  });
}
function exoSection(root) {
  const box = h('div'); root.append(h('h3', 'Newest confirmed exoplanets'), box); loading(box, 'Contacting the NASA Exoplanet Archive…');
  getRecentExoplanets().then((r) => {
    if (!r.ok) { box.replaceChildren(unavailable(r.error)); return; }
    box.replaceChildren(h('p', { class: 'muted small' }, `${r.total} planets with a discovery year of ${r.data[0]?.year ?? 'this year'} in the archive. Latest publication dates first:`),
      h('div', { class: 'table-wrap' }, h('table', { class: 'data' }, h('thead', h('tr', ['Planet', 'Host', 'Published', 'Method', 'Distance'].map((t) => h('th', { scope: 'col' }, t)))),
        h('tbody', r.data.map((p) => h('tr', h('td', h('a', { href: `https://exoplanetarchive.ipac.caltech.edu/overview/${encodeURIComponent(p.name)}`, target: '_blank', rel: 'noopener noreferrer' }, p.name)), h('td', p.host), h('td', p.pub || p.year), h('td', p.method || '—'), h('td', p.distLy ? `${fmtNum(p.distLy)} ly` : '—')))))), stamp(r));
  });
}
function missionsSection(root) {
  root.append(h('h3', 'Mission updates (dated snapshot, not live)'), h('p', { class: 'muted small' }, 'Summaries below were verified against official NASA pages on the dates shown. They do not update automatically. Open Mission Control for sources.'),
    h('ul', { class: 'facts' }, MISSIONS.map((m) => h('li', h('strong', m.name), ` (as of ${m.asOf}): ${m.status.split('. ')[0]}.`))));
}

export function mount(root, { param } = {}) {
  const t = tabs([
    { label: 'Tonight\'s sky (computed)', build: (el) => mountSky(el) },
    { label: 'Live from NASA', build: (el) => { el.append(h('p', { class: 'lede-sm' }, 'Each panel loads independently and shows its own timestamp and attribution. If a service is down or returns placeholder content, the panel says so instead of showing anything made up.')); apodSection(el); imagesSection(el); neoSection(el); exoSection(el); el.append(sourcesList(['apod', 'nasaImages', 'nasaApi', 'exoArchive'])); } },
    { label: 'Missions & events', build: (el) => { missionsSection(el); } },
  ], { start: param === 'live' ? 1 : 0 });
  root.append(t.el);
  return () => t.destroy();
}
