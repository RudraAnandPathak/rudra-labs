import type { Env } from "../../_lib/env";
import { apiError, handle, json, methodNotAllowed } from "../../_lib/http";
import { rateLimit } from "../../_lib/ratelimit";
import { SCHEMES, SCHEME_BY_ID, sourcesFor } from "../../../lib/data";
import { normalize } from "../../../lib/engine/text";

export const onRequestGet: PagesFunction<Env> = handle(async ({ request, env }) => {
  await rateLimit(env, request, "read", 240, 600);
  const u = new URL(request.url);
  const id = u.searchParams.get("id");
  if (id) {
    const s = SCHEME_BY_ID[id];
    if (!s) return apiError("not_found", "No scheme with this id.", 404);
    return json({ ok: true, scheme: s, sourceDetails: sourcesFor([...s.sources, ...s.eligibility.flatMap((x) => x.src), ...s.benefits.flatMap((x) => x.src)]) });
  }
  const level = u.searchParams.get("level"), category = u.searchParams.get("category"), state = u.searchParams.get("state"), q = normalize(u.searchParams.get("q") ?? "");
  const list = SCHEMES.filter((s) => (!level || s.level === level) && (!category || s.category === category) && (!state || s.state === state || s.state === "IN") && (!q || normalize(`${s.name.en} ${s.name.hi} ${s.overview.en} ${s.overview.hi}`).includes(q)));
  return json({ ok: true, count: list.length, schemes: list });
});
export const onRequest: PagesFunction<Env> = async () => methodNotAllowed("GET");
