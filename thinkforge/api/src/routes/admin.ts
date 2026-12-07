import { Hono } from 'hono';
import { z } from 'zod';
import type { AnswerKeyRow, AppEnv, ProblemRow } from '../types';
import { buildOptions, parseNumericInput, verifyMcq, verifyNumeric } from '../lib/answers';
import { assertAuthConfigured, issueAdminToken, requireAdmin } from '../lib/auth';
import { formatNumber } from '../lib/constants';
import { verifyPassword } from '../lib/crypto';
import { addDays, ensureDailyProblemId, isIsoDate, localDate, dayWindow } from '../lib/daily';
import { ApiError, clientIp, intParam, notFound, nowIso, parseJson, parseQuery } from '../lib/http';
import { FROM_PROBLEMS, PROBLEM_COLUMNS, displayState, contains, parseOptions, successRate, visible } from '../lib/problems';
import { rateLimit } from '../lib/ratelimit';
import { getSettings, saveSettings } from '../lib/settings';
import { adminAssets } from './assets';

export const admin = new Hono<AppEnv>();

// ---------------------------------------------------------------------------
// Session
// ---------------------------------------------------------------------------
const loginBody = z.object({ password: z.string().min(1).max(256) });

admin.post('/login', async (c) => {
  const { secret, hash } = assertAuthConfigured(c.env);
  await rateLimit(c, 'login-ip', clientIp(c), 8, 900);
  const { password } = await parseJson(c, loginBody);
  if (!(await verifyPassword(password, hash))) {
    throw new ApiError(401, 'invalid_credentials', 'That password is not correct.');
  }
  const settings = await getSettings(c.env.DB);
  return c.json(await issueAdminToken(secret, settings.session_epoch));
});

// Everything below requires a valid publisher session.
admin.use('*', async (c, next) => {
  if (c.req.path === '/api/admin/login') return next();
  return requireAdmin(c, next);
});

admin.get('/session', (c) => c.json({ ok: true }));

admin.post('/logout-all', async (c) => {
  const settings = await getSettings(c.env.DB);
  await saveSettings(c.env.DB, { session_epoch: settings.session_epoch + 1 });
  return c.json({ ok: true });
});

admin.route('/assets', adminAssets);

// ---------------------------------------------------------------------------
// Problems
// ---------------------------------------------------------------------------
const problemInput = z
  .object({
    title: z.string().trim().min(1, 'Add a title.').max(200),
    statement: z.string().trim().min(1, 'Write the problem statement.').max(50_000),
    category_id: z.number().int().positive('Choose a field.'),
    difficulty: z.number().int().min(1).max(5),
    question_type: z.enum(['mcq', 'numerical']),
    options: z.array(z.string().trim().min(1, 'Options cannot be empty.').max(5000)).min(2).max(5).optional(),
    correct_option: z.enum(['A', 'B', 'C', 'D', 'E']).optional(),
    numeric_answer: z.string().trim().max(64).optional(),
    tolerance_mode: z.enum(['exact', 'absolute', 'relative']).default('exact'),
    tolerance: z.number().min(0).max(1e15).default(0),
    explanation: z.string().max(100_000).default(''),
    featured: z.boolean().default(false),
    publish: z.object({ mode: z.enum(['draft', 'now', 'schedule']), at: z.string().datetime({ offset: true }).optional() }).optional(),
  })
  .superRefine((v, ctx) => {
    if (v.question_type === 'mcq') {
      if (!v.options || v.options.length < 2) {
        ctx.addIssue({ code: 'custom', path: ['options'], message: 'Add between 2 and 5 options.' });
      } else if (!v.correct_option || 'ABCDE'.indexOf(v.correct_option) >= v.options.length) {
        ctx.addIssue({ code: 'custom', path: ['correct_option'], message: 'Mark one of the options as correct.' });
      }
    } else {
      if (!v.numeric_answer || !parseNumericInput(v.numeric_answer)) {
        ctx.addIssue({ code: 'custom', path: ['numeric_answer'], message: 'Enter the correct answer as a number.' });
      }
      if (v.tolerance_mode === 'relative' && v.tolerance > 1) {
        ctx.addIssue({ code: 'custom', path: ['tolerance'], message: 'Relative tolerance is a fraction (0.01 = 1%).' });
      }
    }
    if (v.publish?.mode === 'schedule' && !v.publish.at) {
      ctx.addIssue({ code: 'custom', path: ['publish', 'at'], message: 'Choose a publication date and time.' });
    }
  });

