import type { Env } from "../../_lib/env";
import { apiError, handle, json, methodNotAllowed, readBody } from "../../_lib/http";
import { rateLimit } from "../../_lib/ratelimit";
import { SERVICE_BY_ID } from "../../../lib/data";
import { ChecklistBody } from "../../../lib/schemas";
import { buildChecklist, checklistText } from "../../../lib/engine/checklist";

export const onRequestPost: PagesFunction<Env> = handle(async ({ request, env }) => {
  await rateLimit(env, request, "calc", 240, 600);
  const body = await readBody(request, ChecklistBody, 16 * 1024);
  const s = SERVICE_BY_ID[body.serviceId];
  if (!s) return apiError("not_found", "No service with this id.", 404);
  const checklist = buildChecklist(s, body.have);
  return json({ ok: true, checklist, printable: checklistText(s, checklist, body.lang) });
});
export const onRequest: PagesFunction<Env> = async () => methodNotAllowed("POST");
