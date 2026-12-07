import type { Env } from "../../_lib/env";
import { handle, json, methodNotAllowed, readBody } from "../../_lib/http";
import { rateLimit } from "../../_lib/ratelimit";
import { ReportRequest } from "../../_lib/schemas";
import { buildReport } from "../../../lib/report/model";

/** Assembles the report content. The browser draws the PDF so no bill content is held or rendered on the server. */
export const onRequestPost: PagesFunction<Env> = handle(async ({ request, env }) => {
  const body = await readBody(request, ReportRequest, 900_000);
  await rateLimit(env, request, "calc", 240, 600);
  return json({ ok: true, report: buildReport({ bill: body.bill, history: body.history, tariff: body.tariff }) });
});
export const onRequest: PagesFunction<Env> = async () => methodNotAllowed("POST");