type ProblemInput = z.infer<typeof problemInput>;

function keyFields(v: ProblemInput) {
  if (v.question_type === 'mcq') {
    return { correct_option: v.correct_option!, numeric_value: null, tolerance_mode: null, tolerance: null };
  }
  return {
    correct_option: null,
    numeric_value: parseNumericInput(v.numeric_answer!)!.canonical,
    tolerance_mode: v.tolerance_mode,
    tolerance: v.tolerance_mode === 'exact' ? 0 : v.tolerance,
  };
}

async function assertCategory(db: D1Database, id: number) {
  const row = await db.prepare('SELECT id FROM categories WHERE id = ?1').bind(id).first();
  if (!row) throw new ApiError(400, 'validation_error', 'Choose a valid field.', [{ path: 'category_id', message: 'Unknown field.' }]);
}

async function loadAdminProblem(db: D1Database, id: number) {
  const row = await db.prepare(`SELECT ${PROBLEM_COLUMNS} ${FROM_PROBLEMS} WHERE p.id = ?1`).bind(id).first<ProblemRow>();
  if (!row) throw notFound('Problem');
  const key = await db.prepare('SELECT * FROM answer_keys WHERE problem_id = ?1').bind(id).first<AnswerKeyRow>();
  const { results: assets } = await db
    .prepare('SELECT id, r2_key, alt_text, content_type, original_name FROM uploaded_assets WHERE problem_id = ?1 ORDER BY created_at')
    .bind(id)
    .all();
  const now = nowIso();
  return {
    id: row.id,
    number: row.number,
    number_label: formatNumber(row.number),
    title: row.title,
    statement: row.statement,
    category_id: row.category_id,
    category: { slug: row.category_slug, name: row.category_name },
    difficulty: row.difficulty,
    question_type: row.question_type,
    options: parseOptions(row.options_json),
    correct_option: key?.correct_option ?? null,
    numeric_answer: key?.numeric_value ?? null,
    tolerance_mode: key?.tolerance_mode ?? 'exact',
    tolerance: key?.tolerance ?? 0,
    explanation: row.explanation,
    featured: row.featured === 1,
    status: row.status,
    state: displayState(row, now),
    published_at: row.published_at,
    attempts: row.attempts,
    correct: row.correct,
    success_rate: successRate(row.attempts, row.correct),
    created_at: row.created_at,
    updated_at: row.updated_at,
    assets: (assets as { r2_key: string }[]).map((a) => ({ ...a, url: `/api/assets/${a.r2_key}` })),
  };
}

async function publishProblem(db: D1Database, id: number, at: string | null) {
  const now = nowIso();
  const when = at ? new Date(at).toISOString() : now;
  const key = await db.prepare('SELECT 1 FROM answer_keys WHERE problem_id = ?1').bind(id).first();
  if (!key) throw new ApiError(409, 'missing_answer', 'Set the correct answer before publishing.');
  await db.batch([
    db.prepare('INSERT OR IGNORE INTO problem_number_registry (problem_id, assigned_at) VALUES (?1, ?2)').bind(id, now),
    db
      .prepare(
        `UPDATE problems SET
           number = COALESCE(number, (SELECT number FROM problem_number_registry WHERE problem_id = ?1)),
           status = 'published', published_at = ?3, updated_at = ?2
         WHERE id = ?1`,
      )
      .bind(id, now, when),
  ]);
}

async function applyPublish(db: D1Database, id: number, publish: ProblemInput['publish']) {
  if (!publish) return;
  if (publish.mode === 'now') await publishProblem(db, id, null);
  else if (publish.mode === 'schedule') await publishProblem(db, id, publish.at!);
  else
    await db
      .prepare(`UPDATE problems SET status = 'draft', published_at = NULL, updated_at = ?2 WHERE id = ?1 AND status != 'archived'`)
      .bind(id, nowIso())
      .run();
}

