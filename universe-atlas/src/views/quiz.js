import { h, store, badge } from '../ui.js';
import { QUIZ, TOPICS } from '../content/quiz.js';

export const BADGES = [
  ['first', 'First Flight', 'Complete your first quiz.'], ['perfect', 'Perfect Orbit', 'Score 100% on a quiz of at least 5 questions.'],
  ['hard', 'Deep Space', 'Answer 5 hard questions correctly in total.'], ['streak', 'Hot Streak', 'Answer 7 questions in a row correctly.'],
  ['allTopics', 'Well Rounded', 'Answer at least 3 questions correctly in every topic.'], ['journeys', 'Voyager', 'Finish 3 Cosmic Journeys.'],
];
export const progress = () => store.get('quiz', { answered: 0, correct: 0, byTopic: {}, hardCorrect: 0, bestStreak: 0, badges: [], quizzes: 0 });
export const award = (id) => { const p = progress(); if (!p.badges.includes(id)) { p.badges.push(id); store.set('quiz', p); return true; } return false; };
export function checkJourneyBadge() { if ((store.get('journeysDone', []).length) >= 3) award('journeys'); }

const shuffle = (a) => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };

export function mount(root) {
  const stage = h('div');
  root.append(stage);
  setup();
  function setup() {
    const p = progress();
    let topics = new Set(TOPICS.map((t) => t[0])), diff = 0, n = 10;
    const tchips = h('div', { class: 'chips' }, TOPICS.map(([k, l]) => h('button', { type: 'button', class: 'chip active', 'aria-pressed': true, onclick: (e) => { topics.has(k) ? topics.delete(k) : topics.add(k); e.currentTarget.classList.toggle('active', topics.has(k)); e.currentTarget.setAttribute('aria-pressed', topics.has(k)); } }, l)));
    const dsel = h('select', { 'aria-label': 'Difficulty', onchange: (e) => { diff = +e.target.value; } }, [['0', 'Mixed'], ['1', 'Easy'], ['2', 'Medium'], ['3', 'Hard']].map(([v, t]) => h('option', { value: v }, t)));
    const start = h('button', { class: 'primary-btn', type: 'button', onclick: () => {
      const pool = QUIZ.filter((q) => topics.has(q.topic) && (!diff || q.d === diff));
      if (!pool.length) { start.textContent = 'No questions match: adjust the filters'; return; }
      run(shuffle(pool).slice(0, n));
    } }, 'Start quiz');
    stage.replaceChildren(
      h('p', { class: 'lede-sm' }, `${QUIZ.length} questions across ${TOPICS.length} topics. Every answer is explained, and each fact is covered in the Atlas content or its cited sources. Progress is saved on this device only.`),
      h('h4', 'Topics'), tchips, h('div', { class: 'toolbar' }, h('label', { class: 'sel' }, 'Difficulty ', dsel), h('label', { class: 'sel' }, 'Questions ', h('select', { onchange: (e) => { n = +e.target.value; } }, [10, 5, 20].map((v) => h('option', { value: v }, v))))), start,
      h('h4', 'Your progress'),
      h('p', p.answered ? `${p.correct} of ${p.answered} correct (${Math.round(100 * p.correct / p.answered)}%) across ${p.quizzes} quiz${p.quizzes === 1 ? '' : 'zes'}.` : 'No quizzes yet.'),
      h('div', { class: 'topic-prog' }, TOPICS.map(([k, l]) => { const t = p.byTopic[k] || { a: 0, c: 0 }; return h('div', { class: 'bar-row' }, h('div', { class: 'bar-label' }, h('strong', l), h('span', { class: 'muted small' }, `${t.c}/${t.a}`)), h('div', { class: 'bar-track' }, h('div', { class: 'bar-fill', style: { width: (t.a ? 100 * t.c / t.a : 0) + '%' } }))); })),
      h('h4', 'Badges'), h('ul', { class: 'badge-grid' }, BADGES.map(([id, name, desc]) => h('li', { class: p.badges.includes(id) ? 'earned' : '' }, h('strong', name), h('span', desc), h('em', p.badges.includes(id) ? 'Earned' : 'Locked')))),
      h('button', { class: 'ghost-btn small', type: 'button', onclick: () => { if (confirm('Reset quiz progress and badges on this device?')) { store.set('quiz', { answered: 0, correct: 0, byTopic: {}, hardCorrect: 0, bestStreak: 0, badges: [], quizzes: 0 }); setup(); } } }, 'Reset progress'));
  }
  function run(qs) {
    let k = 0, score = 0, streak = 0; const p = progress();
    const wrong = [];
    function ask() {
      const q = qs[k]; let answered = false;
      const order = shuffle(q.opts.map((o, i) => [o, i]));
      const fb = h('div', { class: 'feedback', 'aria-live': 'polite' });
      const next = h('button', { class: 'primary-btn small', type: 'button', hidden: true, onclick: () => { k++; k < qs.length ? ask() : finish(); } }, k + 1 < qs.length ? 'Next question' : 'See results');
      const btns = order.map(([o, i]) => h('button', { class: 'opt', type: 'button', onclick: (e) => {
        if (answered) return; answered = true;
        const ok = i === q.a; p.answered++; const t = p.byTopic[q.topic] || { a: 0, c: 0 }; t.a++; p.byTopic[q.topic] = t;
        if (ok) { score++; p.correct++; t.c++; streak++; if (q.d === 3) p.hardCorrect++; p.bestStreak = Math.max(p.bestStreak, streak); } else { streak = 0; wrong.push(q); }
        btns.forEach((b, j) => { b.disabled = true; if (order[j][1] === q.a) b.classList.add('right'); });
        if (!ok) e.currentTarget.classList.add('wrong');
        fb.replaceChildren(h('strong', ok ? 'Correct. ' : 'Not quite. '), q.why); next.hidden = false; next.focus(); store.set('quiz', p);
      } }, o));
      stage.replaceChildren(h('p', { class: 'muted small' }, `Question ${k + 1} of ${qs.length} · ${TOPICS.find((t) => t[0] === q.topic)[1]} · ${['', 'Easy', 'Medium', 'Hard'][q.d]}`),
        h('h3', q.q), h('div', { class: 'opts', role: 'group', 'aria-label': 'Answer choices' }, btns), fb, next);
    }
    function finish() {
      p.quizzes++;
      const won = [];
      if (award0('first')) won.push('First Flight');
      if (qs.length >= 5 && score === qs.length && award0('perfect')) won.push('Perfect Orbit');
      if (p.hardCorrect >= 5 && award0('hard')) won.push('Deep Space');
      if (p.bestStreak >= 7 && award0('streak')) won.push('Hot Streak');
      if (TOPICS.every(([key]) => (p.byTopic[key]?.c || 0) >= 3) && award0('allTopics')) won.push('Well Rounded');
      store.set('quiz', p);
      stage.replaceChildren(h('h3', `You scored ${score} of ${qs.length} (${Math.round(100 * score / qs.length)}%)`), won.length ? h('p', badge('New badge: ' + won.join(', '), 'ok')) : null,
        wrong.length ? [h('h4', 'Review'), h('ul', { class: 'facts' }, wrong.map((q) => h('li', h('strong', q.q), h('br'), `Answer: ${q.opts[q.a]}. ${q.why}`)))] : h('p', 'Every answer correct. Excellent.'),
        h('button', { class: 'primary-btn small', type: 'button', onclick: setup }, 'Back to quiz menu'));
      function award0(id) { if (p.badges.includes(id)) return false; p.badges.push(id); return true; }
    }
    ask();
  }
}
