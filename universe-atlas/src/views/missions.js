import { h, badge, sourcesList } from '../ui.js';
import { MISSIONS } from '../content/missions.js';

export function mount(root, { param } = {}) {
  const body = h('div');
  const list = h('div', { class: 'cards' });
  function show(m) {
    location.hash = `#/missions/${m.id}`;
  }
  function detail(m) {
    return h('article', { class: 'mission' },
      h('button', { class: 'ghost-btn small', type: 'button', onclick: () => { location.hash = '#/missions'; } }, '‹ All missions'),
      h('p', { class: 'kind' }, m.agency), h('h2', m.name),
      h('div', { class: 'badges' }, badge(m.state, 'ok'), badge(`Snapshot as of ${m.asOf}`, 'warn')),
      h('p', { class: 'note-box' }, 'Status text is a dated snapshot compiled from official NASA pages. It is not a live feed. Use the official links for the latest.'),
      h('dl', { class: 'stats' }, h('div', { class: 'stat' }, h('dt', 'Launch'), h('dd', m.launch)), h('div', { class: 'stat' }, h('dt', 'Objective'), h('dd', m.objective))),
      h('h4', `Verified status (${m.asOf})`), h('p', m.status),
      h('h4', 'Discoveries and results'), h('ul', { class: 'facts' }, m.discoveries.map((d) => h('li', d))),
      h('h4', 'Timeline'), h('ol', { class: 'timeline' }, m.timeline.map(([d, e]) => h('li', h('time', d), h('span', e)))),
      sourcesList(m.refs));
  }
  const m = MISSIONS.find((x) => x.id === param);
  if (m) { body.append(detail(m)); root.append(body); return; }
  MISSIONS.forEach((x) => list.append(h('button', { class: 'card', type: 'button', onclick: () => show(x) }, h('span', { class: 'card-kind' }, x.state), h('span', { class: 'card-title' }, x.name), h('span', { class: 'card-sub' }, `Launched ${x.launch.split('·')[0].trim()} · as of ${x.asOf}`))));
  root.append(h('p', { class: 'lede-sm' }, 'Seven missions with their objectives, launch dates, a dated and verified status, key discoveries and official sources.'), list);
}
