import { handle, HttpError, methodNotAllowed } from "../../_lib/http";
import { workspace } from "../../_lib/auth";
import { dispositionName } from "../../_lib/store";

export const onRequestGet = handle(async ({ request, env, params }) => {
  const c = await workspace(request, env);
  const id = String(params.rid);
  if (!/^[0-9a-f-]{36}$/.test(id)) throw new HttpError(404, "not_found", "No report with this id.");
  const r = await c.db.prepare("SELECT r.file_key, r.format, d.name FROM reports r JOIN documents d ON d.id = r.document_id WHERE r.id = ? AND r.workspace_id = ?").bind(id, c.ws).first<{ file_key: string; format: string; name: string }>();
  if (!r) throw new HttpError(404, "not_found", "No report with this id.");
  const obj = await c.bucket.get(r.file_key);
  if (!obj) throw new HttpError(404, "file_missing", "The stored report is missing. Generate it again.");
  const type = r.format === "pdf" ? "application/pdf" : r.format === "docx" ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document" : "text/csv; charset=utf-8";
  return new Response(obj.body, { headers: { "content-type": type, "cache-control": "private, no-store", "x-content-type-options": "nosniff", "content-disposition": dispositionName(`TenderLens report - ${r.name.replace(/\.[^.]+$/, "")}.${r.format}`), "content-security-policy": "sandbox; default-src 'none'" } });
});
export const onRequest = () => methodNotAllowed("GET");
