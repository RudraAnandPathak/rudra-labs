import type { Context } from 'hono';
import type { AppEnv } from '../types';
import { sha256Hex } from './crypto';
import { ApiError } from './http';

/**
 * Fixed-window rate limiter backed by D1. Only used on write endpoints so that
 * read traffic does not consume D1 write quota. Subjects (IPs, participant ids)
 * are hashed with the server secret, so no raw IP address is ever stored.
 */
export async function rateLimit(c: Context<AppEnv>, bucket: string, subject: string, limit: number, windowSeconds: number): Promise<void> {
  const now = Math.floor(Date.now() / 1000);
  const windowStart = now - (now % windowSeconds);
  const digest = await sha256Hex(`${c.env.SESSION_SECRET ?? 'thinkforge'}|${bucket}|${subject}`);
  const key = `${bucket}:${digest.slice(0, 40)}`;

  const row = await c.env.DB.prepare(
    `INSERT INTO rate_limits (key, window_start, count) VALUES (?1, ?2, 1)
     ON CONFLICT(key) DO UPDATE SET
       count = CASE WHEN rate_limits.window_start = excluded.window_start THEN rate_limits.count + 1 ELSE 1 END,
       window_start = excluded.window_start
     RETURNING count`,
  )
    .bind(key, windowStart)
    .first<{ count: number }>();

  if (row && row.count > limit) {
    const retry = Math.max(1, windowStart + windowSeconds - now);
    throw new ApiError(429, 'rate_limited', `Too many requests. Try again in ${retry} seconds.`, undefined, {
      'Retry-After': String(retry),
    });
  }
}

export async function pruneRateLimits(db: D1Database): Promise<void> {
  const cutoff = Math.floor(Date.now() / 1000) - 2 * 86400;
  await db.prepare('DELETE FROM rate_limits WHERE window_start < ?1').bind(cutoff).run();
}
