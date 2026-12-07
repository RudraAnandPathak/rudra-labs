import { DEFAULT_MODEL, json, type Env } from '../_shared';

export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  let db = false;
  if (env.DB) {
    try { await env.DB.prepare('SELECT 1 FROM projects LIMIT 1').all(); db = true; } catch { db = false; }
  }
  return json({ ok: true, db, ai: Boolean(env.GEMINI_API_KEY), model: env.GEMINI_MODEL || DEFAULT_MODEL });
};
