import { fail, json, readJson, type Env } from '../../_shared';

const MAX = 2_000_000;
const ID = /^[A-Za-z0-9_-]{4,64}$/;

interface ProjectLike { id: string; name: string; schemaVersion: number; updatedAt: number; circuit: { components: unknown[]; wires: unknown[] } }

function valid(p: unknown, id: string): p is ProjectLike {
  if (!p || typeof p !== 'object') return false;
  const x = p as ProjectLike;
  return x.id === id && typeof x.name === 'string' && x.name.length > 0 && x.name.length <= 120 && Number.isInteger(x.schemaVersion)
    && Number.isFinite(x.updatedAt) && Array.isArray(x.circuit?.components) && Array.isArray(x.circuit?.wires)
    && x.circuit.components.length <= 2000 && x.circuit.wires.length <= 5000;
}

export const onRequestGet: PagesFunction<Env> = async ({ env, params }) => {
  const id = String(params.id);
  if (!env.DB) return fail(503, 'Database is not configured.');
  if (!ID.test(id)) return fail(400, 'Invalid project id.');
  const row = await env.DB.prepare('SELECT data FROM projects WHERE id = ?').bind(id).first<{ data: string }>();
  return row ? json({ project: JSON.parse(row.data) }) : fail(404, 'Project not found.');
};

export const onRequestPut: PagesFunction<Env> = async ({ env, params, request }) => {
  const id = String(params.id);
  if (!env.DB) return fail(503, 'Database is not configured.');
  if (!ID.test(id)) return fail(400, 'Invalid project id.');
  if (!request.headers.get('content-type')?.includes('application/json')) return fail(415, 'Send JSON.');
  const body = await readJson<unknown>(request, MAX);
  if (!body) return fail(413, 'Project is too large or not valid JSON.');
  if (!valid(body, id)) return fail(422, 'Body is not a valid CircuitForge project for this id.');
  // Keep the newer copy only.
  await env.DB.prepare(
    `INSERT INTO projects (id, name, updated_at, data) VALUES (?1, ?2, ?3, ?4)
     ON CONFLICT(id) DO UPDATE SET name = excluded.name, updated_at = excluded.updated_at, data = excluded.data
     WHERE excluded.updated_at >= projects.updated_at`,
  ).bind(id, body.name, Math.trunc(body.updatedAt), JSON.stringify(body)).run();
  return json({ ok: true });
};

export const onRequestDelete: PagesFunction<Env> = async ({ env, params }) => {
  const id = String(params.id);
  if (!env.DB) return fail(503, 'Database is not configured.');
  if (!ID.test(id)) return fail(400, 'Invalid project id.');
  await env.DB.prepare('DELETE FROM projects WHERE id = ?').bind(id).run();
  return json({ ok: true });
};
