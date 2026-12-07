import { z } from "zod";
import { handle, json, readBody, methodNotAllowed } from "../../../_lib/http";
import { workspace } from "../../../_lib/auth";
import { getDoc } from "../../../_lib/store";
import { ChecklistSchema } from "../../../../lib/core/schema";

const Body = z.object({ items: ChecklistSchema });

export const onRequestGet = handle(async ({ request, env, params }) => {
  const c = await workspace(request, env);
  const row = await getDoc(c, String(params.id));
  const r = await c.db.prepare("SELECT id, category, text, source_ref, done, custom, position FROM checklist_items WHERE document_id = ? AND workspace_id = ? ORDER BY position").bind(row.id, c.ws)
    .all<{ id: string; category: string; text: string; source_ref: string | null; done: number; custom: number; position: number }>();
  return json({ ok: true, items: r.results.map((i) => ({ id: i.id, category: i.category, text: i.text, sourceRef: i.source_ref ?? undefined, done: !!i.done, custom: !!i.custom, position: i.position })) });
});

/** Replaces the whole checklist in one batch so a reload never sees a half-saved list. Last write wins. */
export const onRequestPut = handle(async ({ request, env, params }) => {
  const c = await workspace(request, env);
  const { items } = await readBody(request, Body, 600_000);
  const row = await getDoc(c, String(params.id));
  const now = new Date().toISOString();
  const seen = new Set<string>();
  const unique = items.filter((i) => (seen.has(i.id) ? false : (seen.add(i.id), true)));
  await c.db.batch([
    c.db.prepare("DELETE FROM checklist_items WHERE document_id = ? AND workspace_id = ?").bind(row.id, c.ws),
    ...unique.map((i) => c.db.prepare("INSERT INTO checklist_items (id, document_id, workspace_id, category, text, source_ref, done, custom, position, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)")
      .bind(i.id, row.id, c.ws, i.category, i.text, i.sourceRef ?? null, i.done ? 1 : 0, i.custom ? 1 : 0, i.position, now)),
  ]);
  return json({ ok: true, saved: unique.length });
});
export const onRequest = () => methodNotAllowed("GET, PUT");
