// Read-only aggregate endpoints: homepage, platform statistics, leaderboard, metadata, sitemap.
import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv, ProblemRow } from '../types';
import { DIFFICULTY_LEVELS, MIN_ATTEMPTS_FOR_RANKING, pointsCase } from '../lib/constants';
import { ApiError, nowIso, parseQuery } from '../lib/http';
import { FROM_PROBLEMS, SUMMARY_COLUMNS, successRate, toSummary, visible } from '../lib/problems';
import { getSettings, publicSettings } from '../lib/settings';
import { todaysChallenge } from './daily';
import { participantStanding } from './participants';

export const insights = new Hono<AppEnv>();

async function totals(db: D1Database, now: string) {
  const row = await db
    .prepare(
      `SELECT COUNT(*) AS problems, COALESCE(SUM(p.attempts), 0) AS attempts, COALESCE(SUM(p.correct), 0) AS correct
       FROM problems p WHERE ${visible('?1')}`,
    )
    .bind(now)
    .first<{ problems: number; attempts: number; correct: number }>();
  const all = await db
    .prepare(
      `SELECT COUNT(*) AS submissions, COALESCE(SUM(is_correct), 0) AS correct,
              COUNT(DISTINCT participant_id) AS participants
       FROM submissions`,
    )
    .first<{ submissions: number; correct: number; participants: number }>();
  return {
    problems: row?.problems ?? 0,
    submissions: all?.submissions ?? 0,
    correct: all?.correct ?? 0,
    participants: all?.participants ?? 0,
    success_rate: successRate(all?.submissions ?? 0, all?.correct ?? 0),
  };
}

async function categoryBreakdown(db: D1Database, now: string) {
  const { results } = await db
    .prepare(
      `SELECT c.slug, c.name, c.description, c.sort_order,
              COUNT(p.id) AS problems,
              COALESCE(SUM(p.attempts), 0) AS attempts,
              COALESCE(SUM(p.correct), 0) AS correct
       FROM categories c
       LEFT JOIN problems p ON p.category_id = c.id AND ${visible('?1')}
       GROUP BY c.id ORDER BY c.sort_order, c.name`,
    )
    .bind(now)
    .all<{ slug: string; name: string; description: string; sort_order: number; problems: number; attempts: number; correct: number }>();
  return results.map((r) => ({ ...r, success_rate: successRate(r.attempts, r.correct) }));
}

async function activity(db: D1Database, days: number) {
  const since = new Date(Date.now() - (days - 1) * 86_400_000).toISOString().slice(0, 10);
  const { results } = await db
    .prepare(
      `SELECT substr(created_at, 1, 10) AS day, COUNT(*) AS attempts, SUM(is_correct) AS correct
       FROM submissions WHERE created_at >= ?1 GROUP BY day ORDER BY day`,
    )
    .bind(since)
    .all<{ day: string; attempts: number; correct: number }>();
  const map = new Map(results.map((r) => [r.day, r]));
  const out: { day: string; attempts: number; correct: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const day = new Date(Date.now() - i * 86_400_000).toISOString().slice(0, 10);
    const r = map.get(day);
    out.push({ day, attempts: r?.attempts ?? 0, correct: r?.correct ?? 0 });
  }
  return out;
}

async function listProblems(db: D1Database, now: string, where: string, order: string, limit: number, extra: unknown[] = []) {
  const { results } = await db
    .prepare(`SELECT ${SUMMARY_COLUMNS} ${FROM_PROBLEMS} WHERE ${visible('?1')} ${where} ORDER BY ${order} LIMIT ${limit}`)
    .bind(now, ...extra)
    .all<ProblemRow>();
  return results.map((r) => toSummary(r));
}

insights.get('/meta', async (c) => {
  const now = nowIso();
  const settings = await getSettings(c.env.DB);
  return c.json({
    categories: await categoryBreakdown(c.env.DB, now),
    difficulties: DIFFICULTY_LEVELS,
    settings: publicSettings(settings),
  });
});

insights.get('/home', async (c) => {
  const db = c.env.DB;
  const now = nowIso();
  const settings = await getSettings(db);
  const [t, today, recent, featuredExplicit, categories, act] = await Promise.all([
    totals(db, now),
    todaysChallenge(db, settings, c.var.participant?.id ?? null),
    listProblems(db, now, '', 'p.published_at DESC', 6),
    listProblems(db, now, 'AND p.featured = 1', 'p.difficulty DESC, p.published_at DESC', 4),
    categoryBreakdown(db, now),
    activity(db, 30),
  ]);
  // Fill featured with the hardest recent problems if the publisher has not flagged enough.
  let featured = featuredExplicit;
  if (featured.length < 4) {
    const exclude = featured.map((f) => f.number);
    const more = await listProblems(
      db,
      now,
      `AND p.difficulty >= 3 ${exclude.length ? `AND p.number NOT IN (${exclude.map(() => '?').join(',')})` : ''}`,
      'p.difficulty DESC, p.published_at DESC',
      4 - featured.length,
      exclude,
    );
    featured = [...featured, ...more];
  }
  return c.json({
    totals: t,
    daily: today,
    recent,
    featured,
    categories,
    activity: act,
    settings: publicSettings(settings),
  });
});

