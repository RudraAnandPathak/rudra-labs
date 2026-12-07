import type { Env } from "../../_lib/env";
import { handle, json, methodNotAllowed } from "../../_lib/http";
import { SCHEMES, SCHEME_DATA_NOTE, SCHEME_CATEGORIES } from "../../../lib/data/schemes";
import { filterSchemes } from "../../../lib/schemes";

export const onRequestGet: PagesFunction<Env> = handle(async ({ request }) => {
  const u = new URL(request.url);
  const q = (u.searchParams.get("q") ?? "").slice(0, 80);
  const category = u.searchParams.get("category");
  return json({ ok: true, schemes: filterSchemes(q, category && SCHEME_CATEGORIES.some((c) => c.id === category) ? category : null), total: SCHEMES.length, note: SCHEME_DATA_NOTE });
});
export const onRequest: PagesFunction<Env> = async () => methodNotAllowed("GET");
