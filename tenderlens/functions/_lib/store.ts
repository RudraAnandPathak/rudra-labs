import type { Analysis } from "../../lib/core/types";
import type { Ctx } from "./auth";
import { HttpError } from "./http";

export interface DocRow {
  id: string; workspace_id: string; name: string; kind: "pdf" | "docx" | "txt"; mime: string; size: number; sha256: string; file_key: string; text_key: string;
  page_count: number; char_count: number; processing: "uploaded" | "analysed" | "failed"; analysis_mode: string | null; analysis_json: string | null; analysed_at: string | null;
  title: string | null; reference_no: string | null; authority: string | null; est_value: number | null; emd_amount: number | null; deadline: string | null;
  tender_status: string; notes: string; created_at: string; updated_at: string; deleted_at: string | null;
}

export function toDoc(r: DocRow, withAnalysis = false) {
  let analysis: Analysis | null = null;
  if (withAnalysis && r.analysis_json) { try { analysis = JSON.parse(r.analysis_json) as Analysis; } catch { analysis = null; } }
  return {
    id: r.id, name: r.name, kind: r.kind, size: r.size, pageCount: r.page_count, charCount: r.char_count, processing: r.processing, analysisMode: r.analysis_mode, analysedAt: r.analysed_at,
    title: r.title, referenceNo: r.reference_no, authority: r.authority, estValue: r.est_value, emdAmount: r.emd_amount, deadline: r.deadline, tenderStatus: r.tender_status, notes: r.notes,
    createdAt: r.created_at, updatedAt: r.updated_at, deletedAt: r.deleted_at, ...(withAnalysis ? { analysis } : {}),
  };
}

export async function getDoc(c: Ctx, id: string, opts: { includeDeleted?: boolean } = {}): Promise<DocRow> {
  if (!/^[0-9a-f-]{36}$/.test(id)) throw new HttpError(404, "not_found", "No tender with this id.");
  const row = await c.db.prepare(`SELECT * FROM documents WHERE id = ? AND workspace_id = ?${opts.includeDeleted ? "" : " AND deleted_at IS NULL"}`).bind(id, c.ws).first<DocRow>();
  if (!row) throw new HttpError(404, "not_found", "No tender with this id.");
  return row;
}

export async function logActivity(c: Ctx, type: string, message: string, documentId?: string) {
  await c.db.prepare("INSERT INTO activity (id, workspace_id, document_id, type, message, created_at) VALUES (?, ?, ?, ?, ?, ?)").bind(crypto.randomUUID(), c.ws, documentId ?? null, type, message.slice(0, 300), new Date().toISOString()).run();
}

export async function loadPages(c: Ctx, row: DocRow) {
  const obj = await c.bucket.get(row.text_key);
  if (!obj) throw new HttpError(404, "text_missing", "The extracted text for this tender is missing. Upload the file again.");
  try { return JSON.parse(await obj.text()) as { n: number; text: string }[]; } catch { throw new HttpError(500, "text_corrupt", "The extracted text for this tender could not be read."); }
}

/** Removes the stored objects of a document (original, text, reports). */
export async function purgeObjects(c: Ctx, row: DocRow) {
  const reports = await c.db.prepare("SELECT file_key FROM reports WHERE document_id = ? AND workspace_id = ?").bind(row.id, c.ws).all<{ file_key: string }>();
  await c.bucket.delete([row.file_key, row.text_key, ...reports.results.map((r) => r.file_key)]);
}

export const safeName = (n: string) => n.replace(/[\u0000-\u001f\u007f/\\]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 200) || "document";
export const dispositionName = (n: string) => `attachment; filename="${n.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(n)}`;
