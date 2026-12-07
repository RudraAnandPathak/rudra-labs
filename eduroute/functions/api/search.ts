import { z } from "zod";
import { globalSearch } from "../../src/lib/search";
import { fail, handle, json } from "./_lib/http";
import { getIndex } from "./_lib/store";
const q = z.object({ q: z.string().trim().min(1).max(120), limit: z.coerce.number().int().min(1).max(50).default(20) });
export const onRequestGet = handle(async ({ request, env }) => {
  const p = q.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!p.success) return fail(400, "invalid_query", "Provide a search term in q (1–120 characters).");
  return json({ query: p.data.q, hits: globalSearch(await getIndex(env.DB), p.data.q, p.data.limit) });
});
