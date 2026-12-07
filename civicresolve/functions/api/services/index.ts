import type { Env } from "../../_lib/env";
import { handle, json, methodNotAllowed } from "../../_lib/http";
import { rateLimit } from "../../_lib/ratelimit";
import { SERVICES, categoryCounts } from "../../../lib/data";
import { summarizeService } from "../../../lib/engine/present";

export const onRequestGet: PagesFunction<Env> = handle(async ({ request, env }) => {
  await rateLimit(env, request, "read", 240, 600);
  const u = new URL(request.url);
  const category = u.searchParams.get("category");
  const state = u.searchParams.get("state");
  const verification = u.searchParams.get("verification");
  const list = SERVICES.filter((s) => (!category || s.category === category) && (!state || s.state === state || s.state === "IN") && (!verification || s.verification === verification));
  return json({ ok: true, count: list.length, services: list.map(summarizeService), categories: categoryCounts() });
});
export const onRequest: PagesFunction<Env> = async () => methodNotAllowed("GET");
