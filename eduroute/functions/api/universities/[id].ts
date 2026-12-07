import { completeness } from "../../../src/lib/search";
import { fail, handle, json } from "../_lib/http";
import { getIndex } from "../_lib/store";
export const onRequestGet = handle(async ({ env, params }) => {
  const id = String(params.id ?? "");
  if (!/^[a-z0-9-]{1,40}$/.test(id)) return fail(400, "invalid_id", "That is not a valid university id.");
  const ix = await getIndex(env.DB); const u = ix.universityById.get(id);
  if (!u) return fail(404, "not_found", "No university with that id.");
  const srcIds = new Set<string>([u.baseSourceId]);
  const programs = ix.programsByUni.get(id) ?? [], tuition = ix.tuitionByUni.get(id) ?? [], requirements = ix.requirementsByUni.get(id) ?? [], deadlines = ix.deadlinesByUni.get(id) ?? [], scholarships = ix.scholarshipsByUni.get(id) ?? [];
  for (const r of [...programs, ...tuition, ...requirements, ...deadlines, ...scholarships]) srcIds.add(r.sourceId);
  return json({ university: u, completeness: completeness(ix, u), programs, tuition, requirements, deadlines, scholarships, sources: [...srcIds].map((s) => ix.sourceById.get(s)!) });
});
