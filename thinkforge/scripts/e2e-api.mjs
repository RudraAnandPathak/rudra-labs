#!/usr/bin/env node
// End-to-end API test. Runs against a live Worker (local `wrangler dev` or a deployment).
//   API_URL=http://localhost:8787 ADMIN_PASSWORD=... node scripts/e2e-api.mjs
// It creates problems prefixed "[e2e]" and deletes them at the end. Use a local/staging database.

const API = (process.env.API_URL ?? 'http://localhost:8787').replace(/\/$/, '');
const PASSWORD = process.env.ADMIN_PASSWORD;
if (!PASSWORD) {
  console.error('Set ADMIN_PASSWORD');
  process.exit(2);
}

let passed = 0;
let failed = 0;
const created = [];

function check(name, cond, extra) {
  if (cond) {
    passed++;
    console.log(`  \u2713 ${name}`);
  } else {
    failed++;
    console.log(`  \u2717 ${name}`, extra !== undefined ? JSON.stringify(extra).slice(0, 400) : '');
  }
}

async function call(method, path, { body, token, participant, raw } = {}) {
  const headers = {};
  if (body !== undefined && !(body instanceof FormData)) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  if (participant) headers['X-Participant-Token'] = participant;
  const res = await fetch(API + path, {
    method,
    headers,
    body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
  });
  if (raw) return res;
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* non-JSON */
  }
  return { status: res.status, json, text, headers: res.headers };
}

const section = (t) => console.log(`\n${t}`);

// 1x1 transparent PNG
const PNG = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='), (ch) =>
  ch.charCodeAt(0),
);

