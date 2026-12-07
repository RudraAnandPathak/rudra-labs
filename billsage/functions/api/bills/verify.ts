import type { Env } from "../../_lib/env";
import { handle, json, methodNotAllowed, readBody } from "../../_lib/http";
import { rateLimit } from "../../_lib/ratelimit";
import { BillRequest } from "../../_lib/schemas";
import { verifyBill } from "../../../lib/verify";

export const onRequestPost: PagesFunction<Env> = handle(async ({ request, env }) => {
  const { bill, tariff, tolerance } = await readBody(request, BillRequest, 400_000);
  await rateLimit(env, request, "calc", 240, 600);
  return json({ ok: true, verification: verifyBill(bill, { tariff: tariff ?? undefined, tolerance }) });
});
export const onRequest: PagesFunction<Env> = async () => methodNotAllowed("POST");
