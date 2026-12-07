import { h, badge, store, sourcesList } from '../ui.js';
import { EPOCHS } from '../content/timeline.js';

const KIND = { observed: ['Observed', 'ok', 'We have direct observational evidence from this era.'], inferred: ['Inferred', 'warn', 'Well supported by indirect evidence and models.'], theory: ['Theoretical reconstruction', 'bad', 'A model or hypothesis; not directly observed.'] };
const lg = (t) => Math.log10(t);
export function mount(root, { param } = {}) {
  const min = lg(EPOCHS[0].t), max = lg(EPOCHS[EPOCHS.length - 1].t);
  let i = Math.max(0, EPOCHS.findIndex((e) => e.id === param));
  const seen = new Set(store.get('epochs', []));
  const card = h('div', { class: 'epoch', 'aria-live': 'polite' });
  const canvas = h('canvas', { width: 640, height: 200, class: 'timecanvas', role: 'img', 'aria-label': 'Illustration of the universe at this epoch. Not a simulation of real data.' });
  const slider = h('input', { type: 'range', min: 0, max: EPOCHS.length - 1, step: 1, value: i, 'aria-label': 'Choose an epoch of cosmic history', oninput: (e) => go(+e.target.value) });
  const marks = h('ol', { class: 'epoch-marks' }, EPOCHS.map((e, k) => h('li', h('button', { type: 'button', class: 'chip', onclick: () => go(k) }, e.when.split(' (')[0]))));
  function go(k) {
    i = k; slider.value = k; const e = EPOCHS[k]; const [kl, kk, kd] = KIND[e.kind];
    seen.add(e.id); store.set('epochs', [...seen]);
    [...marks.querySelectorAll('.chip')].forEach((c, n) => c.classList.toggle('active', n === k));
    card.replaceChildren(h('p', { class: 'kind' }, e.when), h('h2', e.label), h('div', { class: 'badges' }, badge(kl, kk)),
      h('p', e.text), h('dl', { class: 'stats' }, h('div', { class: 'stat' }, h('dt', 'Temperature'), h('dd', e.temp)), h('div', { class: 'stat' }, h('dt', 'Evidence'), h('dd', e.evidence))),
      h('p', { class: 'muted small' }, kd), h('p', { class: 'muted small' }, `Visited ${seen.size} of ${EPOCHS.length} epochs.`));
    paint(e, (lg(e.t) - min) / (max - min));
  }
  function paint(e, frac) {
    const c = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
    const hue = 20 + 200 * frac; // illustrative palette only
    const g = c.createLinearGradient(0, 0, W, 0);
    g.addColorStop(0, `hsl(${(hue + 340) % 360} 90% ${60 - 30 * frac}%)`); g.addColorStop(1, `hsl(${hue} 70% ${14 + 10 * frac}%)`);
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const n = frac < 0.3 ? 40 : frac < 0.6 ? 120 : 260;
    for (let k = 0; k < n; k++) { const x = rnd() * W, y = rnd() * H, r = 0.6 + rnd() * (frac < 0.55 ? 1.2 : 2.2); c.fillStyle = `rgba(255,255,255,${0.2 + rnd() * 0.6})`; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
    c.fillStyle = 'rgba(255,255,255,0.8)'; c.font = '12px Inter, sans-serif'; c.fillText('Illustration only: not a simulation of real data', 12, H - 12);
  }
  root.append(h('p', { class: 'lede-sm' }, 'Scrub through 13.8 billion years. Every epoch is labelled as observed, inferred or a theoretical reconstruction, and the picture is an illustration, not a simulation.'),
    canvas, slider, marks, card, sourcesList(['planck', 'esa']));
  go(i);
}
