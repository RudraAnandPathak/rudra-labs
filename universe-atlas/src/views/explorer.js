import { h } from '../ui.js';
import { OBJECTS, CATS } from '../content/objects.js';
import { openObject } from './detail.js';

export function mount(root, { param } = {}) {
  let cat = 'all', q = '';
  const input = h('input', { type: 'search', placeholder: 'Search objects, e.g. Orion, black hole, Titan…', 'aria-label': 'Search the object database', oninput: (e) => { q = e.target.value; draw(); } });
  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Filter by category' }, CATS.map(([k, label]) => h('button', { type: 'button', class: 'chip' + (k === 'all' ? ' active' : ''), 'aria-pressed': k === 'all', onclick: (e) => { cat = k; [...chips.children].forEach((c) => { c.classList.toggle('active', c === e.currentTarget); c.setAttribute('aria-pressed', c === e.currentTarget); }); draw(); } }, label)));
  const count = h('p', { class: 'muted small', 'aria-live': 'polite' });
  const grid = h('div', { class: 'cards' });
  function draw() {
    const t = q.trim().toLowerCase();
    const rows = OBJECTS.filter((o) => (cat === 'all' || o.cat === cat) && (!t || `${o.name} ${o.cls} ${o.facts.join(' ')}`.toLowerCase().includes(t)));
    count.textContent = `${rows.length} of ${OBJECTS.length} objects`;
    grid.replaceChildren(...(rows.length ? rows.map((o) => h('button', { class: 'card', type: 'button', onclick: () => openObject(o) },
      h('span', { class: 'card-kind' }, o.cls), h('span', { class: 'card-title' }, o.name), h('span', { class: 'card-sub' }, o.dist.text))) : [h('p', { class: 'muted' }, 'Nothing matches. Try a different word or category.')]));
  }
  root.append(h('p', { class: 'lede-sm' }, 'A curated database of planets, moons, stars, nebulae, galaxies, black holes and clusters. Each entry states what its distance is measured from, flags estimates, and links its sources.'),
    h('div', { class: 'toolbar' }, input), chips, count, grid);
  draw();
  if (param) openObject(param);
}
