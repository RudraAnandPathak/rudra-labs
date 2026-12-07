import { handle, json } from "./_lib/http";
import { GEMINI_DEFAULT_MODEL } from "./_lib/gemini";
export const onRequestGet = handle(async ({ env }) => {
  let rows = 0;
  try { rows = (await env.DB.prepare("SELECT COUNT(*) AS n FROM universities").first<{ n: number }>())?.n ?? 0; } catch { /* migrations not applied */ }
  return json({ ok: rows > 0, database: rows > 0 ? "ready" : "empty", universities: rows, ai: { configured: Boolean(env.GEMINI_API_KEY), provider: "Google Gemini", model: env.GEMINI_API_KEY ? env.GEMINI_MODEL || GEMINI_DEFAULT_MODEL : null } });
});