/** Re-evaluate every stored submission against the current answer key; returns how many changed. */
async function regrade(db: D1Database, id: number): Promise<number> {
  const row = await db.prepare('SELECT question_type, options_json FROM problems WHERE id = ?1').bind(id).first<ProblemRow>();
  const key = await db.prepare('SELECT * FROM answer_keys WHERE problem_id = ?1').bind(id).first<AnswerKeyRow>();
  if (!row || !key) return 0;
  const { results } = await db
    .prepare('SELECT id, answer, is_correct FROM submissions WHERE problem_id = ?1')
    .bind(id)
    .all<{ id: number; answer: string; is_correct: number }>();
  const options = parseOptions(row.options_json);
  const changedToCorrect: number[] = [];
  const changedToIncorrect: number[] = [];
  for (const s of results) {
    const ok =
      row.question_type === 'mcq'
        ? (verifyMcq(options, key.correct_option ?? '', s.answer)?.correct ?? false)
        : (verifyNumeric({ value: key.numeric_value ?? '', mode: key.tolerance_mode ?? 'exact', tolerance: key.tolerance ?? 0 }, s.answer)
            ?.correct ?? false);
    if (ok && s.is_correct === 0) changedToCorrect.push(s.id);
    if (!ok && s.is_correct === 1) changedToIncorrect.push(s.id);
  }
  const stmts: D1PreparedStatement[] = [];
  for (const [ids, value] of [
    [changedToCorrect, 1],
    [changedToIncorrect, 0],
  ] as const) {
    for (let i = 0; i < ids.length; i += 90) {
      const chunk = ids.slice(i, i + 90);
      stmts.push(db.prepare(`UPDATE submissions SET is_correct = ${value} WHERE id IN (${chunk.map(() => '?').join(',')})`).bind(...chunk));
    }
  }
  stmts.push(
    db
      .prepare(
        `UPDATE problems SET
           attempts = (SELECT COUNT(*) FROM submissions WHERE problem_id = ?1),
           correct  = (SELECT COUNT(*) FROM submissions WHERE problem_id = ?1 AND is_correct = 1)
         WHERE id = ?1`,
      )
      .bind(id),
  );
  await db.batch(stmts);
  return changedToCorrect.length + changedToIncorrect.length;
}

const adminListQuery = z.object({
  q: z.string().trim().max(100).optional(),
  state: z.enum(['all', 'draft', 'scheduled', 'published', 'archived']).default('all'),
  category_id: z.coerce.number().int().positive().optional(),
  page: z.coerce.number().int().min(1).default(1),
  page_size: z.coerce.number().int().min(1).max(100).default(50),
});

admin.get('/problems', async (c) => {
  const q = parseQuery(c, adminListQuery);
  const now = nowIso();
  const where: string[] = ['1'];
  const params: unknown[] = [];
  if (q.q) {
    const num = /^#?0*(\d{1,7})$/.exec(q.q);
    if (num) {
      where.push('(p.number = ? OR p.id = ?)');
      params.push(Number(num[1]), Number(num[1]));
    } else {
      where.push(`(${contains('p.title')} OR ${contains('p.statement')})`);
      params.push(q.q, q.q);
    }
  }
  if (q.category_id) {
    where.push('p.category_id = ?');
    params.push(q.category_id);
  }
  if (q.state === 'draft') where.push(`p.status = 'draft'`);
  if (q.state === 'archived') where.push(`p.status = 'archived'`);
  if (q.state === 'published') {
    where.push(`p.status = 'published' AND p.published_at <= ?`);
    params.push(now);
  }
  if (q.state === 'scheduled') {
    where.push(`p.status = 'published' AND p.published_at > ?`);
    params.push(now);
  }
  const whereSql = where.join(' AND ');
  const total =
    (
      await c.env.DB.prepare(`SELECT COUNT(*) AS n ${FROM_PROBLEMS} WHERE ${whereSql}`)
        .bind(...params)
        .first<{ n: number }>()
    )?.n ?? 0;
  const { results } = await c.env.DB.prepare(
    `SELECT p.id, p.number, p.title, p.difficulty, p.question_type, p.status, p.published_at, p.featured,
            p.attempts, p.correct, p.updated_at, c.name AS category_name, c.slug AS category_slug
     ${FROM_PROBLEMS} WHERE ${whereSql}
     ORDER BY p.updated_at DESC LIMIT ? OFFSET ?`,
  )
    .bind(...params, q.page_size, (q.page - 1) * q.page_size)
    .all<ProblemRow>();
  return c.json({
    items: results.map((r) => ({
      id: r.id,
      number: r.number,
      number_label: formatNumber(r.number),
      title: r.title,
      category: { slug: r.category_slug, name: r.category_name },
      difficulty: r.difficulty,
      question_type: r.question_type,
      state: displayState(r, now),
      published_at: r.published_at,
      featured: r.featured === 1,
      attempts: r.attempts,
      correct: r.correct,
      success_rate: successRate(r.attempts, r.correct),
      updated_at: r.updated_at,
    })),
    total,
    page: q.page,
    page_size: q.page_size,
    total_pages: Math.max(1, Math.ceil(total / q.page_size)),
  });
});

