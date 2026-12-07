/// <reference types="@cloudflare/workers-types" />
export interface Env {
  DB?: D1Database;
  GEMINI_API_KEY?: string;
  /** Optional override. Defaults to a stable Gemini Flash model. */
  GEMINI_MODEL?: string;
}

export const DEFAULT_MODEL = 'gemini-3.6-flash';

export const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' },
  });

export const fail = (status: number, error: string) => json({ error }, status);

export async function readJson<T>(req: Request, maxBytes: number): Promise<T | null> {
  const len = Number(req.headers.get('content-length') ?? 0);
  if (len > maxBytes) return null;
  const text = await req.text();
  if (text.length > maxBytes) return null;
  try { return JSON.parse(text) as T; } catch { return null; }
}
