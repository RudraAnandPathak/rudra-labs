import type { Env } from "../../_lib/env";
import { handle, json, methodNotAllowed, readBody } from "../../_lib/http";
import { rateLimit } from "../../_lib/ratelimit";
import { ComplaintRequest } from "../../_lib/schemas";
import { verifyBill } from "../../../lib/verify";
import { buildComplaint } from "../../../lib/complaint";

/** Drafts a request for review. It is returned for the user to edit; BillSage never submits anything. */
export const onRequestPost: PagesFunction<Env> = handle(async ({ request, env }) => {
  const body = await readBody(request, ComplaintRequest, 400_000);
  await rateLimit(env, request, "calc", 240, 600);
  const verification = verifyBill(body.bill, { tariff: body.tariff ?? undefined });
  const complaint = buildComplaint({ bill: body.bill, verification, includeIds: body.includeIds, providerName: body.providerName, complainant: body.complainant, requestedAction: body.requestedAction, date: new Date().toISOString().slice(0, 10) });
  return json({ ok: true, complaint, submitted: false, note: "This draft has not been sent anywhere. Review and edit it, then send it to your provider yourself." });
});
export const onRequest: PagesFunction<Env> = async () => methodNotAllowed("POST");
