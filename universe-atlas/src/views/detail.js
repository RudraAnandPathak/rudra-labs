import { h, badge, sourcesList, showModal, closeModal } from '../ui.js';
import { searchImages } from '../live.js';
import { byId, OBJECTS } from '../content/objects.js';

let ctx = { openAtlas: null };
export const setDetailContext = (c) => { ctx = c; };

function gallery(obj) {
  const wrap = h('div', { class: 'gallery' }, h('p', { class: 'muted small' }, 'Loading images from the NASA Image and Video Library…'));
  const first = obj.name.split('(')[0].replace(/&.*/, '').replace(/^The /, '').replace(/\*/g, '').trim();
  const must = first.split(/\s+/).slice(0, 2).map((w) => w.replace(/[^\w]/g, '')).filter((w) => w.length > 2);
  searchImages(first, { count: 3, mustInclude: must.length ? [must[0]] : undefined }).then((r) => {
    wrap.replaceChildren();
    if (!r.ok) { wrap.append(h('p', { class: 'muted small' }, 'Images are unavailable right now (' + r.error + ').')); return; }
    if (!r.data.length) { wrap.append(h('p', { class: 'muted small' }, 'No matching image was found in the NASA library for this object.')); return; }
    r.data.forEach((i) => wrap.append(h('figure', h('a', { href: i.page, target: '_blank', rel: 'noopener noreferrer' }, h('img', { src: i.thumb, alt: i.title, loading: 'lazy', decoding: 'async' })),
      h('figcaption', h('strong', i.title), h('br'), `Credit: ${i.credit} · NASA Image and Video Library`))));
    wrap.append(h('p', { class: 'muted small full' }, 'Images are credited as listed by NASA. Most NASA media may be used freely with credit; individual items can carry other credits, so follow each item\'s page for terms. ',
      h('a', { href: 'https://www.nasa.gov/nasa-brand-center/images-and-media/', target: '_blank', rel: 'noopener noreferrer' }, 'NASA media guidelines')));
  }).catch(() => { wrap.replaceChildren(h('p', { class: 'muted small' }, 'Images are unavailable right now.')); });
  return wrap;
}

export function objectDetail(obj) {
  const el = h('div', { class: 'detail' },
    h('p', { class: 'kind' }, obj.cls),
    h('h2', obj.name),
    h('div', { class: 'badges' }, badge(obj.conf === 'measured' ? 'Measured / well established' : 'Estimate: model-dependent', obj.conf === 'measured' ? 'ok' : 'warn')),
    h('dl', { class: 'stats' },
      h('div', { class: 'stat' }, h('dt', 'Distance (reference point)'), h('dd', obj.dist.text)),
      h('div', { class: 'stat' }, h('dt', 'Size'), h('dd', obj.size))),
    h('h4', 'Discovery and exploration'), h('p', obj.disc),
    h('h4', 'Facts'), h('ul', { class: 'facts' }, obj.facts.map((f) => h('li', f))),
    gallery(obj),
    sourcesList(obj.refs),
  );
  if (obj.atlas && ctx.openAtlas) el.append(h('button', { class: 'primary-btn small', type: 'button', onclick: () => { closeModal(); ctx.openAtlas(obj.atlas); } }, 'Show in 3D Atlas'));
  return el;
}
export function openObject(id) {
  const o = typeof id === 'string' ? byId.get(id) : id;
  if (!o) return;
  showModal(objectDetail(o), { title: o.name, wide: true });
}
export { OBJECTS };
