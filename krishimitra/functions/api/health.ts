import type { Env } from "../_lib/env";
import { VERSION, aiConfigured } from "../_lib/env";
import { json, methodNotAllowed } from "../_lib/http";

export const onRequestGet: PagesFunction<Env> = async ({ env }) =>
  json({ ok: true, service: "krishimitra", version: VERSION, ai: { configured: aiConfigured(env), model: aiConfigured(env) ? env.GEMINI_MODEL || "gemini-3.5-flash-lite" : null }, rateLimitStore: env.DB ? "d1" : "memory" });

export const onRequest: PagesFunction<Env> = async () => methodNotAllowed("GET");