admin.get('/problems/:id', async (c) => {
  return c.json({ problem: await loadAdminProblem(c.env.DB, intParam(c.req.param('id'))) });
});

admin.post('/problems', async (c) => {
  const v = await parseJson(c, problemInput);
  const db = c.env.DB;
  await assertCategory(db, v.category_id);
  const now = nowIso();
  const k = keyFields(v);
  const options = v.question_type === 'mcq' ? JSON.stringify(buildOptions(v.options!)) : null;
  const [ins] = await db.batch<{ id: number }>([
    db
      .prepare(
        `INSERT INTO problems (title, statement, category_id, difficulty, question_type, options_json, explanation,
                               status, featured, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 'draft', ?8, ?9, ?9) RETURNING id`,
      )
      .bind(v.title, v.statement, v.category_id, v.difficulty, v.question_type, options, v.explanation, v.featured ? 1 : 0, now),
    db
      .prepare(
        `INSERT INTO answer_keys (problem_id, correct_option, numeric_value, tolerance_mode, tolerance, updated_at)
         VALUES (last_insert_rowid(), ?1, ?2, ?3, ?4, ?5)`,
      )
      .bind(k.correct_option, k.numeric_value, k.tolerance_mode, k.tolerance, now),
  ]);
  const id = ins!.results[0]!.id;
  await applyPublish(db, id, v.publish);
  return c.json({ problem: await loadAdminProblem(db, id) }, 201);
});

admin.put('/problems/:id', async (c) => {
  const id = intParam(c.req.param('id'));
  const v = await parseJson(c, problemInput);
  const db = c.env.DB;
  const current = await db.prepare('SELECT * FROM problems WHERE id = ?1').bind(id).first<ProblemRow>();
  if (!current) throw notFound('Problem');
  await assertCategory(db, v.category_id);
  if (current.question_type !== v.question_type && current.attempts > 0) {
    throw new ApiError(
      409,
      'type_locked',
      'The question type cannot change after answers have been submitted. Archive this problem and create a new one.',
    );
  }
  const oldKey = await db.prepare('SELECT * FROM answer_keys WHERE problem_id = ?1').bind(id).first<AnswerKeyRow>();
  const now = nowIso();
  const k = keyFields(v);
  const options = v.question_type === 'mcq' ? JSON.stringify(buildOptions(v.options!)) : null;
  const keyChanged =
    !oldKey ||
    oldKey.correct_option !== k.correct_option ||
    oldKey.numeric_value !== k.numeric_value ||
    (oldKey.tolerance_mode ?? null) !== k.tolerance_mode ||
    (oldKey.tolerance ?? null) !== k.tolerance ||
    (current.options_json ?? null) !== options;

  await db.batch([
    db
      .prepare(
        `UPDATE problems SET title = ?2, statement = ?3, category_id = ?4, difficulty = ?5, question_type = ?6,
           options_json = ?7, explanation = ?8, featured = ?9, updated_at = ?10 WHERE id = ?1`,
      )
      .bind(id, v.title, v.statement, v.category_id, v.difficulty, v.question_type, options, v.explanation, v.featured ? 1 : 0, now),
    db
      .prepare(
        `INSERT INTO answer_keys (problem_id, correct_option, numeric_value, tolerance_mode, tolerance, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)
         ON CONFLICT(problem_id) DO UPDATE SET correct_option = excluded.correct_option, numeric_value = excluded.numeric_value,
           tolerance_mode = excluded.tolerance_mode, tolerance = excluded.tolerance, updated_at = excluded.updated_at`,
      )
      .bind(id, k.correct_option, k.numeric_value, k.tolerance_mode, k.tolerance, now),
  ]);
  const regraded = keyChanged && current.attempts > 0 ? await regrade(db, id) : 0;
  await applyPublish(db, id, v.publish);
  return c.json({ problem: await loadAdminProblem(db, id), regraded });
});

