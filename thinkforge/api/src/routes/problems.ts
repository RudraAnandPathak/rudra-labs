import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv, ProblemRow } from '../types';
import { verifyMcq, verifyNumeric } from '../lib/answers';
import { requireParticipant } from '../lib/auth';
import { ApiError, clientIp, intParam, notFound, nowIso, parseJson, parseQuery } from '../lib/http';
import {
  FROM_PROBLEMS,
  PROBLEM_COLUMNS,
  SUMMARY_COLUMNS,
  contains,
  parseOptions,
  toPublicDetail,
  toSummary,
  visible,
} from '../lib/problems';
import { rateLimit } from '../lib/ratelimit';
import { buildReveal, loadAnswerKey, problemStats, type SubmissionRow } from '../lib/reveal';
import { getSettings } from '../lib/settings';

export const problems = new Hono<AppEnv>();

const csvInts = z
  .string()
  .regex(/^[1-5](,[1-5])*$/)
  .transform((s) => [...new Set(s.split(',').map(Number))]);

const listQuery = z.object({
  q: z.string().trim().max(100).optional(),
  category: z
    .string()
    .regex(/^[a-z0-9-]{1,64}$/)
    .optional(),
  difficulty: csvInts.optional(),
  type: z.enum(['mcq', 'numerical']).optional(),
  from: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  to: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  progress: z.enum(['solved', 'incorrect', 'unattempted']).optional(),
  featured: z.enum(['1']).optional(),
  sort: z.enum(['newest', 'oldest', 'number', 'difficulty', 'most_solved', 'least_solved', 'most_attempted']).default('newest'),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  page_size: z.coerce.number().int().min(1).max(100).default(25),
});

const SORTS: Record<z.infer<typeof listQuery>['sort'], string> = {
  newest: 'p.published_at DESC, p.number DESC',
  oldest: 'p.published_at ASC, p.number ASC',
  number: 'p.number ASC',
  difficulty: 'p.difficulty DESC, p.number ASC',
  most_solved: 'p.correct DESC, p.number ASC',
  least_solved: '(CASE WHEN p.attempts = 0 THEN 1 ELSE 0 END), (CAST(p.correct AS REAL) / MAX(p.attempts, 1)) ASC, p.number ASC',
  most_attempted: 'p.attempts DESC, p.number ASC',
};

problems.get('/', async (c) => {
  const q = parseQuery(c, listQuery);
  const now = nowIso();
  const participant = c.var.participant;
  const where: string[] = [visible()];
  const params: unknown[] = [now];

  if (q.q) {
    const numMatch = /^#?0*(\d{1,7})$/.exec(q.q);
    if (numMatch) {
      where.push(`(p.number = ? OR ${contains('p.title')})`);
      params.push(Number(numMatch[1]), q.q);
    } else {
      where.push(`(${contains('p.title')} OR ${contains('p.statement')} OR ${contains('c.name')})`);
      params.push(q.q, q.q, q.q);
    }
  }
  if (q.category) {
    where.push('c.slug = ?');
    params.push(q.category);
  }
  if (q.difficulty?.length) {
    where.push(`p.difficulty IN (${q.difficulty.map(() => '?').join(',')})`);
    params.push(...q.difficulty);
  }
  if (q.type) {
    where.push('p.question_type = ?');
    params.push(q.type);
  }
  if (q.from) {
    where.push('p.published_at >= ?');
    params.push(`${q.from}T00:00:00.000Z`);
  }
  if (q.to) {
    where.push('p.published_at < ?');
    params.push(new Date(Date.parse(`${q.to}T00:00:00Z`) + 86_400_000).toISOString());
  }
  if (q.featured) where.push('p.featured = 1');

  let join = '';
  const joinParams: unknown[] = [];
  if (participant) {
    join = 'LEFT JOIN submissions ms ON ms.problem_id = p.id AND ms.participant_id = ?';
    joinParams.push(participant.id);
    if (q.progress === 'solved') where.push('ms.is_correct = 1');
    if (q.progress === 'incorrect') where.push('ms.is_correct = 0');
    if (q.progress === 'unattempted') where.push('ms.id IS NULL');
  } else if (q.progress === 'solved' || q.progress === 'incorrect') {
    // No identity yet => nothing solved.
    where.push('0');
  }

  const whereSql = where.join(' AND ');
  const offset = (q.page - 1) * q.page_size;
  const [countRow, rows] = await Promise.all([
    c.env.DB.prepare(`SELECT COUNT(*) AS total ${FROM_PROBLEMS} ${join} WHERE ${whereSql}`)
      .bind(...joinParams, ...params)
      .first<{ total: number }>(),
    c.env.DB.prepare(
      `SELECT ${SUMMARY_COLUMNS}${participant ? ', ms.is_correct AS my_result' : ''}
       ${FROM_PROBLEMS} ${join} WHERE ${whereSql}
       ORDER BY ${SORTS[q.sort]} LIMIT ? OFFSET ?`,
    )
      .bind(...joinParams, ...params, q.page_size, offset)
      .all<ProblemRow & { my_result?: number | null }>(),
  ]);

  const total = countRow?.total ?? 0;
  return c.json({
    items: rows.results.map((r) => toSummary(r, participant ? { my_result: r.my_result ?? null } : {})),
    page: q.page,
    page_size: q.page_size,
    total,
    total_pages: Math.max(1, Math.ceil(total / q.page_size)),
  });
});

async function loadByNumber(db: D1Database, number: number, now: string): Promise<ProblemRow | null> {
  return db
    .prepare(
      `SELECT ${PROBLEM_COLUMNS} ${FROM_PROBLEMS}
       WHERE p.number = ?1 AND ((${visible('?2')}) OR p.status = 'archived')`,
    )
    .bind(number, now)
    .first<ProblemRow>();
}

