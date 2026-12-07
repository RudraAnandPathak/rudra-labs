import { handle, json } from "../_lib/http";
import { aiConfigured, VERSION } from "../_lib/env";

export const onRequestGet = handle(async ({ env }) =>
  json({ ok: true, version: VERSION, time: new Date().toISOString(), services: { database: Boolean(env.DB), storage: Boolean(env.BUCKET), ai: aiConfigured(env) } }));