insights.get('/stats', async (c) => {
  const db = c.env.DB;
  const now = nowIso();
  const [t, categories, act, mostAttempted, hardest, difficultyRows, recentRows, recentPublished, typeRows] = await Promise.all([
    totals(db, now),
    categoryBreakdown(db, now),
    activity(db, 30),
    listProblems(db, now, 'AND p.attempts > 0', 'p.attempts DESC, p.number ASC', 5),
    listProblems(db, now, `AND p.attempts >= ${MIN_ATTEMPTS_FOR_RANKING}`, 'CAST(p.correct AS REAL) / p.attempts ASC, p.attempts DESC', 5),
    db
      .prepare(
        `SELECT p.difficulty, COUNT(*) AS problems, COALESCE(SUM(p.attempts),0) AS attempts, COALESCE(SUM(p.correct),0) AS correct
         FROM problems p WHERE ${visible('?1')} GROUP BY p.difficulty`,
      )
      .bind(now)
      .all<{ difficulty: number; problems: number; attempts: number; correct: number }>(),
    db
      .prepare(
        `SELECT s.created_at, s.is_correct, pr.number, pr.title, pr.difficulty,
                CASE WHEN ap.show_on_leaderboard = 1 THEN ap.handle ELSE NULL END AS handle
         FROM submissions s
         JOIN problems pr ON pr.id = s.problem_id
         JOIN anonymous_participants ap ON ap.id = s.participant_id
         WHERE pr.number IS NOT NULL
         ORDER BY s.created_at DESC LIMIT 12`,
      )
      .all<{ created_at: string; is_correct: number; number: number; title: string; difficulty: number; handle: string | null }>(),
    listProblems(db, now, '', 'p.published_at DESC', 5),
    db
      .prepare(
        `SELECT p.question_type, COUNT(*) AS problems, COALESCE(SUM(p.attempts),0) AS attempts, COALESCE(SUM(p.correct),0) AS correct
         FROM problems p WHERE ${visible('?1')} GROUP BY p.question_type`,
      )
      .bind(now)
      .all<{ question_type: string; problems: number; attempts: number; correct: number }>(),
  ]);

  const dmap = new Map(difficultyRows.results.map((r) => [r.difficulty, r]));
  return c.json({
    totals: t,
    categories,
    activity: act,
    most_attempted: mostAttempted,
    most_difficult: hardest,
    min_attempts_for_ranking: MIN_ATTEMPTS_FOR_RANKING,
    difficulty: DIFFICULTY_LEVELS.map((d) => {
      const r = dmap.get(d.level);
      return {
        level: d.level,
        label: d.label,
        problems: r?.problems ?? 0,
        attempts: r?.attempts ?? 0,
        correct: r?.correct ?? 0,
        success_rate: successRate(r?.attempts ?? 0, r?.correct ?? 0),
      };
    }),
    question_types: typeRows.results.map((r) => ({ ...r, success_rate: successRate(r.attempts, r.correct) })),
    recent_activity: recentRows.results.map((r) => ({ ...r, is_correct: r.is_correct === 1 })),
    recent_published: recentPublished,
  });
});

const lbQuery = z.object({ limit: z.coerce.number().int().min(1).max(200).default(100) });

insights.get('/leaderboard', async (c) => {
  const settings = await getSettings(c.env.DB);
  if (!settings.leaderboard_enabled) {
    throw new ApiError(403, 'leaderboard_disabled', 'The leaderboard is currently turned off by the publisher.');
  }
  const { limit } = parseQuery(c, lbQuery);
  const { results } = await c.env.DB.prepare(
    `WITH agg AS (
       SELECT ap.id, ap.handle, ap.created_at,
              COUNT(s.id) AS attempts,
              COALESCE(SUM(s.is_correct), 0) AS solved,
              COALESCE(SUM(CASE WHEN s.is_correct = 1 THEN ${pointsCase('pr.difficulty')} ELSE 0 END), 0) AS points
       FROM anonymous_participants ap
       JOIN submissions s ON s.participant_id = ap.id
       JOIN problems pr ON pr.id = s.problem_id
       WHERE ap.show_on_leaderboard = 1
       GROUP BY ap.id
     )
     SELECT handle, attempts, solved, points,
            ROUND(CAST(solved AS REAL) / attempts, 4) AS accuracy,
            RANK() OVER (ORDER BY points DESC, solved DESC, CAST(solved AS REAL) / attempts DESC, attempts DESC) AS rank
     FROM agg
     ORDER BY rank ASC, created_at ASC
     LIMIT ?1`,
  )
    .bind(limit)
    .all<{ handle: string; attempts: number; solved: number; points: number; accuracy: number; rank: number }>();

  const total =
    (
      await c.env.DB.prepare(
        `SELECT COUNT(DISTINCT s.participant_id) AS n FROM submissions s
         JOIN anonymous_participants ap ON ap.id = s.participant_id WHERE ap.show_on_leaderboard = 1`,
      ).first<{ n: number }>()
    )?.n ?? 0;

  const me = c.var.participant;
  return c.json({
    items: results,
    total_ranked: total,
    scoring: DIFFICULTY_LEVELS,
    me: me
      ? { handle: me.handle, show_on_leaderboard: me.show_on_leaderboard === 1, ...(await participantStanding(c.env.DB, me.id)) }
      : null,
  });
});

insights.get('/sitemap', async (c) => {
  const { results } = await c.env.DB.prepare(`SELECT p.number, p.updated_at FROM problems p WHERE ${visible('?1')} ORDER BY p.number`)
    .bind(nowIso())
    .all<{ number: number; updated_at: string }>();
  return c.json({ problems: results });
});
