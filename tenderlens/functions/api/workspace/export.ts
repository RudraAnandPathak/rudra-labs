import { handle, methodNotAllowed } from "../../_lib/http";
import { workspace } from "../../_lib/auth";
import { dispositionName } from "../../_lib/store";

/** Everything stored for this workspace as one JSON file (extracted text and analyses; original files are downloaded per tender). */
export const onRequestGet = handle(async ({ request, env }) => {
  const c = await workspace(request, env, { needBucket: false });
  const docs = await c.db.prepare("SELECT id, name, kind, size, page_count, tender_status, notes, analysis_json, analysed_at, created_at FROM documents WHERE workspace_id = ? AND deleted_at IS NULL").bind(c.ws).all<Record<string, unknown>>();
  const items = await c.db.prepare("SELECT document_id, id, category, text, source_ref, done, custom, position FROM checklist_items WHERE workspace_id = ?").bind(c.ws).all();
  const profile = await c.db.prepare("SELECT profile_json FROM profiles WHERE workspace_id = ?").bind(c.ws).first<{ profile_json: string }>();
  const body = JSON.stringify({ app: "TenderLens by Rudra Labs", exportedAt: new Date().toISOString(), profile: profile ? JSON.parse(profile.profile_json) : null,
    tenders: docs.results.map((d) => ({ ...d, analysis_json: undefined, analysis: d.analysis_json ? JSON.parse(String(d.analysis_json)) : null })), checklist: items.results }, null, 2);
  return new Response(body, { headers: { "content-type": "application/json; charset=utf-8", "content-disposition": dispositionName("tenderlens-export.json"), "cache-control": "no-store" } });
});
export const onRequest = () => methodNotAllowed("GET");
