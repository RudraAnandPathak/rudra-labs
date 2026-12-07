import { nowIso } from './http';

export type Settings = {
  session_epoch: number;
  daily_auto_rotation: boolean;
  daily_repeat_window_days: number;
  daily_utc_offset_minutes: number;
  submissions_open: boolean;
  leaderboard_enabled: boolean;
  site_announcement: string;
};

const DEFAULTS: Settings = {
  session_epoch: 1,
  daily_auto_rotation: true,
  daily_repeat_window_days: 90,
  daily_utc_offset_minutes: 0,
  submissions_open: true,
  leaderboard_enabled: true,
  site_announcement: '',
};

export async function getSettings(db: D1Database): Promise<Settings> {
  const { results } = await db.prepare('SELECT key, value FROM publisher_settings').all<{ key: string; value: string }>();
  const map = new Map(results.map((r) => [r.key, r.value]));
  const int = (k: keyof Settings, d: number) => {
    const n = Number(map.get(k));
    return Number.isFinite(n) ? Math.trunc(n) : d;
  };
  const bool = (k: keyof Settings, d: boolean) => (map.has(k) ? map.get(k) === '1' : d);
  return {
    session_epoch: int('session_epoch', DEFAULTS.session_epoch),
    daily_auto_rotation: bool('daily_auto_rotation', DEFAULTS.daily_auto_rotation),
    daily_repeat_window_days: int('daily_repeat_window_days', DEFAULTS.daily_repeat_window_days),
    daily_utc_offset_minutes: int('daily_utc_offset_minutes', DEFAULTS.daily_utc_offset_minutes),
    submissions_open: bool('submissions_open', DEFAULTS.submissions_open),
    leaderboard_enabled: bool('leaderboard_enabled', DEFAULTS.leaderboard_enabled),
    site_announcement: map.get('site_announcement') ?? DEFAULTS.site_announcement,
  };
}

export async function saveSettings(db: D1Database, patch: Partial<Settings>): Promise<void> {
  const ts = nowIso();
  const stmts = Object.entries(patch)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) =>
      db
        .prepare(
          `INSERT INTO publisher_settings (key, value, updated_at) VALUES (?1, ?2, ?3)
           ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
        )
        .bind(k, typeof v === 'boolean' ? (v ? '1' : '0') : String(v), ts),
    );
  if (stmts.length) await db.batch(stmts);
}

/** Public subset safe to expose to visitors. */
export function publicSettings(s: Settings) {
  return {
    daily_utc_offset_minutes: s.daily_utc_offset_minutes,
    submissions_open: s.submissions_open,
    leaderboard_enabled: s.leaderboard_enabled,
    site_announcement: s.site_announcement,
  };
}
