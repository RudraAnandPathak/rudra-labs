import type { Env } from "../../_lib/env";
import { apiError, handle, json, methodNotAllowed, readBody } from "../../_lib/http";
import { rateLimit } from "../../_lib/ratelimit";
import { SERVICE_BY_ID } from "../../../lib/data";
import { EligibilityBody } from "../../../lib/schemas";
import { checkEligibility } from "../../../lib/engine/eligibility";

/** Stateless: the answers are used for this one check and are not stored or logged. */
export const onRequestPost: PagesFunction<Env> = handle(async ({ request, env }) => {
  await rateLimit(env, request, "calc", 240, 600);
  const body = await readBody(request, EligibilityBody, 16 * 1024);
  const s = SERVICE_BY_ID[body.serviceId];
  if (!s) return apiError("not_found", "No service with this id.", 404);
  return json({ ok: true, result: checkEligibility(s, body.profile), stored: false });
});
export const onRequest: PagesFunction<Env> = async () => methodNotAllowed("POST");
