import type { Env } from "../../_lib/env";
import { handle, json, methodNotAllowed } from "../../_lib/http";
import { rateLimit } from "../../_lib/ratelimit";
import { DEPARTMENTS, sourcesFor } from "../../../lib/data";
import { normalize } from "../../../lib/engine/text";

/** Every contact in the directory carries the official page it was read from. Departments with no verified contact show none. */
export const onRequestGet: PagesFunction<Env> = handle(async ({ request, env }) => {
  await rateLimit(env, request, "read", 240, 600);
  const u = new URL(request.url);
  const q = normalize(u.searchParams.get("q") ?? ""), state = u.searchParams.get("state"), district = u.searchParams.get("district"), level = u.searchParams.get("level");
  const list = DEPARTMENTS.filter((d) => (!state || d.state === state || d.state === "IN") && (!level || d.level === level) && (!district || !d.district || normalize(d.district) === normalize(district)) && (!q || normalize(`${d.name.en} ${d.name.hi} ${d.about?.en ?? ""} ${d.district ?? ""}`).includes(q)));
  return json({ ok: true, count: list.length, departments: list.map((d) => ({ ...d, sourceDetails: sourcesFor([...d.sources, ...d.contacts.flatMap((c) => c.src)]) })), districts: [...new Set(DEPARTMENTS.map((d) => d.district).filter(Boolean))] });
});
export const onRequest: PagesFunction<Env> = async () => methodNotAllowed("GET");