const publishBody = z.object({ at: z.string().datetime({ offset: true }).nullable().optional() });

admin.post('/problems/:id/publish', async (c) => {
  const id = intParam(c.req.param('id'));
  const { at } = await parseJson(c, publishBody);
  const exists = await c.env.DB.prepare('SELECT id FROM problems WHERE id = ?1').bind(id).first();
  if (!exists) throw notFound('Problem');
  await publishProblem(c.env.DB, id, at ?? null);
  return c.json({ problem: await loadAdminProblem(c.env.DB, id) });
});

for (const [action, sql] of [
  ['unpublish', `UPDATE problems SET status = 'draft', published_at = NULL, updated_at = ?2 WHERE id = ?1`],
  ['archive', `UPDATE problems SET status = 'archived', updated_at = ?2 WHERE id = ?1`],
  ['restore', `UPDATE problems SET status = 'draft', published_at = NULL, updated_at = ?2 WHERE id = ?1 AND status = 'archived'`],
] as const) {
  admin.post(`/problems/:id/${action}`, async (c) => {
    const id = intParam(c.req.param('id'));
    const res = await c.env.DB.prepare(sql).bind(id, nowIso()).run();
    if (!res.meta.changes) throw notFound('Problem');
    return c.json({ problem: await loadAdminProblem(c.env.DB, id) });
  });
}

admin.delete('/problems/:id', async (c) => {
  const id = intParam(c.req.param('id'));
  const row = await c.env.DB.prepare('SELECT id, number FROM problems WHERE id = ?1')
    .bind(id)
    .first<{ id: number; number: number | null }>();
  if (!row) throw notFound('Problem');
  // Submissions, answer key and daily entries cascade; the number stays retired in problem_number_registry.
  await c.env.DB.prepare('DELETE FROM problems WHERE id = ?1').bind(id).run();
  return c.json({ ok: true, retired_number: row.number });
});

const verifyBody = z.object({
  question_type: z.enum(['mcq', 'numerical']),
  options: z.array(z.string()).max(5).optional(),
  correct_option: z.enum(['A', 'B', 'C', 'D', 'E']).optional(),
  numeric_answer: z.string().max(64).optional(),
  tolerance_mode: z.enum(['exact', 'absolute', 'relative']).default('exact'),
  tolerance: z.number().min(0).default(0),
  input: z.string().max(64),
});

/** Lets the publisher try answers against an unsaved answer key. Nothing is recorded. */
admin.post('/verify-test', async (c) => {
  const v = await parseJson(c, verifyBody);
  if (v.question_type === 'mcq') {
    const r = verifyMcq(buildOptions(v.options ?? []), v.correct_option ?? '', v.input);
    return c.json(r ? { valid: true, correct: r.correct } : { valid: false, message: 'Not one of the options.' });
  }
  if (!v.numeric_answer || !parseNumericInput(v.numeric_answer)) {
    return c.json({ valid: false, message: 'Set a valid correct answer first.' });
  }
  const r = verifyNumeric({ value: v.numeric_answer, mode: v.tolerance_mode, tolerance: v.tolerance }, v.input);
  return c.json(
    r ? { valid: true, correct: r.correct, interpreted_as: r.parsed.canonical } : { valid: false, message: 'Not a recognised number.' },
  );
});

