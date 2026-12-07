import { z } from "zod";
import type { Env } from "../../_lib/env";
import { handle, HttpError, json, methodNotAllowed } from "../../_lib/http";
import { rateLimit } from "../../_lib/ratelimit";
import { fetchJson } from "../../_lib/fetchjson";

const Q = z.object({ q: z.string().trim().min(2).max(80) });
const Res = z.object({ results: z.array(z.object({ name: z.string(), latitude: z.number(), longitude: z.number(), admin1: z.string().optional(), admin2: z.string().optional(), country: z.string().optional(), country_code: z.string().optional() })).optional() });

export const onRequestGet: PagesFunction<Env> = handle(async ({ request, env }) => {
  await rateLimit(env, request, "geocode", 60, 600);
  const q = Q.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!q.success) throw new HttpError(422, "invalid_request", "q: enter at least 2 characters of a place name.");
  const base = env.GEOCODE_BASE_URL ?? "https://geocoding-api.open-meteo.com";
  const raw = await fetchJson(`${base}/v1/search?name=${encodeURIComponent(q.data.q)}&count=8&language=en&format=json&countryCode=IN`, { errorCode: "geocode_unavailable", errorMessage: "The place search is not available right now" });
  const parsed = Res.safeParse(raw);
  if (!parsed.success) throw new HttpError(502, "geocode_unavailable", "The place search sent data in an unexpected format.");
  return json({ ok: true, places: (parsed.data.results ?? []).map((r) => ({ name: r.name, state: r.admin1 ?? null, district: r.admin2 ?? null, latitude: r.latitude, longitude: r.longitude })), source: "Open-Meteo Geocoding (open-meteo.com)" });
});
export const onRequest: PagesFunction<Env> = async () => methodNotAllowed("GET");
