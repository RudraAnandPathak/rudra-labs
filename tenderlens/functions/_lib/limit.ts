import type { Env } from "./env";
import { rateLimit } from "./ratelimit";

/** Per-workspace hourly burst limit plus a per-day cap (AI_DAILY_LIMIT) so one browser cannot use up the Gemini quota. */
export async function dailyLimit(env: Env, request: Request, ws: string, bucket: string) {
  await rateLimit(env, request, `ai-${bucket}`, 30, 3600, ws);
  await rateLimit(env, request, "ai-day", Math.max(1, Number(env.AI_DAILY_LIMIT) || 200), 86_400, ws);
}
