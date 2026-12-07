import { handle, json, methodNotAllowed } from "../_lib/http";
import { workspace } from "../_lib/auth";

/** Real counts from this workspace only. Nothing is estimated or pre-filled. Eligibility, compliance and deadline counts are computed in the browser from the stored analyses. */
export const onRequestGet = handle(async ({ request, env }) => {
  const c = await workspace(request, env, { needBucket: false });
  const t = await c.db.prepare("SELECT COUNT(*) AS tenders, COALESCE(SUM(CASE WHEN processing='analysed' THEN 1 ELSE 0 END),0) AS analysed, COALESCE(SUM(page_count),0) AS pages FROM documents WHERE workspace_id = ? AND deleted_at IS NULL").bind(c.ws).first<{ tenders: number; analysed: number; pages: number }>();
  const a = await c.db.prepare("SELECT a.id, a.type, a.message, a.created_at, a.document_id FROM activity a WHERE a.workspace_id = ? ORDER BY a.created_at DESC LIMIT 15").bind(c.ws).all<{ id: string; type: string; message: string; created_at: string; document_id: string | null }>();
  const ck = await c.db.prepare("SELECT COUNT(*) AS total, COALESCE(SUM(done),0) AS done FROM checklist_items i JOIN documents d ON d.id = i.document_id WHERE i.workspace_id = ? AND d.deleted_at IS NULL").bind(c.ws).first<{ total: number; done: number }>();
  return json({ ok: true, tenders: t?.tenders ?? 0, analysed: t?.analysed ?? 0, documentsProcessed: t?.tenders ?? 0, pagesProcessed: t?.pages ?? 0, checklist: { total: ck?.total ?? 0, done: ck?.done ?? 0 },
    activity: a.results.map((r) => ({ id: r.id, type: r.type, message: r.message, at: r.created_at, documentId: r.document_id })) });
});
export const onRequest = () => methodNotAllowed("GET");
