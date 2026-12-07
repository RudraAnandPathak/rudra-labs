import type { Env } from "../../_lib/env";
import { maxUploadBytes } from "../../_lib/env";
import { handle, HttpError, json, methodNotAllowed } from "../../_lib/http";
import { rateLimit } from "../../_lib/ratelimit";

export type DetectedKind = "pdf" | "png" | "jpeg";

/** Identifies a file by its first bytes, not by its name or the type the browser claims. */
export function detectKind(bytes: Uint8Array): DetectedKind | null {
  const startsWith = (sig: number[]) => sig.every((b, i) => bytes[i] === b);
  if (startsWith([0x25, 0x50, 0x44, 0x46, 0x2d])) return "pdf";
  if (startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "png";
  if (startsWith([0xff, 0xd8, 0xff])) return "jpeg";
  return null;
}

const safeName = (n: string) => n.replace(/[^\w.\- ]+/g, "_").slice(0, 80);

/**
 * Validates an upload and returns what it is. Nothing is stored: the file is read, checked and discarded.
 * The browser then reads the text of a PDF itself, or sends images for AI reading with the user's consent.
 */
export const onRequestPost: PagesFunction<Env> = handle(async ({ request, env }) => {
  await rateLimit(env, request, "upload", 60, 600);
  const limit = maxUploadBytes(env);
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > limit + 4096) throw new HttpError(413, "too_large", `Files can be up to ${Math.round(limit / 1024 / 1024)} MB.`);
  const ct = request.headers.get("content-type") ?? "";
  if (!ct.toLowerCase().includes("multipart/form-data")) throw new HttpError(415, "unsupported_media_type", "Upload the file as multipart form data.");
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    throw new HttpError(400, "invalid_upload", "The upload could not be read.");
  }
  const file = form.get("file");
  if (!(file instanceof File)) throw new HttpError(400, "no_file", "Choose a PDF, JPG or PNG file.");
  if (file.size === 0) throw new HttpError(400, "empty_file", "That file is empty.");
  if (file.size > limit) throw new HttpError(413, "too_large", `Files can be up to ${Math.round(limit / 1024 / 1024)} MB.`);
  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const kind = detectKind(head);
  if (!kind) throw new HttpError(415, "unsupported_file", "Only PDF, JPG, JPEG and PNG files are supported. The file contents do not match one of these types.");
  return json({ ok: true, kind, mimeType: kind === "pdf" ? "application/pdf" : kind === "png" ? "image/png" : "image/jpeg", size: file.size, name: safeName(file.name), stored: false });
});

export const onRequest: PagesFunction<Env> = async () => methodNotAllowed("POST");
