import type { Settings } from './settings';
import { visible } from './problems';

/** Calendar date (YYYY-MM-DD) in the configured day offset. */
export function localDate(offsetMinutes: number, at: number = Date.now()): string {
  return new Date(at + offsetMinutes * 60_000).toISOString().slice(0, 10);
}

/** UTC instant range [start, end) covering a local calendar date. */
export function dayWindow(date: string, offsetMinutes: number): { start: string; end: string } {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const startMs = Date.UTC(y, m - 1, d) - offsetMinutes * 60_000;
  return { start: new Date(startMs).toISOString(), end: new Date(startMs + 86_400_000).toISOString() };
}

export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** FNV-1a 32-bit hash -> index in [0, n). Deterministic per date. */
export function pickIndex(seed: string, n: number): number {
  if (n <= 0) return -1;
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h % n;
}

export const isIsoDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));

/**
 * Returns the problem id for a given date's challenge, creating the automatic
 * selection if needed (only for today). Safe under concurrency: INSERT OR IGNORE
 * plus re-read means simultaneous requests converge on one row.
 */
export async function ensureDailyProblemId(
  db: D1Database,
  date: string,
  today: string,
  settings: Settings,
  now: string,
): Promise<number | null> {
  const existing = await db
    .prepare(
      `SELECT dc.problem_id FROM daily_challenges dc JOIN problems p ON p.id = dc.problem_id
       WHERE dc.challenge_date = ?1 AND ${visible('?2')}`,
    )
    .bind(date, now)
    .first<{ problem_id: number }>();
  if (existing) return existing.problem_id;

  if (date !== today || !settings.daily_auto_rotation) return null;

  // An existing row whose problem is no longer visible (archived/unpublished) is replaced.
  await db.prepare(`DELETE FROM daily_challenges WHERE challenge_date = ?1 AND source = 'auto'`).bind(date).run();
  const anyRow = await db.prepare('SELECT 1 FROM daily_challenges WHERE challenge_date = ?1').bind(date).first();
  if (anyRow) return null; // an override exists but its problem is hidden; do not silently replace it

  const windowStart = addDays(date, -Math.max(0, settings.daily_repeat_window_days));
  let { results } = await db
    .prepare(
      `SELECT p.id FROM problems p
       WHERE ${visible('?1')}
         AND p.id NOT IN (SELECT problem_id FROM daily_challenges WHERE challenge_date >= ?2 AND challenge_date < ?3)
       ORDER BY p.id`,
    )
    .bind(now, windowStart, date)
    .all<{ id: number }>();
  if (results.length === 0) {
    ({ results } = await db.prepare(`SELECT p.id FROM problems p WHERE ${visible()} ORDER BY p.id`).bind(now).all<{ id: number }>());
  }
  if (results.length === 0) return null;

  const chosen = results[pickIndex(`thinkforge:${date}`, results.length)]!.id;
  await db
    .prepare(`INSERT OR IGNORE INTO daily_challenges (challenge_date, problem_id, source, created_at) VALUES (?1, ?2, 'auto', ?3)`)
    .bind(date, chosen, now)
    .run();
  const row = await db
    .prepare('SELECT problem_id FROM daily_challenges WHERE challenge_date = ?1')
    .bind(date)
    .first<{ problem_id: number }>();
  return row?.problem_id ?? null;
}
