import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv, ProblemRow } from '../types';
import { dayWindow, ensureDailyProblemId, localDate } from '../lib/daily';
import { nowIso, parseQuery } from '../lib/http';
import { FROM_PROBLEMS, SUMMARY_COLUMNS, toSummary, visible } from '../lib/problems';
import { getSettings, type Settings } from '../lib/settings';

export const daily = new Hono<AppEnv>();

async function participation(db: D1Database, problemId: number, date: string, offset: number) {
  const { start, end } = dayWindow(date, offset);
  const row = await db
    .prepare(
      `SELECT COUNT(*) AS attempts, COALESCE(SUM(is_correct), 0) AS correct
       FROM submissions WHERE problem_id = ?1 AND created_at >= ?2 AND created_at < ?3`,
    )
    .bind(problemId, start, end)
    .first<{ attempts: number; correct: number }>();
  return { attempts: row?.attempts ?? 0, correct: row?.correct ?? 0 };
}

export async function todaysChallenge(db: D1Database, settings: Settings, participantId: string | null) {
  const now = nowIso();
  const today = localDate(settings.daily_utc_offset_minutes);
  const problemId = await ensureDailyProblemId(db, today, today, settings, now);
  const resetsAt = dayWindow(today, settings.daily_utc_offset_minutes).end;
  if (!problemId) return { date: today, resets_at: resetsAt, problem: null, source: null, participation: null };

  const row = await db
    .prepare(
      `SELECT ${SUMMARY_COLUMNS}, dc.source AS source
       ${participantId ? ', ms.is_correct AS my_result' : ''}
       ${FROM_PROBLEMS}
       JOIN daily_challenges dc ON dc.problem_id = p.id AND dc.challenge_date = ?1
       ${participantId ? 'LEFT JOIN submissions ms ON ms.problem_id = p.id AND ms.participant_id = ?2' : ''}
       WHERE p.id = ?${participantId ? 3 : 2}`,
    )
    .bind(...(participantId ? [today, participantId, problemId] : [today, problemId]))
    .first<ProblemRow & { source: string; my_result?: number | null }>();
  if (!row) return { date: today, resets_at: resetsAt, problem: null, source: null, participation: null };

  return {
    date: today,
    resets_at: resetsAt,
    source: row.source,
    problem: toSummary(row, participantId ? { my_result: row.my_result ?? null } : {}),
    participation: await participation(db, problemId, today, settings.daily_utc_offset_minutes),
  };
}

daily.get('/', async (c) => {
  const settings = await getSettings(c.env.DB);
  return c.json(await todaysChallenge(c.env.DB, settings, c.var.participant?.id ?? null));
});

const archiveQuery = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  page_size: z.coerce.number().int().min(1).max(60).default(20),
});

daily.get('/archive', async (c) => {
  const q = parseQuery(c, archiveQuery);
  const settings = await getSettings(c.env.DB);
  const now = nowIso();
  const today = localDate(settings.daily_utc_offset_minutes);
  const offset = settings.daily_utc_offset_minutes;
  const participantId = c.var.participant?.id ?? null;

  const total =
    (
      await c.env.DB.prepare(
        `SELECT COUNT(*) AS n FROM daily_challenges dc JOIN problems p ON p.id = dc.problem_id
         WHERE dc.challenge_date < ?1 AND ${visible('?2')}`,
      )
        .bind(today, now)
        .first<{ n: number }>()
    )?.n ?? 0;

  const { results } = await c.env.DB.prepare(
    `SELECT ${SUMMARY_COLUMNS}, dc.challenge_date
     ${participantId ? ', ms.is_correct AS my_result' : ''}
     ${FROM_PROBLEMS}
     JOIN daily_challenges dc ON dc.problem_id = p.id
     ${participantId ? 'LEFT JOIN submissions ms ON ms.problem_id = p.id AND ms.participant_id = ?5' : ''}
     WHERE dc.challenge_date < ?1 AND ${visible('?2')}
     ORDER BY dc.challenge_date DESC LIMIT ?3 OFFSET ?4`,
  )
    .bind(today, now, q.page_size, (q.page - 1) * q.page_size, ...(participantId ? [participantId] : []))
    .all<ProblemRow & { challenge_date: string; my_result?: number | null }>();

  const items = await Promise.all(
    results.map(async (r) => ({
      date: r.challenge_date,
      problem: toSummary(r, participantId ? { my_result: r.my_result ?? null } : {}),
      participation: await participation(c.env.DB, r.id, r.challenge_date, offset),
    })),
  );
  return c.json({ items, page: q.page, page_size: q.page_size, total, total_pages: Math.max(1, Math.ceil(total / q.page_size)) });
});
