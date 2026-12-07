import { z } from "zod";
import { handle, json, readBody, methodNotAllowed } from "../../../_lib/http";
import { workspace } from "../../../_lib/auth";
import { getDoc, toDoc, logActivity } from "../../../_lib/store";
import { AnalysisSchema } from "../../../../lib/core/schema";
import type { Analysis } from "../../../../lib/core/types";

const Body = z.object({ analysis: AnalysisSchema });
const first = (a: Analysis, k: keyof Analysis["fields"]) => a.fields[k].entries[0];

/** The analysis is computed in the browser; the server validates its shape and stores it with a few searchable columns. */
export const onRequestPut = handle(async ({ request, env, params }) => {
  const c = await workspace(request, env);
  const { analysis } = await readBody(request, Body, 6_000_000);
  const row = await getDoc(c, String(params.id));
  const now = new Date().toISOString();
  const title = first(analysis, "title")?.text.slice(0, 300) ?? null;
  const dl = first(analysis, "submissionDeadline")?.iso ?? null;
  await c.db.prepare("UPDATE documents SET processing='analysed', analysis_mode=?, analysis_json=?, analysed_at=?, title=?, reference_no=?, authority=?, est_value=?, emd_amount=?, deadline=?, updated_at=? WHERE id=? AND workspace_id=?")
    .bind(analysis.mode, JSON.stringify(analysis), analysis.analysedAt || now, title, first(analysis, "referenceNo")?.text.slice(0, 200) ?? null, first(analysis, "authority")?.text.slice(0, 300) ?? null,
      first(analysis, "estimatedValue")?.amount ?? null, first(analysis, "emd")?.amount ?? null, dl, now, row.id, c.ws).run();
  await logActivity(c, "analysed", `Analysed ${title || row.name}`, row.id);
  return json({ ok: true, document: toDoc(await getDoc(c, row.id), true) });
});
export const onRequest = () => methodNotAllowed("PUT");
