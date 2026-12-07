import { h, fmtNum, sourcesList } from '../ui.js';
import { OBJECTS, byId } from '../content/objects.js';

const LY = 9.4607e12;
const extra = (id, name, km, note) => ({ id, name, kmDiam: km, note });
const X = {
  neptuneOrbit: extra('neptune-orbit', 'Solar System (Neptune\'s orbit)', 2 * 30.07 * 149597870.7, 'Twice Neptune\'s mean orbital radius (30.07 AU).'),
  localGroup: extra('local-group', 'Local Group', 1e7 * LY, '≈ 10 million light-years across (estimate).'),
  laniakea: extra('laniakea', 'Laniakea Supercluster', 5.2e8 * LY, '≈ 520 million light-years (Tully et al. 2014; boundary is model-dependent).'),
};
const get = (id) => byId.get(id) ?? X[id];
const SETS = [
  { id: 'planets', label: 'Earth vs planets', ref: 'earth', ids: ['moon', 'mercury', 'mars', 'venus', 'earth', 'neptune', 'uranus', 'saturn', 'jupiter'] },
  { id: 'stars', label: 'Planets vs stars', ref: 'sun', ids: ['earth', 'jupiter', 'proxima', 'sun', 'sirius', 'vega', 'rigel', 'betelgeuse'] },
  { id: 'bh', label: 'Stars vs black holes', ref: 'sun', ids: ['crab-pulsar', 'gaia-bh1', 'cyg-x1', 'sun', 'sgr-a', 'm87-star'] },
  { id: 'systems', label: 'Solar systems vs galaxies', ref: 'neptuneOrbit', ids: ['neptuneOrbit', 'orion-nebula', 'eagle-nebula', 'tarantula', 'milky-way', 'andromeda'] },
  { id: 'galaxies', label: 'Galaxies vs clusters', ref: 'milky-way', ids: ['lmc', 'milky-way', 'andromeda', 'localGroup', 'virgo-cluster', 'laniakea'] },
];
const fmtLen = (km) => (km >= 0.9 * LY ? `${fmtNum(km / LY)} light-years` : km >= 1.4e8 && km < 1e10 ? `${fmtNum(km / 149597870.7)} AU` : `${fmtNum(km)} km`);

export function mount(root) {
  let set = SETS[0], log = false;
  const tabs = h('div', { class: 'chips' }, SETS.map((s) => h('button', { class: 'chip' + (s === set ? ' active' : ''), type: 'button', onclick: (e) => { set = s; [...tabs.children].forEach((c) => c.classList.toggle('active', c === e.currentTarget)); draw(); } }, s.label)));
  const logBox = h('input', { type: 'checkbox', id: 'logs', onchange: (e) => { log = e.target.checked; draw(); } });
  const out = h('div', { class: 'bars' });
  const notes = h('div', { class: 'sources' });
  function draw() {
    const items = set.ids.map((id) => ({ ...get(id), key: id })).sort((a, b) => a.kmDiam - b.kmDiam);
    const ref = get(set.ref);
    const max = Math.max(...items.map((i) => i.kmDiam)), min = Math.min(...items.map((i) => i.kmDiam));
    const w = (d) => (log ? 6 + 94 * (Math.log10(d) - Math.log10(min / 3)) / (Math.log10(max) - Math.log10(min / 3)) : (100 * d) / max);
    out.replaceChildren(...items.map((i) => {
      const ratio = i.kmDiam / ref.kmDiam;
      const width = w(i.kmDiam);
      return h('div', { class: 'bar-row' },
        h('div', { class: 'bar-label' }, h('strong', i.name), h('span', { class: 'muted small' }, `${fmtLen(i.kmDiam)} across`)),
        h('div', { class: 'bar-track', role: 'img', 'aria-label': `${i.name}: ${fmtLen(i.kmDiam)} across` }, h('div', { class: 'bar-fill' + (i.key === set.ref ? ' ref' : ''), style: { width: Math.max(width, 0.4) + '%' } }),
          !log && width < 0.8 ? h('span', { class: 'tiny-note' }, 'smaller than one pixel at this scale') : null),
        h('div', { class: 'bar-ratio' }, i.key === set.ref ? 'reference' : `${fmtNum(ratio, 3)} × ${ref.name.replace(/^The /, '')}`));
    }));
    notes.replaceChildren(h('h4', 'Notes'), h('ul', items.filter((i) => i.note || i.conf === 'estimated').map((i) => h('li', `${i.name}: ${i.note || 'size is an estimate (see Explorer entry).'}`))),
      h('p', { class: 'muted small' }, 'Sizes are diameters (stars, planets) or approximate extents (nebulae, galaxies, clusters). Black holes show the Schwarzschild (event-horizon) diameter computed from mass. Rounded published values.'));
  }
  root.append(h('p', { class: 'lede-sm' }, 'Compare how big things really are. Switch to a logarithmic scale to see objects that differ by factors of millions on one chart.'),
    tabs, h('label', { class: 'check', for: 'logs' }, logBox, ' Logarithmic scale'), out, notes,
    sourcesList(['nasaFact', 'simbad', 'ehtM87', 'gravity']));
  draw();
}