async function loadSubmission(db: D1Database, problemId: number, participantId: string) {
  return db
    .prepare('SELECT answer, is_correct, created_at FROM submissions WHERE problem_id = ?1 AND participant_id = ?2')
    .bind(problemId, participantId)
    .first<SubmissionRow>();
}

async function problemAssets(db: D1Database, problemId: number) {
  const { results } = await db
    .prepare(`SELECT r2_key, alt_text, content_type FROM uploaded_assets WHERE problem_id = ?1 ORDER BY created_at`)
    .bind(problemId)
    .all<{ r2_key: string; alt_text: string; content_type: string }>();
  return results.map((a) => ({ key: a.r2_key, alt: a.alt_text, content_type: a.content_type }));
}

problems.get('/:number', async (c) => {
  const number = intParam(c.req.param('number'), 'problem number');
  const now = nowIso();
  const row = await loadByNumber(c.env.DB, number, now);
  if (!row) throw notFound('Problem');

  const participant = c.var.participant;
  const [assets, stats, submission] = await Promise.all([
    problemAssets(c.env.DB, row.id),
    problemStats(c.env.DB, row),
    participant ? loadSubmission(c.env.DB, row.id, participant.id) : Promise.resolve(null),
  ]);

  const dailyRow = await c.env.DB.prepare(
    'SELECT challenge_date FROM daily_challenges WHERE problem_id = ?1 ORDER BY challenge_date DESC LIMIT 1',
  )
    .bind(row.id)
    .first<{ challenge_date: string }>();

  return c.json({
    problem: { ...toPublicDetail(row), assets, last_daily_date: dailyRow?.challenge_date ?? null },
    stats,
    reveal: submission ? await buildReveal(c.env.DB, row, submission, now) : null,
  });
});

problems.get('/:number/stats', async (c) => {
  const number = intParam(c.req.param('number'), 'problem number');
  const row = await loadByNumber(c.env.DB, number, nowIso());
  if (!row) throw notFound('Problem');
  return c.json(await problemStats(c.env.DB, row));
});

const submitBody = z.object({ answer: z.string().trim().min(1).max(64) });

problems.post('/:number/submit', async (c) => {
  const number = intParam(c.req.param('number'), 'problem number');
  const participant = requireParticipant(c.var.participant);
  const settings = await getSettings(c.env.DB);
  if (!settings.submissions_open) {
    throw new ApiError(403, 'submissions_closed', 'Submissions are temporarily closed by the publisher.');
  }

  await rateLimit(c, 'submit-p', participant.id, 12, 60);
  await rateLimit(c, 'submit-ip', clientIp(c), 60, 60);

  const { answer } = await parseJson(c, submitBody);
  const now = nowIso();
  const row = await loadByNumber(c.env.DB, number, now);
  if (!row) throw notFound('Problem');
  if (row.status === 'archived') throw new ApiError(410, 'archived', 'This problem has been archived and no longer accepts answers.');

  const existing = await loadSubmission(c.env.DB, row.id, participant.id);
  if (existing) {
    throw new ApiError(409, 'already_submitted', 'You have already answered this problem.', {
      reveal: await buildReveal(c.env.DB, row, existing, now),
    });
  }

  const key = await loadAnswerKey(c.env.DB, row.id);
  let isCorrect: boolean;
  let stored: string;
  if (row.question_type === 'mcq') {
    const r = verifyMcq(parseOptions(row.options_json), key.correct_option ?? '', answer);
    if (!r) throw new ApiError(400, 'invalid_answer', 'Choose one of the listed options.');
    isCorrect = r.correct;
    stored = answer.trim().toUpperCase();
  } else {
    const r = verifyNumeric({ value: key.numeric_value ?? '', mode: key.tolerance_mode ?? 'exact', tolerance: key.tolerance ?? 0 }, answer);
    if (!r) {
      throw new ApiError(
        400,
        'invalid_answer',
        'Enter a number such as 42, -3.5, 1.2e-4 or 6.02×10^23. Fractions and expressions are not accepted.',
      );
    }
    isCorrect = r.correct;
    stored = r.parsed.canonical.slice(0, 64);
  }

  try {
    // One transaction: record the submission and update the problem counters.
    await c.env.DB.batch([
      c.env.DB.prepare(
        'INSERT INTO submissions (problem_id, participant_id, answer, is_correct, created_at) VALUES (?1, ?2, ?3, ?4, ?5)',
      ).bind(row.id, participant.id, stored, isCorrect ? 1 : 0, now),
      c.env.DB.prepare('UPDATE problems SET attempts = attempts + 1, correct = correct + ?2 WHERE id = ?1').bind(row.id, isCorrect ? 1 : 0),
      c.env.DB.prepare('UPDATE anonymous_participants SET last_seen_at = ?2 WHERE id = ?1').bind(participant.id, now),
    ]);
  } catch (err) {
    if (String(err).includes('UNIQUE')) {
      const again = await loadSubmission(c.env.DB, row.id, participant.id);
      if (again) {
        throw new ApiError(409, 'already_submitted', 'You have already answered this problem.', {
          reveal: await buildReveal(c.env.DB, row, again, now),
        });
      }
    }
    throw err;
  }

  const fresh = (await loadByNumber(c.env.DB, number, now)) ?? row;
  const reveal = await buildReveal(c.env.DB, fresh, { answer: stored, is_correct: isCorrect ? 1 : 0, created_at: now }, now);
  return c.json({ reveal }, 201);
});
