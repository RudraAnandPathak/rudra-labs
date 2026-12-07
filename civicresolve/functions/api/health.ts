import type { Env } from "../_lib/env";
import { aiConfigured, VERSION } from "../_lib/env";
import { handle, json, methodNotAllowed } from "../_lib/http";
import { DATASET_VERSION, DEPARTMENTS, SCHEMES, SERVICES, SOURCES } from "../../lib/data";

export const onRequestGet: PagesFunction<Env> = handle(async ({ env }) => {
  let db: "not_bound" | "ok" | "error" = "not_bound";
  if (env.DB) {
    try { await env.DB.prepare("SELECT 1").first(); db = "ok"; } catch { db = "error"; }
  }
  const healthy = db !== "error";
  return json({ ok: healthy, status: healthy ? "healthy" : "degraded", app: "civicresolve", version: VERSION, time: new Date().toISOString(), dataset: { version: DATASET_VERSION, services: SERVICES.length, schemes: SCHEMES.length, departments: DEPARTMENTS.length, sources: SOURCES.length }, ai: { configured: aiConfigured(env), model: env.GEMINI_MODEL ?? null }, database: db }, healthy ? 200 : 503);
});
export const onRequest: PagesFunction<Env> = async () => methodNotAllowed("GET");
