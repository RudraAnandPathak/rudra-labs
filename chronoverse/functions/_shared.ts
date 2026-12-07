/// <reference types="@cloudflare/workers-types" />
export interface Env { GEMINI_API_KEY?: string; GEMINI_MODEL?: string }
export const DEFAULT_MODEL = 'gemini-3.6-flash';
export const json = (data: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'x-content-type-options': 'nosniff', 'cache-control': 'no-store', ...extra } });
export const fail = (status: number, error: string) => json({ error }, status);
