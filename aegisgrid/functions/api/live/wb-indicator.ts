import { cached, clientKey, errorResponse, fetchUpstream, json, rateLimit, type Env } from "../../../server/http";
import { normaliseWbIndicator } from "../../../server/live";
import { parseCountryList, parseWdiCode, parseYearRange } from "../../../src/lib/shared/validation";

/** GET /api/live/wb-indicator?code=EG.ELC.ACCS.ZS&countries=IND;BRA&start=2015&end=2024 – cached 12 h at the edge. */
export const onRequestGet: PagesFunction<Env> = async ({ request, waitUntil }) => {
  try {
    if (!rateLimit(`wb:${clientKey(request)}`, 30, 30)) return json({ error: "Too many requests – please wait a minute." }, 429, { "retry-after": "60" });
    const u = new URL(request.url);
    const code = parseWdiCode(u.searchParams.get("code"));
    const countries = parseCountryList(u.searchParams.get("countries"));
    const [start, end] = parseYearRange(u.searchParams.get("start") ?? "2000", u.searchParams.get("end") ?? String(new Date().getUTCFullYear()), [1960, new Date().getUTCFullYear()]);
    const key = `wb:${code}:${countries}:${start}:${end}`;
    return await cached(request, key, 43200, async () => {
      const r = await fetchUpstream(`https://api.worldbank.org/v2/country/${countries}/indicator/${code}?format=json&per_page=20000&date=${start}:${end}`, { name: "World Bank API" });
      return json(normaliseWbIndicator(code, await r.json()));
    }, waitUntil);
  } catch (e) { return errorResponse(e); }
};
