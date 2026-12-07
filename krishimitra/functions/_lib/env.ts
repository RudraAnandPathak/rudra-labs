export interface Env {
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  MAX_UPLOAD_BYTES?: string;
  AI_DAILY_LIMIT?: string;
  GEMINI_BASE_URL?: string; // for local testing against a stand-in service only
  /** Full data.gov.in resource URL of the mandi price dataset, e.g. https://api.data.gov.in/resource/<resource-id>. Not set by default. */
  MANDI_API_URL?: string;
  MANDI_API_KEY?: string;
  /** For local testing against a stand-in only. */
  WEATHER_BASE_URL?: string;
  GEOCODE_BASE_URL?: string;
  DB?: D1Database;
}

export const VERSION = "1.0.0";
export const maxUploadBytes = (env: Env) => Math.min(Number(env.MAX_UPLOAD_BYTES) || 6_291_456, 10_000_000);
export const aiConfigured = (env: Env) => Boolean(env.GEMINI_API_KEY && env.GEMINI_API_KEY.length > 10);
export const geminiConfig = (env: Env, fetchImpl?: typeof fetch) => ({ apiKey: env.GEMINI_API_KEY, model: env.GEMINI_MODEL || "gemini-3.5-flash-lite", fetchImpl, baseUrl: env.GEMINI_BASE_URL });
