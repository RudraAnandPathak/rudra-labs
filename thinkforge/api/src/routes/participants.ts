import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../types';
import { generateHandle, requireParticipant } from '../lib/auth';
import { pointsCase } from '../lib/constants';
import { randomToken, sha256Hex } from '../lib/crypto';
import { ApiError, clientIp, nowIso, parseJson } from '../lib/http';
import { rateLimit } from '../lib/ratelimit';

export const participants = new Hono<AppEnv>();

/** Aggregate standing for one participant, plus their leaderboard rank (if visible). */
export async function participantStanding(db: D1Database, participantId: string) {
  const row = await db
    .prepare(
      `WITH agg AS (
         SELECT ap.id, ap.show_on_leaderboard, ap.created_at,
                COUNT(s.id) AS attempts,
                COALESCE(SUM(s.is_correct), 0) AS solved,
                COALESCE(SUM(CASE WHEN s.is_correct = 1 THEN ${pointsCase('pr.difficulty')} ELSE 0 END), 0) AS points
         FROM anonymous_participants ap
         JOIN submissions s ON s.participant_id = ap.id
         JOIN problems pr ON pr.id = s.problem_id
         GROUP BY ap.id
       ),
       ranked AS (
         SELECT *, RANK() OVER (
           ORDER BY points DESC, solved DESC, CAST(solved AS REAL) / attempts DESC, attempts DESC
         ) AS rank
         FROM agg WHERE show_on_leaderboard = 1
       )
       SELECT a.attempts, a.solved, a.points, r.rank
       FROM agg a LEFT JOIN ranked r ON r.id = a.id
       WHERE a.id = ?1`,
    )
    .bind(participantId)
    .first<{ attempts: number; solved: number; points: number; rank: number | null }>();
  const attempts = row?.attempts ?? 0;
  const solved = row?.solved ?? 0;
  return {
    attempts,
    solved,
    points: row?.points ?? 0,
    accuracy: attempts ? Math.round((solved / attempts) * 1000) / 1000 : null,
    rank: row?.rank ?? null,
  };
}

async function profile(db: D1Database, id: string) {
  const p = await db
    .prepare('SELECT id, handle, show_on_leaderboard, created_at FROM anonymous_participants WHERE id = ?1')
    .bind(id)
    .first<{ id: string; handle: string; show_on_leaderboard: number; created_at: string }>();
  if (!p) throw new ApiError(404, 'not_found', 'Identity not found.');
  const { results: recent } = await db
    .prepare(
      `SELECT pr.number, pr.title, pr.difficulty, s.is_correct, s.created_at
       FROM submissions s JOIN problems pr ON pr.id = s.problem_id
       WHERE s.participant_id = ?1 AND pr.number IS NOT NULL
       ORDER BY s.created_at DESC LIMIT 20`,
    )
    .bind(id)
    .all<{ number: number; title: string; difficulty: number; is_correct: number; created_at: string }>();
  return {
    handle: p.handle,
    show_on_leaderboard: p.show_on_leaderboard === 1,
    created_at: p.created_at,
    standing: await participantStanding(db, id),
    recent: recent.map((r) => ({ ...r, is_correct: r.is_correct === 1 })),
  };
}

participants.post('/', async (c) => {
  // Generous enough for a classroom behind one NAT address, tight enough to stop identity farming.
  await rateLimit(c, 'identity-ip', clientIp(c), 30, 3600);
  const id = crypto.randomUUID();
  const secret = randomToken(32);
  const tokenHash = await sha256Hex(secret);
  const now = nowIso();

  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      await c.env.DB.prepare(
        `INSERT INTO anonymous_participants (id, token_hash, handle, show_on_leaderboard, created_at, last_seen_at)
         VALUES (?1, ?2, ?3, 1, ?4, ?4)`,
      )
        .bind(id, tokenHash, generateHandle(), now)
        .run();
      return c.json({ token: `${id}.${secret}`, profile: await profile(c.env.DB, id) }, 201);
    } catch (err) {
      if (!String(err).includes('UNIQUE')) throw err;
    }
  }
  throw new ApiError(503, 'handle_exhausted', 'Could not allocate a name. Try again.');
});

participants.get('/me', async (c) => {
  const p = requireParticipant(c.var.participant);
  return c.json({ profile: await profile(c.env.DB, p.id) });
});

const patchBody = z
  .object({
    handle: z
      .string()
      .trim()
      .min(3, 'Use at least 3 characters.')
      .max(24, 'Use at most 24 characters.')
      .regex(/^[A-Za-z0-9][A-Za-z0-9 _.-]*[A-Za-z0-9]$/, 'Use letters, digits, spaces, dots, dashes or underscores.')
      .optional(),
    show_on_leaderboard: z.boolean().optional(),
  })
  .refine((v) => v.handle !== undefined || v.show_on_leaderboard !== undefined, 'Nothing to update.');

participants.patch('/me', async (c) => {
  const p = requireParticipant(c.var.participant);
  await rateLimit(c, 'identity-edit', p.id, 20, 3600);
  const body = await parseJson(c, patchBody);
  try {
    await c.env.DB.prepare(
      `UPDATE anonymous_participants
       SET handle = COALESCE(?2, handle),
           show_on_leaderboard = COALESCE(?3, show_on_leaderboard),
           last_seen_at = ?4
       WHERE id = ?1`,
    )
      .bind(
        p.id,
        body.handle?.replace(/\s+/g, ' ') ?? null,
        body.show_on_leaderboard === undefined ? null : body.show_on_leaderboard ? 1 : 0,
        nowIso(),
      )
      .run();
  } catch (err) {
    if (String(err).includes('UNIQUE')) throw new ApiError(409, 'handle_taken', 'That name is already in use.');
    throw err;
  }
  return c.json({ profile: await profile(c.env.DB, p.id) });
});

/** Forget this identity and every submission made with it; problem counters are recomputed. */
participants.delete('/me', async (c) => {
  const p = requireParticipant(c.var.participant);
  await rateLimit(c, 'identity-delete', clientIp(c), 10, 3600);
  const db = c.env.DB;
  const { results } = await db
    .prepare('SELECT DISTINCT problem_id FROM submissions WHERE participant_id = ?1')
    .bind(p.id)
    .all<{ problem_id: number }>();
  const ids = results.map((r) => r.problem_id);
  const stmts = [db.prepare('DELETE FROM anonymous_participants WHERE id = ?1').bind(p.id)];
  for (let i = 0; i < ids.length; i += 50) {
    const chunk = ids.slice(i, i + 50);
    stmts.push(
      db
        .prepare(
          `UPDATE problems SET
             attempts = (SELECT COUNT(*) FROM submissions s WHERE s.problem_id = problems.id),
             correct  = (SELECT COUNT(*) FROM submissions s WHERE s.problem_id = problems.id AND s.is_correct = 1)
           WHERE id IN (${chunk.map(() => '?').join(',')})`,
        )
        .bind(...chunk),
    );
  }
  await db.batch(stmts);
  return c.json({ ok: true });
});
