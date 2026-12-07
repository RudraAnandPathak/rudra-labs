import { h, store, sourcesList } from '../ui.js';
import { JOURNEYS } from '../content/journeys.js';
import { EPOCHS, EPOCH_ALIAS } from '../content/timeline.js';
import { openObject } from './detail.js';

export const journeyById = (id) => JOURNEYS.find((j) => j.id === id);
export const needs3D = (j) => j.mode === '3d';

export function mount(root, { goto, hasGL }) {
  const done = new Set(store.get('journeysDone', []));
  root.append(h('p', { class: 'lede-sm' }, 'Guided tours with animated transitions, discoveries, distance and scale information and checkpoint questions. Pause, resume or skip at any time.'),
    !hasGL ? h('p', { class: 'note-box' }, 'Your browser cannot show 3D graphics, so tours that normally fly through the 3D Atlas will show their stops as illustrated cards instead.') : null,
    h('div', { class: 'cards' }, JOURNEYS.map((j) => h('button', { class: 'card', type: 'button', onclick: () => goto(`#/journeys/${j.id}`) },
      h('span', { class: 'card-kind' }, `${j.stops.length} stops · ≈ ${j.minutes} min${done.has(j.id) ? ' · completed ✓' : ''}`), h('span', { class: 'card-title' }, j.title), h('span', { class: 'card-sub' }, j.blurb)))));
}

const STAR_VIZ = { cloud: ['#6e7fb0', 150, 'Cold gas and dust'], protostar: ['#ff9b54', 40, 'Collapsing clump with a disc'], main: ['#ffe9a8', 64, 'Hydrogen fusion in the core'], giant: ['#ff6a4a', 130, 'Expanded red giant'], dwarf: ['#e8f1ff', 22, 'Hot, Earth-sized core in a shell of gas'], supernova: ['#ffffff', 150, 'Core-collapse explosion'], remnant: ['#7fe3ff', 14, 'Neutron star or black hole'] };
function viz(j, stop, i, total) {
  if (j.mode === 'scale' && stop.logM != null) {
    const lo = 7, hi = 27, pos = (v) => ((v - lo) / (hi - lo)) * 100;
    return h('div', { class: 'ruler', role: 'img', 'aria-label': `Scale ruler: this stop is at about 10^${stop.logM.toFixed(1)} metres` },
      h('div', { class: 'ruler-line' }, j.stops.filter((s) => s.logM != null).map((s) => h('span', { class: 'tick' + (s === stop ? ' now' : j.stops.indexOf(s) < i ? ' seen' : ''), style: { left: pos(s.logM) + '%' }, title: s.title }))),
      h('div', { class: 'ruler-axis' }, [7, 12, 17, 22, 27].map((e) => h('span', { style: { left: pos(e) + '%' } }, `10${String(e).split('').map((c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+c]).join('')} m`))));
  }
  if (stop.viz?.type === 'star') {
    const [c, s, label] = STAR_VIZ[stop.viz.stage];
    return h('div', { class: 'starviz', role: 'img', 'aria-label': `Illustration: ${label}` }, h('div', { class: 'orb ' + stop.viz.stage, style: { '--c': c, '--s': s + 'px' } }), h('span', { class: 'muted small' }, `Illustration: ${label}`));
  }
  if (j.mode === 'time' && stop.epoch) {
    const ep = EPOCHS.find((e) => e.id === (EPOCH_ALIAS[stop.epoch] || stop.epoch)); if (!ep) return null;
    const lo = Math.log10(EPOCHS[0].t), hi = Math.log10(EPOCHS[EPOCHS.length - 1].t);
    return h('div', { class: 'ruler' }, h('div', { class: 'ruler-line' }, EPOCHS.map((e) => h('span', { class: 'tick' + (e === ep ? ' now' : ''), style: { left: (100 * (Math.log10(e.t) - lo) / (hi - lo)) + '%' }, title: e.label }))),
      h('p', { class: 'muted small' }, `${ep.label}: ${ep.when}. `, h('a', { href: `#/time/${ep.id}` }, 'Open in the Time Machine')));
  }
  return null;
}

