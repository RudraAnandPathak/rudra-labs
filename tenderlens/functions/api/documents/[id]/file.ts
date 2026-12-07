import { handle, HttpError, methodNotAllowed } from "../../../_lib/http";
import { workspace } from "../../../_lib/auth";
import { getDoc, dispositionName } from "../../../_lib/store";

/** Streams the original upload. Always served as an attachment unless ?inline=1 and the type is a PDF, so an uploaded file can never run as a page. */
export const onRequestGet = handle(async ({ request, env, params }) => {
  const c = await workspace(request, env);
  const row = await getDoc(c, String(params.id));
  const obj = await c.bucket.get(row.file_key);
  if (!obj) throw new HttpError(404, "file_missing", "The stored file is missing. Upload it again.");
  const inline = new URL(request.url).searchParams.get("inline") === "1" && row.kind === "pdf";
  return new Response(obj.body, { headers: {
    "content-type": row.mime, "content-length": String(obj.size), "cache-control": "private, no-store", "x-content-type-options": "nosniff",
    "content-disposition": inline ? "inline" : dispositionName(row.name), "content-security-policy": "sandbox; default-src 'none'",
  } });
});
export const onRequest = () => methodNotAllowed("GET");
