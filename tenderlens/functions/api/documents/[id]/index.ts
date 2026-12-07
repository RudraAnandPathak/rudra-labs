import { z } from "zod";
import { handle, json, readBody, methodNotAllowed } from "../../../_lib/http";
import { workspace } from "../../../_lib/auth";
import { getDoc, toDoc, logActivity, purgeObjects } from "../../../_lib/store";

const STATUS = ["new", "reviewing", "preparing", "submitted", "won", "lost", "no_bid", "archived"] as const;
const Patch = z.object({ tenderStatus: z.enum(STATUS).optional(), notes: z.string().max(10_000).optional(), name: z.string().min(1).max(200).optional(), restore: z.boolean().optional() }).strict();

export const onRequestGet = handle(async ({ request, env, params }) => {
  const c = await workspace(request, env);
  return json({ ok: true, document: toDoc(await getDoc(c, String(params.id)), true) });
});

export const onRequestPatch = handle(async ({ request, env, params }) => {
  const c = await workspace(request, env);
  const body = await readBody(request, Patch, 40_000);
  const row = await getDoc(c, String(params.id), { includeDeleted: body.restore === true });
  const now = new Date().toISOString();
  await c.db.prepare("UPDATE documents SET tender_status = COALESCE(?, tender_status), notes = COALESCE(?, notes), name = COALESCE(?, name), deleted_at = CASE WHEN ? THEN NULL ELSE deleted_at END, updated_at = ? WHERE id = ? AND workspace_id = ?")
    .bind(body.tenderStatus ?? null, body.notes ?? null, body.name ?? null, body.restore ? 1 : 0, now, row.id, c.ws).run();
  if (body.tenderStatus && body.tenderStatus !== row.tender_status) await logActivity(c, "status", `Marked ${row.title || row.name} as ${body.tenderStatus.replace("_", " ")}`, row.id);
  if (body.restore) await logActivity(c, "restored", `Restored ${row.title || row.name}`, row.id);
  return json({ ok: true, document: toDoc(await getDoc(c, row.id), true) });
});

/** Without ?permanent=1 the tender moves to Recently deleted and can be restored. With it, the files are removed for good. */
export const onRequestDelete = handle(async ({ request, env, params }) => {
  const c = await workspace(request, env);
  const permanent = new URL(request.url).searchParams.get("permanent") === "1";
  const row = await getDoc(c, String(params.id), { includeDeleted: permanent });
  if (!permanent) {
    const now = new Date().toISOString();
    await c.db.prepare("UPDATE documents SET deleted_at = ?, updated_at = ? WHERE id = ? AND workspace_id = ?").bind(now, now, row.id, c.ws).run();
    await logActivity(c, "deleted", `Moved ${row.title || row.name} to Recently deleted`, row.id);
    return json({ ok: true, permanent: false });
  }
  await purgeObjects(c, row);
  await c.db.batch([
    c.db.prepare("DELETE FROM checklist_items WHERE document_id = ? AND workspace_id = ?").bind(row.id, c.ws),
    c.db.prepare("DELETE FROM reports WHERE document_id = ? AND workspace_id = ?").bind(row.id, c.ws),
    c.db.prepare("DELETE FROM activity WHERE document_id = ? AND workspace_id = ?").bind(row.id, c.ws),
    c.db.prepare("DELETE FROM documents WHERE id = ? AND workspace_id = ?").bind(row.id, c.ws),
  ]);
  await logActivity(c, "purged", "Permanently deleted a tender");
  return json({ ok: true, permanent: true });
});

export const onRequest = () => methodNotAllowed("GET, PATCH, DELETE");