/** Runs a journey inside `container`. Returns a stop() function. */
export function playJourney(container, j, { atlas, exit, restart, backToStart, chooseAnother }) {
  let i = 0, playing = true, timer = null, remaining = 0, startedAt = 0, checkOpen = false, correct = 0, asked = 0, finished = false;
  const checks = j.stops.filter((s) => s.check).length;
  const clear = () => { clearTimeout(timer); timer = null; };
  const dur = (s) => Math.min(20000, Math.max(9000, s.text.length * 70 + s.find.length * 40));
  function arm(ms) { clear(); remaining = ms; startedAt = performance.now(); if (playing && !checkOpen && !finished) timer = setTimeout(() => go(1), ms); }
  function enter() {
    const s = j.stops[i];
    if (atlas) { if (s.go) atlas.goTo(s.go); else if (s.view) atlas.setScale(s.view); }
    checkOpen = !!s.check && !s.answered;
    draw(); arm(dur(s));
  }
  function go(d) {
    if (finished) return;
    const n = i + d;
    if (n < 0) return;
    if (n >= j.stops.length) return finish();
    i = n; enter();
  }
  function toggle() {
    playing = !playing;
    if (!playing) { remaining -= performance.now() - startedAt; clear(); } else arm(Math.max(1500, remaining));
    draw();
  }
  function draw() {
    const s = j.stops[i];
    const bar = h('div', { class: 'jbar', 'aria-hidden': true }, h('i', { style: { animationDuration: dur(s) + 'ms', animationPlayState: playing && !checkOpen ? 'running' : 'paused' } }));
    const dots = h('ol', { class: 'jdots', 'aria-label': `Stop ${i + 1} of ${j.stops.length}` }, j.stops.map((_, k) => h('li', { class: k === i ? 'now' : k < i ? 'seen' : '' })));
    const check = s.check ? h('div', { class: 'checkpoint' }, h('h4', 'Checkpoint'), h('p', s.check.q),
      h('div', { class: 'opts' }, s.check.opts.map((o, k) => h('button', { class: 'opt', type: 'button', disabled: s.answered != null, onclick: (e) => {
        s.answered = k; asked++; if (k === s.check.a) correct++; checkOpen = false;
        const box = e.currentTarget.parentElement; [...box.children].forEach((b, n) => { b.disabled = true; if (n === s.check.a) b.classList.add('right'); });
        if (k !== s.check.a) e.currentTarget.classList.add('wrong');
        box.nextSibling.textContent = (k === s.check.a ? 'Correct. ' : 'Not quite. ') + s.check.why; arm(5000); draw2();
      } }, o))),
      h('p', { class: 'feedback', 'aria-live': 'polite' }, s.answered != null ? (s.answered === s.check.a ? 'Correct. ' : 'Not quite. ') + s.check.why : ''),
      s.answered == null ? h('button', { class: 'ghost-btn small', type: 'button', onclick: () => { s.answered = -1; checkOpen = false; arm(4000); go(1); } }, 'Skip checkpoint') : null) : null;
    function draw2() { /* keep the answered state visible without rebuilding the card */ container.querySelector('.jbar i')?.style.setProperty('animation-play-state', playing ? 'running' : 'paused'); }
    container.replaceChildren(h('div', { class: 'jcard glass', role: 'region', 'aria-label': `${j.title}, stop ${i + 1} of ${j.stops.length}` },
      bar, h('div', { class: 'jtop' }, h('span', { class: 'muted small' }, `${j.title} · stop ${i + 1} of ${j.stops.length}`), h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Exit journey', onclick: exit }, '✕')),
      h('h2', s.title), h('p', s.text), h('p', { class: 'jfind' }, h('strong', 'Discovery: '), s.find), h('p', { class: 'jscale' }, h('strong', 'Scale: '), s.scale),
      viz(j, s, i, j.stops.length), check, h('div', { class: 'jctl' },
        h('button', { class: 'ghost-btn small', type: 'button', disabled: i === 0, onclick: () => go(-1) }, '‹ Back'),
        h('button', { class: 'ghost-btn small', type: 'button', onclick: toggle, 'aria-pressed': !playing }, playing ? '❚❚ Pause' : '▶ Resume'),
        h('button', { class: 'ghost-btn small', type: 'button', onclick: () => { if (s.check && s.answered == null) s.answered = -1; go(1); } }, i === j.stops.length - 1 ? 'Finish' : 'Skip ›'),
        s.obj ? h('button', { class: 'ghost-btn small', type: 'button', onclick: () => { if (playing) toggle(); openObject(s.obj); } }, `More about ${s.title.split(' (')[0]}`) : null), dots));
  }
  function finish() {
    finished = true; clear();
    const d = new Set(store.get('journeysDone', [])); d.add(j.id); store.set('journeysDone', [...d]); import('./quiz.js').then((q) => q.checkJourneyBadge());
    container.replaceChildren(h('div', { class: 'jcard glass', role: 'region', 'aria-label': 'Journey complete' }, h('h2', 'Journey complete'), h('p', `You finished “${j.title}”.${checks ? ` Checkpoints answered correctly: ${correct} of ${checks}${asked < checks ? ` (${checks - asked} skipped)` : ''}.` : ''}`),
      h('div', { class: 'jctl' }, h('button', { class: 'ghost-btn', type: 'button', onclick: restart }, 'Replay'), h('button', { class: 'ghost-btn', type: 'button', onclick: chooseAnother }, 'Choose another journey'),
        atlas ? h('button', { class: 'ghost-btn', type: 'button', onclick: backToStart }, 'Back to where I was') : null, h('button', { class: 'primary-btn small', type: 'button', onclick: exit }, 'Close'))));
  }
  const onKey = (e) => {
    if (e.target.closest?.('input, textarea, select')) return;
    if (e.key === 'ArrowRight') { go(1); }
    else if (e.key === 'ArrowLeft') { go(-1); }
    else if (e.key === ' ' && !finished) { e.preventDefault(); e.stopPropagation(); toggle(); }
  };
  window.addEventListener('keydown', onKey, true);
  j.stops.forEach((s) => { delete s.answered; });
  enter();
  return () => { clear(); window.removeEventListener('keydown', onKey, true); };
}
