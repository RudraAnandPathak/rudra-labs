import { json, readAsset, type Env } from "../../server/http";
import { DEFAULT_MODEL } from "../../server/assistant";
import type { Catalog } from "../../src/lib/shared/types";

/** GET /api/status – deployment health. Reports only whether bindings exist, never their values. */
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  let data: { generated_at: string | null; sources: number; operational: number } = { generated_at: null, sources: 0, operational: 0 };
  try { const c = await readAsset<Catalog>(env, request, "/data/catalog.json"); data = { generated_at: c.generated_at, sources: c.sources.length, operational: c.sources.filter(s => s.status === "operational").length }; } catch { /* report as unknown */ }
  return json({ ok: true, service: "AegisGrid", time: new Date().toISOString(), ai: { configured: !!env.AI, model: env.AI_MODEL || DEFAULT_MODEL }, data });
};
