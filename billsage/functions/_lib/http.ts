import type { ZodType } from "zod";
import type { Env } from "./env";

const BASE_HEADERS = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" };

export function json(data: unknown, status = 200, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), { status, headers: { ...BASE_HEADERS, ...extra } });
}

export function apiError(code: string, message: string, status = 400, extra: Record<string, unknown> = {}): Response {
  return json({ ok: false, error: { code, message, ...extra } }, status);
}

export class HttpError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

/** Reads a JSON body with a hard size limit, then validates it. Bill content is never logged. */
export async function readBody<T>(request: Request, schema: ZodType<T>, maxBytes: number): Promise<T> {
  const ct = request.headers.get("content-type") ?? "";
  if (!ct.toLowerCase().includes("application/json")) throw new HttpError(415, "unsupported_media_type", "Send the request as application/json.");
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > maxBytes) throw new HttpError(413, "too_large", `The request is larger than the ${Math.round(maxBytes / 1024 / 1024)} MB limit.`);
  const raw = await request.text();
  if (raw.length > maxBytes) throw new HttpError(413, "too_large", `The request is larger than the ${Math.round(maxBytes / 1024 / 1024)} MB limit.`);
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new HttpError(400, "invalid_json", "The request body is not valid JSON.");
  }
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    throw new HttpError(422, "invalid_request", `${first?.path.join(".") || "request"}: ${first?.message ?? "invalid"}`);
  }
  return parsed.data;
}

type Handler<E> = (ctx: { request: Request; env: E }) => Promise<Response>;

/** Wraps a handler so failures return a clean JSON error and never leak internals. */
export function handle(fn: Handler<Env>): PagesFunction<Env> {
  return async (ctx) => {
    try {
      return await fn({ request: ctx.request, env: ctx.env });
    } catch (e) {
      if (e instanceof HttpError) return apiError(e.code, e.message, e.status);
      // Deliberately no details: request bodies contain personal bills.
      return apiError("internal_error", "Something went wrong on the server. Try again.", 500);
    }
  };
}

export const methodNotAllowed = (allow: string) => new Response(JSON.stringify({ ok: false, error: { code: "method_not_allowed", message: `Use ${allow}.` } }), { status: 405, headers: { ...BASE_HEADERS, allow } });
