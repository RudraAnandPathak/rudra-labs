import { handle, json, readBody, methodNotAllowed } from "../_lib/http";
import { workspace } from "../_lib/auth";
import { ProfileSchema } from "../../lib/core/schema";

export const onRequestGet = handle(async ({ request, env }) => {
  const c = await workspace(request, env, { needBucket: false });
  const r = await c.db.prepare("SELECT profile_json FROM profiles WHERE workspace_id = ?").bind(c.ws).first<{ profile_json: string }>();
  let profile = null;
  if (r) { try { profile = ProfileSchema.parse(JSON.parse(r.profile_json)); } catch { profile = null; } }
  return json({ ok: true, profile });
});

export const onRequestPut = handle(async ({ request, env }) => {
  const c = await workspace(request, env, { needBucket: false });
  const profile = await readBody(request, ProfileSchema, 200_000);
  await c.db.prepare("INSERT INTO profiles (workspace_id, profile_json, updated_at) VALUES (?,?,?) ON CONFLICT(workspace_id) DO UPDATE SET profile_json = excluded.profile_json, updated_at = excluded.updated_at").bind(c.ws, JSON.stringify(profile), new Date().toISOString()).run();
  return json({ ok: true });
});
export const onRequest = () => methodNotAllowed("GET, PUT");
