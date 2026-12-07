import { z } from "zod";
import { DEFAULT_SCHOLARSHIP_FILTERS, filterScholarships } from "../../src/lib/search";
import { fail, handle, json } from "./_lib/http";
import { getIndex } from "./_lib/store";
const schema = z.object({ q: z.string().max(120).default(""), level: z.enum(["bachelors", "masters", "doctoral"]).optional(), category: z.enum(["fully_funded", "partially_funded", "merit", "need", "government", "university", "research"]).optional(), country: z.string().regex(/^[A-Z]{2}$/).optional() });
export const onRequestGet = handle(async ({ request, env }) => {
  const p = schema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!p.success) return fail(400, "invalid_query", "One of the filters is not valid.");
  const rows = filterScholarships(await getIndex(env.DB), { ...DEFAULT_SCHOLARSHIP_FILTERS, q: p.data.q, level: p.data.level ?? "", categories: p.data.category ? [p.data.category] : [], hostCountry: p.data.country ?? "" });
  return json({ count: rows.length, scholarships: rows });
});
