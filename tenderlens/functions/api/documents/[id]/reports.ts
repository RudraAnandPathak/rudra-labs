import { handle, json, HttpError, methodNotAllowed } from "../../../_lib/http";
import { workspace } from "../../../_lib/auth";
import { rateLimit } from "../../../_lib/ratelimit";
import { getDoc, logActivity } from "../../../_lib/store";

const TYPES = { pdf: ["application/pdf", "%PDF-"], docx: ["application/vnd.openxmlformats-officedocument.wordprocessingml.document", "PK\x03\x04"], csv: ["text/csv; charset=utf-8", ""] } as const;
const MAX = 12 * 1024 * 1024;

export const onRequestGet = handle(async ({ request, env, params }) => {
  const c = await workspace(request, env);
  const row = await getDoc(c, String(params.id));
  const r = await c.db.prepare("SELECT id, format, size, created_at FROM reports WHERE document_id = ? AND workspace_id = ? ORDER BY created_at DESC LIMIT 50").bind(row.id, c.ws).all<{ id: string; format: string; size: number; created_at: string }>();
  return json({ ok: true, reports: r.results.map((x) => ({ id: x.id, format: x.format, size: x.size, createdAt: x.created_at })) });
});

/** The browser builds the report and sends the finished file, so it stays in the history. The server only checks the file really is the format it claims. */
export const onRequestPost = handle(async ({ request, env, params }) => {
  const c = await workspace(request, env);
  await rateLimit(env, request, "report", 60, 3600, c.ws);
  const row = await getDoc(c, String(params.id));
  const format = new URL(request.url).searchParams.get("format") as keyof typeof TYPES | null;
  if (!format || !(format in TYPES)) throw new HttpError(422, "invalid_request", "format must be pdf, docx or csv.");
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.length === 0 || bytes.length > MAX) throw new HttpError(413, "too_large", "The report is empty or too large.");
  const magic = TYPES[format][1];
  if (magic && !magic.split("").every((ch, i) => bytes[i] === ch.charCodeAt(0))) throw new HttpError(415, "type_mismatch", `That file is not a valid ${format.toUpperCase()}.`);
  const id = crypto.randomUUID();
  const key = `${c.ws}/${row.id}/reports/${id}.${format}`;
  await c.bucket.put(key, bytes, { httpMetadata: { contentType: TYPES[format][0] } });
  await c.db.prepare("INSERT INTO reports (id, document_id, workspace_id, format, file_key, size, created_at) VALUES (?,?,?,?,?,?,?)").bind(id, row.id, c.ws, format, key, bytes.length, new Date().toISOString()).run();
  await logActivity(c, "report", `Generated ${format.toUpperCase()} report for ${row.title || row.name}`, row.id);
  return json({ ok: true, report: { id, format, size: bytes.length } }, 201);
});
export const onRequest = () => methodNotAllowed("GET, POST");