async function main() {
  section('Health and protection');
  const health = await call('GET', '/api/health');
  check('health endpoint responds', health.status === 200 && health.json.ok, health.json);

  for (const [m, p] of [
    ['GET', '/api/admin/overview'],
    ['GET', '/api/admin/problems'],
    ['POST', '/api/admin/problems'],
    ['PUT', '/api/admin/settings'],
    ['POST', '/api/admin/assets'],
    ['PUT', '/api/admin/daily/2099-01-01'],
    ['DELETE', '/api/admin/problems/1'],
  ]) {
    const r = await call(m, p, { body: m === 'GET' ? undefined : {} });
    check(`${m} ${p} rejects anonymous callers (401)`, r.status === 401, r.status);
  }
  const forged = await call('GET', '/api/admin/overview', { token: 'eyJ2IjoxfQ.forgedsignature' });
  check('forged admin token rejected', forged.status === 401);

  const badLogin = await call('POST', '/api/admin/login', { body: { password: 'definitely-wrong' } });
  check('wrong password rejected', badLogin.status === 401, badLogin.json);
  const login = await call('POST', '/api/admin/login', { body: { password: PASSWORD } });
  check('publisher can sign in', login.status === 200 && login.json.token, login.json);
  const T = login.json.token;

  const cats = await call('GET', '/api/admin/categories', { token: T });
  check('10+ categories seeded', cats.json.items.length >= 10, cats.json);
  const catId = cats.json.items.find((c) => c.slug === 'number-theory').id;
  const geoId = cats.json.items.find((c) => c.slug === 'geometry').id;

  section('Problem creation, drafts, preview and publication');
  const mcqBody = {
    title: '[e2e] Units digit of a power',
    statement: 'What is the units digit of $7^{2026}$?',
    category_id: catId,
    difficulty: 2,
    question_type: 'mcq',
    options: ['1', '3', '7', '9'],
    correct_option: 'D',
    explanation: 'Units digits of powers of 7 cycle with period 4: 7, 9, 3, 1. Since $2026 \\equiv 2 \\pmod 4$, the digit is 9.',
    featured: true,
  };
  const mcq = await call('POST', '/api/admin/problems', { token: T, body: mcqBody });
  check('create MCQ draft', mcq.status === 201 && mcq.json.problem.state === 'draft', mcq.json);
  check('draft has no public number yet', mcq.json.problem.number === null);
  created.push(mcq.json.problem.id);
  const mcqId = mcq.json.problem.id;

  const invalid = await call('POST', '/api/admin/problems', { token: T, body: { ...mcqBody, correct_option: 'E' } });
  check('validation rejects a correct option that does not exist', invalid.status === 400, invalid.json);
  const noOpts = await call('POST', '/api/admin/problems', { token: T, body: { ...mcqBody, options: ['only one'] } });
  check('validation requires 2-5 options', noOpts.status === 400);

  const pubList0 = await call('GET', '/api/problems?q=%5Be2e%5D');
  check('drafts are not public', pubList0.json.items.length === 0, pubList0.json);

  const adminView = await call('GET', `/api/admin/problems/${mcqId}`, { token: T });
  check('publisher preview includes answer key', adminView.json.problem.correct_option === 'D');

  const pub = await call('POST', `/api/admin/problems/${mcqId}/publish`, { token: T, body: {} });
  check('publish assigns a permanent number', pub.status === 200 && Number.isInteger(pub.json.problem.number), pub.json);
  const mcqNum = pub.json.problem.number;

  const numBody = {
    title: '[e2e] Free-fall time',
    statement: 'A stone is dropped from $h = 45\\,\\text{m}$. Taking $g = 9.81\\,\\text{m/s}^2$, how many seconds until it lands?',
    category_id: geoId,
    difficulty: 3,
    question_type: 'numerical',
    numeric_answer: '3.0289',
    tolerance_mode: 'absolute',
    tolerance: 0.01,
    explanation: '$t = \\sqrt{2h/g} \\approx 3.029$ s.',
    publish: { mode: 'now' },
  };
  const num = await call('POST', '/api/admin/problems', { token: T, body: numBody });
  check('create + publish numerical problem in one request', num.status === 201 && num.json.problem.state === 'published', num.json);
  created.push(num.json.problem.id);
  const numNum = num.json.problem.number;
  check('numbers are sequential', numNum === mcqNum + 1, { mcqNum, numNum });

  const future = new Date(Date.now() + 3 * 86400_000).toISOString();
  const sched = await call('POST', '/api/admin/problems', {
    token: T,
    body: { ...numBody, title: '[e2e] Scheduled problem', publish: { mode: 'schedule', at: future } },
  });
  check('schedule publication', sched.status === 201 && sched.json.problem.state === 'scheduled', sched.json);
  created.push(sched.json.problem.id);
  const schedPublic = await call('GET', `/api/problems/${sched.json.problem.number}`);
  check('scheduled problem is not yet public', schedPublic.status === 404, schedPublic.status);

  section('Public problem data never exposes answers');
  const pd = await call('GET', `/api/problems/${mcqNum}`);
  check('published problem visible at its number', pd.status === 200 && pd.json.problem.title === mcqBody.title);
  const leak = JSON.stringify(pd.json);
  check('no correct_option / explanation before submission', !leak.includes('correct_option') && !leak.includes('cycle with period'), leak);
  check('reveal is null before submission', pd.json.reveal === null);
  const nd = await call('GET', `/api/problems/${numNum}`);
  check('numerical answer value not in public payload', !JSON.stringify(nd.json).includes('3.0289'));
  const list = await call('GET', '/api/problems?q=e2e&page_size=50');
  check(
    'archive search finds published problems',
    list.json.items.length === 2,
    list.json.items.map((i) => i.title),
  );
  check('archive list does not leak answers', !JSON.stringify(list.json).match(/3\.0289|correct_option/));
  const longQ = await call(
    'GET',
    '/api/problems?q=' + encodeURIComponent('a fairly long search phrase that exceeds fifty bytes easily ok'),
  );
  check('long search queries work', longQ.status === 200, longQ.json);
  const byNumber = await call('GET', `/api/problems?q=%23${String(mcqNum).padStart(4, '0')}`);
  check('search by #number', byNumber.json.items[0]?.number === mcqNum, byNumber.json);
  const filtered = await call('GET', '/api/problems?type=numerical&difficulty=3&q=e2e');
  check('filters by type and difficulty', filtered.json.items.length === 1 && filtered.json.items[0].number === numNum);
  const byCat = await call('GET', '/api/problems?category=number-theory&q=e2e');
  check('filters by category', byCat.json.items.length === 1 && byCat.json.items[0].number === mcqNum);

  section('Anonymous identities and submissions');
  const noId = await call('POST', `/api/problems/${mcqNum}/submit`, { body: { answer: 'D' } });
  check('submission requires a browser identity', noId.status === 401);
  const id1 = await call('POST', '/api/participants');
  check('create anonymous identity', id1.status === 201 && id1.json.token && id1.json.profile.handle, id1.json);
  const P1 = id1.json.token;
  const id2 = await call('POST', '/api/participants');
  const P2 = id2.json.token;
  const bogus = await call('POST', `/api/problems/${mcqNum}/submit`, {
    participant: P1.split('.')[0] + '.' + 'A'.repeat(43),
    body: { answer: 'D' },
  });
  check('tampered identity token rejected', bogus.status === 401);

  const badOpt = await call('POST', `/api/problems/${mcqNum}/submit`, { participant: P1, body: { answer: 'Z' } });
  check('invalid MCQ option rejected (400)', badOpt.status === 400);

  const s1 = await call('POST', `/api/problems/${mcqNum}/submit`, { participant: P1, body: { answer: 'D' } });
  check('correct MCQ answer verified', s1.status === 201 && s1.json.reveal.result.is_correct === true, s1.json);
  check('correct answer revealed', s1.json.reveal.correct_answer.option === 'D');
  check('explanation revealed', s1.json.reveal.explanation.includes('period 4'));
  check(
    'statistics updated (1 attempt, 1 correct)',
    s1.json.reveal.stats.attempts === 1 && s1.json.reveal.stats.correct === 1,
    s1.json.reveal.stats,
  );
  check('points awarded by difficulty', s1.json.reveal.result.points === 20);

  const again = await call('POST', `/api/problems/${mcqNum}/submit`, { participant: P1, body: { answer: 'A' } });
  check(
    'answer is locked after submission (409)',
    again.status === 409 && again.json.error.details.reveal.result.submitted_answer === 'D',
    again.json,
  );

  const s2 = await call('POST', `/api/problems/${mcqNum}/submit`, { participant: P2, body: { answer: 'b' } });
  check('incorrect MCQ answer verified', s2.status === 201 && s2.json.reveal.result.is_correct === false);
  check('correct answer revealed after incorrect attempt', s2.json.reveal.correct_answer.option === 'D');
  check('stats now 2 attempts / 1 correct', s2.json.reveal.stats.attempts === 2 && s2.json.reveal.stats.correct === 1);
  const dist = Object.fromEntries(s2.json.reveal.answer_distribution.map((d) => [d.answer, d.count]));
  check('answer distribution recorded', dist.B === 1 && dist.D === 1, dist);

  const after = await call('GET', `/api/problems/${mcqNum}`, { participant: P1 });
  check('revisiting shows the stored result', after.json.reveal?.result.is_correct === true);

  const nBad = await call('POST', `/api/problems/${numNum}/submit`, { participant: P1, body: { answer: 'three' } });
  check('non-numeric input rejected (400)', nBad.status === 400, nBad.json);
  const n1 = await call('POST', `/api/problems/${numNum}/submit`, { participant: P1, body: { answer: '3.03' } });
  check('numerical answer within tolerance accepted', n1.json.reveal?.result.is_correct === true, n1.json);
  const n2 = await call('POST', `/api/problems/${numNum}/submit`, { participant: P2, body: { answer: '3.05' } });
  check('numerical answer outside tolerance rejected', n2.json.reveal?.result.is_correct === false, n2.json);
  check(
    'numerical correct value revealed with tolerance',
    n2.json.reveal.correct_answer.value === '3.0289' && /±0\.01/.test(n2.json.reveal.correct_answer.tolerance_text),
  );

  const id3 = await call('POST', '/api/participants');
  const P3 = id3.json.token;
  const n3 = await call('POST', `/api/problems/${numNum}/submit`, { participant: P3, body: { answer: '30.289e-1' } });
  check('scientific notation accepted', n3.json.reveal?.result.is_correct === true, n3.json);
  const id4 = await call('POST', '/api/participants');
  const n4 = await call('POST', `/api/problems/${numNum}/submit`, { participant: id4.json.token, body: { answer: '-3.0289' } });
  check('negative value handled (incorrect here)', n4.json.reveal?.result.is_correct === false, n4.json);

  const solvedFilter = await call('GET', '/api/problems?q=e2e&progress=solved', { participant: P1 });
  check('solved filter uses server-side progress', solvedFilter.json.items.length === 2, solvedFilter.json.items);
  const incorrectFilter = await call('GET', '/api/problems?q=e2e&progress=incorrect', { participant: P2 });
  check('incorrect filter', incorrectFilter.json.items.length === 2);
  const unatt = await call('GET', '/api/problems?q=e2e&progress=unattempted', { participant: P3 });
  check('unattempted filter', unatt.json.items.length === 1 && unatt.json.items[0].number === mcqNum);

  section('Identity management');
  const rename = await call('PATCH', '/api/participants/me', { participant: P1, body: { handle: 'e2e Solver' } });
  check('rename identity', rename.json.profile?.handle === 'e2e Solver', rename.json);
  const clash = await call('PATCH', '/api/participants/me', { participant: P2, body: { handle: 'E2E solver' } });
  check('handles are unique (case-insensitive)', clash.status === 409);
  const badHandle = await call('PATCH', '/api/participants/me', { participant: P2, body: { handle: '<script>' } });
  check('handle validation', badHandle.status === 400);
  const me = await call('GET', '/api/participants/me', { participant: P1 });
  check(
    'profile standing: 2 solved, 60 points',
    me.json.profile.standing.solved === 2 && me.json.profile.standing.points === 60,
    me.json.profile.standing,
  );

  section('Leaderboard and statistics');
  const lb = await call('GET', '/api/leaderboard', { participant: P1 });
  const mine = lb.json.items.find((i) => i.handle === 'e2e Solver');
  check('leaderboard ranks participants by points', mine && mine.points === 60 && mine.solved === 2, lb.json.items);
  check('leaderboard returns own standing', lb.json.me?.points === 60);
  await call('PATCH', '/api/participants/me', { participant: P2, body: { show_on_leaderboard: false } });
  const lb2 = await call('GET', '/api/leaderboard');
  check('hidden identities are excluded', !lb2.json.items.some((i) => i.handle === id2.json.profile.handle));

  const stats = await call('GET', '/api/stats');
  check('platform stats include totals', stats.json.totals.submissions >= 6 && stats.json.difficulty.length === 5, stats.json.totals);
  check('stats include 30-day activity', stats.json.activity.length === 30);
  const ma = stats.json.most_attempted;
  check(
    'most attempted problems listed in descending order',
    ma.length > 0 && ma.every((p, i) => i === 0 || ma[i - 1].attempts >= p.attempts),
    ma,
  );
  const home = await call('GET', '/api/home');
  check('home aggregates load', home.status === 200 && Array.isArray(home.json.recent) && home.json.categories.length >= 10);
  check(
    'featured problems include flagged problem',
    home.json.featured.some((p) => p.number === mcqNum),
  );

  section('Daily challenge');
  const d = await call('GET', '/api/daily');
  check('a daily challenge is selected automatically', d.status === 200 && d.json.problem && d.json.source, d.json);
  const d2 = await call('GET', '/api/daily');
  check('selection is stable within the day', d2.json.problem.number === d.json.problem.number);
  const ov = await call('GET', '/api/admin/daily', { token: T });
  const today = ov.json.today;
  const put = await call('PUT', `/api/admin/daily/${today}`, { token: T, body: { problem_id: mcqId } });
  check('publisher can override today', put.status === 200, put.json);
  const d3 = await call('GET', '/api/daily');
  check('override takes effect', d3.json.problem.number === mcqNum && d3.json.source === 'override', d3.json);
  check('daily participation counted', d3.json.participation.attempts >= 2, d3.json.participation);
  const draftOverride = await call('PUT', `/api/admin/daily/${today}`, { token: T, body: { problem_id: sched.json.problem.id } });
  check('cannot feature a problem scheduled after that day', draftOverride.status === 400);
  const past = await call('PUT', '/api/admin/daily/2000-01-01', { token: T, body: { problem_id: mcqId } });
  check('past dates cannot be changed', past.status === 400);
  const reset = await call('DELETE', `/api/admin/daily/${today}`, { token: T });
  check('reset to automatic', reset.status === 200);
  const arch = await call('GET', '/api/daily/archive');
  check('daily archive endpoint responds', arch.status === 200 && Array.isArray(arch.json.items));

  section('Image uploads (R2)');
  const fd = new FormData();
  fd.append('file', new Blob([PNG], { type: 'image/png' }), 'dot.png');
  fd.append('alt', 'A single dot');
  fd.append('problem_id', String(mcqId));
  const up = await call('POST', '/api/admin/assets', { token: T, body: fd });
  check('upload PNG', up.status === 201 && up.json.asset.content_type === 'image/png', up.json);
  const img = await call('GET', up.json.asset.url, { raw: true });
  const bytes = new Uint8Array(await img.arrayBuffer());
  check(
    'image served from R2 with correct type',
    img.status === 200 && img.headers.get('content-type') === 'image/png' && bytes.length === PNG.length,
  );
  check(
    'asset has immutable caching + nosniff',
    /immutable/.test(img.headers.get('cache-control')) && img.headers.get('x-content-type-options') === 'nosniff',
  );
  const pdAssets = await call('GET', `/api/problems/${mcqNum}`);
  check('attached image appears on the problem', pdAssets.json.problem.assets.length === 1);

  const fake = new FormData();
  fake.append('file', new Blob(['<html><script>alert(1)</script>'], { type: 'image/png' }), 'evil.png');
  const fakeUp = await call('POST', '/api/admin/assets', { token: T, body: fake });
  check('non-image disguised as PNG rejected (415)', fakeUp.status === 415, fakeUp.json);
  const svg = new FormData();
  svg.append('file', new Blob(['<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"></svg>'], { type: 'image/svg+xml' }), 'x.svg');
  const svgUp = await call('POST', '/api/admin/assets', { token: T, body: svg });
  check('unsafe SVG rejected', svgUp.status === 415, svgUp.json);
  const okSvg = new FormData();
  okSvg.append(
    'file',
    new Blob(['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4"/></svg>']),
    'c.svg',
  );
  const okSvgUp = await call('POST', '/api/admin/assets', { token: T, body: okSvg });
  check('clean SVG accepted', okSvgUp.status === 201, okSvgUp.json);
  const svgRes = await call('GET', okSvgUp.json.asset.url, { raw: true });
  check('SVG served with sandbox CSP', /sandbox/.test(svgRes.headers.get('content-security-policy') ?? ''));
  await svgRes.arrayBuffer();
  const traversal = await call('GET', '/api/assets/..%2F..%2Fetc%2Fpasswd');
  check('asset path traversal rejected', traversal.status === 404);
  const delAsset = await call('DELETE', `/api/admin/assets/${okSvgUp.json.asset.id}`, { token: T });
  check('delete unused asset', delAsset.status === 200);

  section('Editing, regrading and archiving');
  const edit = await call('PUT', `/api/admin/problems/${mcqId}`, {
    token: T,
    body: { ...mcqBody, title: '[e2e] Units digit of a power (edited)', correct_option: 'B' },
  });
  check('edit problem', edit.status === 200 && edit.json.problem.title.endsWith('(edited)'), edit.json);
  check('changing the answer key regrades submissions', edit.json.regraded === 2, edit.json.regraded);
  const regraded = await call('GET', `/api/problems/${mcqNum}`, { participant: P2 });
  check('previously wrong answer now correct', regraded.json.reveal.result.is_correct === true);
  check('counters recomputed', regraded.json.stats.correct === 1 && regraded.json.stats.attempts === 2);
  const typeChange = await call('PUT', `/api/admin/problems/${mcqId}`, { token: T, body: { ...numBody, publish: undefined } });
  check('question type locked once answered', typeChange.status === 409);

  const archived = await call('POST', `/api/admin/problems/${numId()}/archive`, { token: T });
  check('archive problem', archived.json.problem.state === 'archived');
  const archPublic = await call('GET', `/api/problems/${numNum}`);
  check('archived problem shows as archived', archPublic.json.problem.archived === true);
  const archSubmit = await call('POST', `/api/problems/${numNum}/submit`, { participant: P2, body: { answer: '3' } });
  check('archived problem refuses answers (410)', archSubmit.status === 410);
  const listAfter = await call('GET', '/api/problems?q=e2e');
  check('archived problem removed from archive list', !listAfter.json.items.some((i) => i.number === numNum));

  section('Deletion never reuses numbers');
  const del = await call('DELETE', `/api/admin/problems/${mcqId}`, { token: T });
  check('delete problem', del.status === 200 && del.json.retired_number === mcqNum);
  created.splice(created.indexOf(mcqId), 1);
  const gone = await call('GET', `/api/problems/${mcqNum}`);
  check('deleted problem is gone', gone.status === 404);
  const fresh = await call('POST', '/api/admin/problems', { token: T, body: { ...numBody, title: '[e2e] After delete' } });
  created.push(fresh.json.problem.id);
  check(
    'new problem gets a new number, not the deleted one',
    fresh.json.problem.number > sched.json.problem.number && fresh.json.problem.number !== mcqNum,
    fresh.json.problem.number,
  );
  const lbAfter = await call('GET', '/api/participants/me', { participant: P1 });
  check('leaderboard points follow deletion', lbAfter.json.profile.standing.points === 40, lbAfter.json.profile.standing);

  section('Settings and sessions');
  const closed = await call('PUT', '/api/admin/settings', { token: T, body: { submissions_open: false } });
  check('close submissions', closed.json.settings.submissions_open === false);
  const blocked = await call('POST', `/api/problems/${fresh.json.problem.number}/submit`, { participant: P3, body: { answer: '3' } });
  check('closed submissions are refused (403)', blocked.status === 403);
  await call('PUT', '/api/admin/settings', { token: T, body: { submissions_open: true } });

  const forget = await call('DELETE', '/api/participants/me', { participant: P3 });
  check('identity can be forgotten', forget.status === 200);
  const forgotten = await call('GET', '/api/participants/me', { participant: P3 });
  check('forgotten identity no longer works', forgotten.status === 401);

  const cors = await fetch(API + '/api/home', { headers: { Origin: 'https://evil.example' } });
  check('CORS does not allow unknown origins', !cors.headers.get('access-control-allow-origin'));
  await cors.arrayBuffer();

  // Clean up and test logout-all last.
  for (const id of created) await call('DELETE', `/api/admin/problems/${id}`, { token: T });
  for (const p of [P1, P2, id4.json.token]) await call('DELETE', '/api/participants/me', { participant: p });
  const out = await call('POST', '/api/admin/logout-all', { token: T });
  check('sign out everywhere', out.status === 200);
  const afterOut = await call('GET', '/api/admin/session', { token: T });
  check('old session token revoked', afterOut.status === 401);

  function numId() {
    return num.json.problem.id;
  }
}

main()
  .catch((e) => {
    failed++;
    console.error(e);
  })
  .finally(() => {
    console.log(`\n${passed} passed, ${failed} failed`);
    process.exit(failed ? 1 : 0);
  });
