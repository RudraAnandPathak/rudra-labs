import type { Env } from "../../_lib/env";
import { handle, methodNotAllowed, readBody } from "../../_lib/http";
import { rateLimit } from "../../_lib/ratelimit";
import { ReportBody } from "../../../lib/schemas";
import { buildCsv } from "../../../lib/csv";

/** CSV export. PDF reports are built in the browser so that farm data never has to be sent to a server for them. */
export const onRequestPost: PagesFunction<Env> = handle(async ({ request, env }) => {
  await rateLimit(env, request, "reports", 60, 600);
  const body = await readBody(request, ReportBody, 1_000_000);
  const name = body.title.replace(/[^\wऀ-ॿ-]+/g, "_").slice(0, 60) || "report";
  return new Response(buildCsv(body.columns, body.rows), { status: 200, headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${encodeURIComponent(name)}.csv"`, "cache-control": "no-store", "x-content-type-options": "nosniff" } });
});
export const onRequest: PagesFunction<Env> = async () => methodNotAllowed("POST");
