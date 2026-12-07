import { z } from "zod";
import { DEFAULT_UNI_FILTERS, completeness, filterUniversities } from "../../../src/lib/search";
import { fail, handle, json } from "../_lib/http";
import { getIndex } from "../_lib/store";
const schema = z.object({
  q: z.string().max(120).default(""), country: z.string().regex(/^[A-Z]{2}$/).optional(), type: z.enum(["public", "private"]).optional(),
  level: z.enum(["bachelors", "masters", "doctoral"]).optional(), subject: z.string().max(60).default(""),
  sort: z.enum(["name", "country", "established", "tuition", "completeness"]).default("name"), dir: z.enum(["asc", "desc"]).default("asc"),
});
export const onRequestGet = handle(async ({ request, env }) => {
  const p = schema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!p.success) return fail(400, "invalid_query", "One of the filters is not valid.");
  const ix = await getIndex(env.DB);
  const rows = filterUniversities(ix, { ...DEFAULT_UNI_FILTERS, q: p.data.q, countries: p.data.country ? [p.data.country] : [], type: p.data.type ?? "", level: p.data.level ?? "", subject: p.data.subject, sort: p.data.sort, dir: p.data.dir });
  return json({ count: rows.length, universities: rows.map((u) => ({ ...u, completeness: completeness(ix, u) })) });
});