// ---------------------------------------------------------------------------
// Overview
// ---------------------------------------------------------------------------
admin.get('/overview', async (c) => {
  const db = c.env.DB;
  const now = nowIso();
  const settings = await getSettings(db);
  const today = localDate(settings.daily_utc_offset_minutes);
  await ensureDailyProblemId(db, today, today, settings, now);
  const [counts, subs, upcoming, drafts, daily] = await Promise.all([
    db
      .prepare(
        `SELECT
           SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END) AS draft,
           SUM(CASE WHEN status = 'published' AND published_at > ?1 THEN 1 ELSE 0 END) AS scheduled,
           SUM(CASE WHEN status = 'published' AND published_at <= ?1 THEN 1 ELSE 0 END) AS published,
           SUM(CASE WHEN status = 'archived' THEN 1 ELSE 0 END) AS archived
         FROM problems`,
      )
      .bind(now)
      .first<Record<string, number | null>>(),
    db
      .prepare(
        `SELECT COUNT(*) AS total, COALESCE(SUM(is_correct),0) AS correct,
                SUM(CASE WHEN created_at >= ?1 THEN 1 ELSE 0 END) AS last_24h
         FROM submissions`,
      )
      .bind(new Date(Date.now() - 86_400_000).toISOString())
      .first<{ total: number; correct: number; last_24h: number | null }>(),
    db
      .prepare(
        `SELECT id, number, title, published_at FROM problems WHERE status = 'published' AND published_at > ?1 ORDER BY published_at LIMIT 5`,
      )
      .bind(now)
      .all(),
    db.prepare(`SELECT id, title, updated_at FROM problems WHERE status = 'draft' ORDER BY updated_at DESC LIMIT 5`).all(),
    db
      .prepare(
        `SELECT dc.challenge_date, dc.source, p.id, p.number, p.title FROM daily_challenges dc
         JOIN problems p ON p.id = dc.problem_id WHERE dc.challenge_date = ?1`,
      )
      .bind(today)
      .first(),
  ]);
  return c.json({
    counts: {
      draft: counts?.draft ?? 0,
      scheduled: counts?.scheduled ?? 0,
      published: counts?.published ?? 0,
      archived: counts?.archived ?? 0,
    },
    submissions: { total: subs?.total ?? 0, correct: subs?.correct ?? 0, last_24h: subs?.last_24h ?? 0 },
    upcoming: upcoming.results,
    drafts: drafts.results,
    daily,
    today,
  });
});

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------
const categoryBody = z.object({
  name: z.string().trim().min(1).max(80),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use lowercase letters, digits and single dashes.')
    .max(64)
    .optional(),
  description: z.string().trim().max(500).default(''),
  sort_order: z.number().int().min(0).max(10_000).default(100),
});

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64) || 'category';

