import type { Env } from "../../_lib/env";
import { apiError, handle, json, methodNotAllowed, readBody } from "../../_lib/http";
import { rateLimit } from "../../_lib/ratelimit";
import { SERVICE_BY_ID } from "../../../lib/data";
import { ReportBody } from "../../../lib/schemas";
import { InputError } from "../../../lib/errors";
import { generateComplaint, ComplaintInput } from "../../../lib/engine/grievance";
import { applicationReport, checklistReport, complaintReport, comparisonReport, guideReport, reportToText, type ReportDoc } from "../../../lib/engine/reportdoc";

/** Returns the report as a structured document or plain text. PDFs are drawn in the browser so personal details need not travel to a server. */
export const onRequestPost: PagesFunction<Env> = handle(async ({ request, env }) => {
  await rateLimit(env, request, "calc", 120, 600);
  const b = await readBody(request, ReportBody, 128 * 1024);
  const date = new Date().toISOString().slice(0, 10);
  const svc = b.serviceId ? SERVICE_BY_ID[b.serviceId] : undefined;
  let doc: ReportDoc;
  switch (b.type) {
    case "checklist": if (!svc) return apiError("not_found", "serviceId is required and must exist.", 404); doc = checklistReport(svc, b.have, b.lang, date); break;
    case "guide": if (!svc) return apiError("not_found", "serviceId is required and must exist.", 404); doc = guideReport(svc, b.done, b.lang, date); break;
    case "complaint": { if (!b.complaint) throw new InputError("complaint: required", "complaint"); const c = generateComplaint(ComplaintInput.parse({ ...b.complaint, lang: b.lang })); doc = complaintReport(c, b.lang, date); break; }
    case "comparison": { const list = (b.serviceIds ?? []).map((id) => SERVICE_BY_ID[id]).filter(Boolean); if (list.length < 2) throw new InputError("serviceIds: choose two or three services to compare", "serviceIds"); doc = comparisonReport(list, b.lang, date); break; }
    case "application": { if (!b.application) throw new InputError("application: required", "application"); const a = b.application; doc = applicationReport({ ...a, id: a.id ?? "draft", createdAt: date }, b.lang, date); break; }
  }
  if (b.format === "text") return new Response(reportToText(doc), { status: 200, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
  return json({ ok: true, report: doc });
});
export const onRequest: PagesFunction<Env> = async () => methodNotAllowed("POST");
