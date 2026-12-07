import { fail, json, type Env } from '../../_shared';

/** List projects (most recent first). Single-workspace until authentication is introduced. */
export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  if (!env.DB) return fail(503, 'Database is not configured.');
  const { results } = await env.DB.prepare('SELECT data FROM projects ORDER BY updated_at DESC LIMIT 200').all<{ data: string }>();
  const projects = results.flatMap((r) => { try { return [JSON.parse(r.data)]; } catch { return []; } });
  return json({ projects });
};