admin.get('/categories', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT c.*, COUNT(p.id) AS problems FROM categories c LEFT JOIN problems p ON p.category_id = c.id
     GROUP BY c.id ORDER BY c.sort_order, c.name`,
  ).all();
  return c.json({ items: results });
});

admin.post('/categories', async (c) => {
  const v = await parseJson(c, categoryBody);
  try {
    const row = await c.env.DB.prepare(
      `INSERT INTO categories (slug, name, description, sort_order, created_at) VALUES (?1, ?2, ?3, ?4, ?5) RETURNING *`,
    )
      .bind(v.slug ?? slugify(v.name), v.name, v.description, v.sort_order, nowIso())
      .first();
    return c.json({ category: row }, 201);
  } catch (err) {
    if (String(err).includes('UNIQUE')) throw new ApiError(409, 'duplicate', 'A category with that name or slug already exists.');
    throw err;
  }
});

admin.put('/categories/:id', async (c) => {
  const id = intParam(c.req.param('id'));
  const v = await parseJson(c, categoryBody);
  try {
    const row = await c.env.DB.prepare(
      `UPDATE categories SET name = ?2, slug = ?3, description = ?4, sort_order = ?5 WHERE id = ?1 RETURNING *`,
    )
      .bind(id, v.name, v.slug ?? slugify(v.name), v.description, v.sort_order)
      .first();
    if (!row) throw notFound('Category');
    return c.json({ category: row });
  } catch (err) {
    if (String(err).includes('UNIQUE')) throw new ApiError(409, 'duplicate', 'A category with that name or slug already exists.');
    throw err;
  }
});

admin.delete('/categories/:id', async (c) => {
  const id = intParam(c.req.param('id'));
  const used = await c.env.DB.prepare('SELECT COUNT(*) AS n FROM problems WHERE category_id = ?1').bind(id).first<{ n: number }>();
  if (used && used.n > 0) {
    throw new ApiError(409, 'category_in_use', `This category has ${used.n} problem(s). Move them to another category first.`);
  }
  const res = await c.env.DB.prepare('DELETE FROM categories WHERE id = ?1').bind(id).run();
  if (!res.meta.changes) throw notFound('Category');
  return c.json({ ok: true });
});

// ---------------------------------------------------------------------------
// Daily challenge schedule
// ---------------------------------------------------------------------------
admin.get('/daily', async (c) => {
  const db = c.env.DB;
  const settings = await getSettings(db);
  const now = nowIso();
  const today = localDate(settings.daily_utc_offset_minutes);
  await ensureDailyProblemId(db, today, today, settings, now);
  const from = c.req.query('from');
  const to = c.req.query('to');
  const start = from && isIsoDate(from) ? from : addDays(today, -14);
  const end = to && isIsoDate(to) ? to : addDays(today, 14);
  const { results } = await db
    .prepare(
      `SELECT dc.challenge_date, dc.source, p.id, p.number, p.title, p.difficulty, p.status, p.published_at,
              (${visible('?3')}) AS is_visible
       FROM daily_challenges dc JOIN problems p ON p.id = dc.problem_id
       WHERE dc.challenge_date BETWEEN ?1 AND ?2`,
    )
    .bind(start, end, now)
    .all<{
      challenge_date: string;
      source: string;
      id: number;
      number: number | null;
      title: string;
      difficulty: number;
      is_visible: number;
    }>();
  const byDate = new Map(results.map((r) => [r.challenge_date, r]));
  const days: unknown[] = [];
  for (let d = end; d >= start; d = addDays(d, -1)) {
    const r = byDate.get(d);
    days.push({
      date: d,
      is_today: d === today,
      is_past: d < today,
      entry: r
        ? {
            source: r.source,
            problem: { id: r.id, number: r.number, number_label: formatNumber(r.number), title: r.title, difficulty: r.difficulty },
            visible: r.is_visible === 1,
          }
        : null,
    });
  }
  return c.json({ today, auto_rotation: settings.daily_auto_rotation, offset_minutes: settings.daily_utc_offset_minutes, days });
});

const overrideBody = z.object({ problem_id: z.number().int().positive() });

admin.put('/daily/:date', async (c) => {
  const date = c.req.param('date');
  if (!isIsoDate(date)) throw new ApiError(400, 'invalid_date', 'Use a date in YYYY-MM-DD format.');
  const settings = await getSettings(c.env.DB);
  const today = localDate(settings.daily_utc_offset_minutes);
  if (date < today) throw new ApiError(400, 'past_date', 'Past daily challenges cannot be changed.');
  const { problem_id } = await parseJson(c, overrideBody);
  const p = await c.env.DB.prepare('SELECT id, status, published_at FROM problems WHERE id = ?1')
    .bind(problem_id)
    .first<{ id: number; status: string; published_at: string | null }>();
  if (!p) throw notFound('Problem');
  const dayEnd = dayWindow(date, settings.daily_utc_offset_minutes).end;
  if (p.status !== 'published' || !p.published_at || p.published_at >= dayEnd) {
    throw new ApiError(400, 'not_published', 'Only problems published (or scheduled) before that day can be featured.');
  }
  await c.env.DB.prepare(
    `INSERT INTO daily_challenges (challenge_date, problem_id, source, created_at) VALUES (?1, ?2, 'override', ?3)
     ON CONFLICT(challenge_date) DO UPDATE SET problem_id = excluded.problem_id, source = 'override', created_at = excluded.created_at`,
  )
    .bind(date, problem_id, nowIso())
    .run();
  return c.json({ ok: true });
});

admin.delete('/daily/:date', async (c) => {
  const date = c.req.param('date');
  if (!isIsoDate(date)) throw new ApiError(400, 'invalid_date', 'Use a date in YYYY-MM-DD format.');
  const settings = await getSettings(c.env.DB);
  if (date < localDate(settings.daily_utc_offset_minutes)) {
    throw new ApiError(400, 'past_date', 'Past daily challenges cannot be changed.');
  }
  await c.env.DB.prepare('DELETE FROM daily_challenges WHERE challenge_date = ?1').bind(date).run();
  return c.json({ ok: true });
});

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------
const settingsBody = z.object({
  daily_auto_rotation: z.boolean().optional(),
  daily_repeat_window_days: z.number().int().min(0).max(3650).optional(),
  daily_utc_offset_minutes: z.number().int().min(-720).max(840).optional(),
  submissions_open: z.boolean().optional(),
  leaderboard_enabled: z.boolean().optional(),
  site_announcement: z.string().trim().max(280).optional(),
});

admin.get('/settings', async (c) => {
  const { session_epoch: _epoch, ...rest } = await getSettings(c.env.DB);
  return c.json({ settings: rest });
});

admin.put('/settings', async (c) => {
  const patch = await parseJson(c, settingsBody);
  await saveSettings(c.env.DB, patch);
  const { session_epoch: _epoch, ...rest } = await getSettings(c.env.DB);
  return c.json({ settings: rest });
});
