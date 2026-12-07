import type { Env } from "../../_lib/env";
import { handle, json, methodNotAllowed, readBody } from "../../_lib/http";
import { rateLimit } from "../../_lib/ratelimit";
import { ApplicationBody } from "../../../lib/schemas";
import { SERVICE_BY_ID } from "../../../lib/data";
import { InputError } from "../../../lib/errors";

/**
 * Validates and normalises an application record and sends it back. Records are kept in the person's own browser;
 * the server stores nothing, so there is no account and nothing to leak. Tracking is user-maintained: no portal is queried.
 */
export const onRequestPost: PagesFunction<Env> = handle(async ({ request, env }) => {
  await rateLimit(env, request, "calc", 240, 600);
  const b = await readBody(request, ApplicationBody, 64 * 1024);
  if (b.serviceId && !SERVICE_BY_ID[b.serviceId]) throw new InputError("serviceId: unknown service", "serviceId");
  if (b.submittedOn && b.expectedBy && b.expectedBy < b.submittedOn) throw new InputError("expectedBy: cannot be before the submission date", "expectedBy");
  const now = new Date().toISOString();
  const record = { ...b, id: b.id ?? crypto.randomUUID(), createdAt: now };
  return json({ ok: true, record, stored: "client_only" });
});
export const onRequest: PagesFunction<Env> = async () => methodNotAllowed("POST");
