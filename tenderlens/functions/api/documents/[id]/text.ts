import { handle, json, methodNotAllowed } from "../../../_lib/http";
import { workspace } from "../../../_lib/auth";
import { getDoc, loadPages } from "../../../_lib/store";

export const onRequestGet = handle(async ({ request, env, params }) => {
  const c = await workspace(request, env);
  const row = await getDoc(c, String(params.id));
  return json({ ok: true, pages: await loadPages(c, row) });
});
export const onRequest = () => methodNotAllowed("GET");
