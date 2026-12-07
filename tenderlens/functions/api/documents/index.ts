import { handle, json, HttpError, methodNotAllowed } from "../../_lib/http";
import { workspace } from "../../_lib/auth";
import { maxUploadBytes } from "../../_lib/env";
import { rateLimit } from "../../_lib/ratelimit";
import { toDoc, logActivity, safeName, type DocRow } from "../../_lib/store";
import { detectKind, ExtractError, MIME } from "../../../lib/extract/read";
import { PagesSchema } from "../../../lib/core/schema";

export const onRequestGet = handle(async ({ request, env }) => {
  const c = await workspace(request, env);
  const url = new URL(request.url);
  const deleted = url.searchParams.get("deleted") === "1";
  const rows = await c.db.prepare(`SELECT * FROM documents WHERE workspace_id = ? AND deleted_at IS ${deleted ? "NOT" : ""} NULL ORDER BY created_at DESC LIMIT 500`).bind(c.ws).all<DocRow>();
  return json({ ok: true, documents: rows.results.map((r) => toDoc(r)) });
});

/**
 * Multipart upload: `file` (the original) and `pages` (JSON of the text the browser extracted).
 * The server re-checks the type from the first bytes and the size, stores both in R2, and records the row.
 * It does not parse the PDF itself (see docs/ARCHITECTURE.md for why).
 */
export const onRequestPost = handle(async ({ request, env }) => {
  const c = await workspace(request, env);
  await rateLimit(env, request, "upload", 60, 3600, c.ws);
  const limit = maxUploadBytes(env);
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > limit + 6_000_000) throw new HttpError(413, "too_large", `Files larger than ${Math.round(limit / 1048576)} MB are not accepted.`);
  if (!(request.headers.get("content-type") ?? "").toLowerCase().startsWith("multipart/form-data")) throw new HttpError(415, "unsupported_media_type", "Send the upload as multipart/form-data.");
  let form: FormData;
  try { form = await request.formData(); } catch { throw new HttpError(400, "invalid_form", "The upload could not be read."); }
  const file = form.get("file");
  const pagesRaw = form.get("pages");
  if (!(file instanceof File) || typeof pagesRaw !== "string") throw new HttpError(422, "invalid_request", "Both a file and its extracted pages are required.");
  if (file.size > limit) throw new HttpError(413, "too_large", `Files larger than ${Math.round(limit / 1048576)} MB are not accepted.`);
  const name = safeName(file.name);
  const bytes = new Uint8Array(await file.arrayBuffer());
  let kind;
  try { kind = detectKind(name, bytes); } catch (e) { if (e instanceof ExtractError) throw new HttpError(e.code === "too_large" ? 413 : 415, e.code, e.message); throw e; }
  let pages;
  try { pages = PagesSchema.parse(JSON.parse(pagesRaw)); } catch { throw new HttpError(422, "invalid_pages", "The extracted text is missing or malformed."); }
  const chars = pages.reduce((n, p) => n + p.text.length, 0);
  if (chars < 20) throw new HttpError(422, "no_text", "No readable text was found in this file. Scanned documents need OCR, which TenderLens does not do yet.");
  if (chars > 2_500_000) throw new HttpError(413, "too_large", "This document has more text than TenderLens can process.");

  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  const sha = [...digest].map((b) => b.toString(16).padStart(2, "0")).join("");
  const dup = await c.db.prepare("SELECT id FROM documents WHERE workspace_id = ? AND sha256 = ? AND deleted_at IS NULL LIMIT 1").bind(c.ws, sha).first<{ id: string }>();

  const id = crypto.randomUUID();
  const fileKey = `${c.ws}/${id}/original`;
  const textKey = `${c.ws}/${id}/pages.json`;
  await c.bucket.put(fileKey, bytes, { httpMetadata: { contentType: MIME[kind] } });
  try {
    await c.bucket.put(textKey, JSON.stringify(pages), { httpMetadata: { contentType: "application/json" } });
    const now = new Date().toISOString();
    await c.db.prepare("INSERT INTO documents (id, workspace_id, name, kind, mime, size, sha256, file_key, text_key, page_count, char_count, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)")
      .bind(id, c.ws, name, kind, MIME[kind], bytes.length, sha, fileKey, textKey, pages.length, chars, now, now).run();
  } catch (e) {
    await c.bucket.delete([fileKey, textKey]).catch(() => undefined);
    throw e;
  }
  await logActivity(c, "uploaded", `Uploaded ${name}`, id);
  const row = await c.db.prepare("SELECT * FROM documents WHERE id = ?").bind(id).first<DocRow>();
  return json({ ok: true, document: toDoc(row as DocRow), duplicateOf: dup?.id ?? null }, 201);
});

export const onRequest = () => methodNotAllowed("GET, POST");
