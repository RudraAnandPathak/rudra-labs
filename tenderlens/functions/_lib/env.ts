export interface Env {
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  MAX_UPLOAD_BYTES?: string;
  AI_DAILY_LIMIT?: string;
  GEMINI_BASE_URL?: string; // for local testing against a stand-in service only
  /** Extra origins allowed to call the API from a browser, comma-separated. Empty means same-origin only. */
  ALLOWED_ORIGINS?: string;
  DB?: D1Database;
  BUCKET?: R2Bucket;
}

export const VERSION = "1.0.0";
export const maxUploadBytes = (env: Env) => Math.min(Number(env.MAX_UPLOAD_BYTES) || 15_728_640, 25_000_000);
export const aiConfigured = (env: Env) => Boolean(env.GEMINI_API_KEY && env.GEMINI_API_KEY.length > 10);
export const geminiConfig = (env: Env, timeoutMs = 55_000, fetchImpl?: typeof fetch) => ({ apiKey: env.GEMINI_API_KEY, model: env.GEMINI_MODEL || "gemini-3.8-flash", fetchImpl, baseUrl: env.GEMINI_BASE_URL, timeoutMs });
