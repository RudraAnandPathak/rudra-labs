export interface Env {
  DB: D1Database;
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
}
export type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;
export const SECURITY_HEADERS: Record<string, string> = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
};
export function json(body: unknown, status = 200, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...SECURITY_HEADERS, ...extra } });
}
export function fail(status: number, code: string, message: string, extra: Record<string, string> = {}): Response {
  return json({ error: { code, message } }, status, extra);
}
export async function readJson(request: Request, maxBytes = 16_000): Promise<unknown> {
  const len = Number(request.headers.get("content-length") ?? "0");
  if (len > maxBytes) throw new HttpError(413, "too_large", "The request body is too large.");
  const type = request.headers.get("content-type") ?? "";
  if (!type.includes("application/json")) throw new HttpError(415, "unsupported_type", "Send the request as application/json.");
  const text = await request.text();
  if (text.length > maxBytes) throw new HttpError(413, "too_large", "The request body is too large.");
  try { return JSON.parse(text); } catch { throw new HttpError(400, "bad_json", "The request body is not valid JSON."); }
}
export class HttpError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}
export function handle(fn: (ctx: { request: Request; env: Env; params: Record<string, string | string[]> }) => Promise<Response>) {
  return async (ctx: { request: Request; env: Env; params: Record<string, string | string[]> }): Promise<Response> => {
    try {
      if (!ctx.env.DB) return fail(503, "no_database", "The database is not connected to this deployment.");
      return await fn(ctx);
    } catch (e) {
      if (e instanceof HttpError) return fail(e.status, e.code, e.message);
      console.error("api_error", (e as Error).name); // name only: never log request bodies or keys
      return fail(500, "internal", "Something went wrong on the server. Try again.");
    }
  };
}
