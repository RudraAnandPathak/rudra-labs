import type { Env } from "../../_lib/env";
import { apiError, handle, json, methodNotAllowed } from "../../_lib/http";
import { rateLimit } from "../../_lib/ratelimit";
import { SERVICE_BY_ID } from "../../../lib/data";
import { describeService } from "../../../lib/engine/present";

export const onRequestGet: PagesFunction<Env> = handle(async ({ request, env, params }) => {
  await rateLimit(env, request, "read", 240, 600);
  const id = String(params.id ?? "");
  const s = SERVICE_BY_ID[id];
  if (!s) return apiError("not_found", "No service with this id.", 404);
  return json({ ok: true, service: describeService(s) });
});
export const onRequest: PagesFunction<Env> = async () => methodNotAllowed("GET");
