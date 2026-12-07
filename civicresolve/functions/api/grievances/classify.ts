import type { Env } from "../../_lib/env";
import { handle, json, methodNotAllowed, readBody } from "../../_lib/http";
import { rateLimit } from "../../_lib/ratelimit";
import { ClassifyBody } from "../../../lib/schemas";
import { classifyGrievance } from "../../../lib/engine/grievance";
import { GRIEVANCE_CATEGORIES, DEPT_BY_ID, sourcesFor } from "../../../lib/data";

export const onRequestPost: PagesFunction<Env> = handle(async ({ request, env }) => {
  await rateLimit(env, request, "calc", 240, 600);
  const body = await readBody(request, ClassifyBody, 8 * 1024);
  const c = classifyGrievance(body.text);
  const view = (g: typeof c.category) => ({ ...g, department: DEPT_BY_ID[g.departmentId] ?? null, sourceDetails: sourcesFor(g.sources) });
  return json({ ok: true, confidence: c.confidence, matched: c.matched, category: view(c.category), alternatives: c.alternatives.map(view), allCategories: GRIEVANCE_CATEGORIES.map((g) => ({ id: g.id, name: g.name })) });
});
export const onRequest: PagesFunction<Env> = async () => methodNotAllowed("POST");
