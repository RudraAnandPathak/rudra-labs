import type { Env } from "../../_lib/env";
import { handle, json, methodNotAllowed, readBody } from "../../_lib/http";
import { rateLimit } from "../../_lib/ratelimit";
import { ComplaintInput, generateComplaint } from "../../../lib/engine/grievance";

/** The complaint is assembled from fixed wording plus what the person typed. It is never submitted, stored or logged. */
export const onRequestPost: PagesFunction<Env> = handle(async ({ request, env }) => {
  await rateLimit(env, request, "calc", 240, 600);
  const body = await readBody(request, ComplaintInput, 16 * 1024);
  return json({ ok: true, complaint: generateComplaint(body), submitted: false, stored: false });
});
export const onRequest: PagesFunction<Env> = async () => methodNotAllowed("POST");
