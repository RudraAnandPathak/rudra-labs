import { z } from "zod";
import type { Env } from "../../_lib/env";
import { handle, HttpError, json, methodNotAllowed } from "../../_lib/http";
import { rateLimit } from "../../_lib/ratelimit";
import { fetchJson } from "../../_lib/fetchjson";
import { normalizeForecast, deriveAlerts, summarize, WEATHER_CODE_NOTE, ALERT_RULES } from "../../../lib/weather";

const Q = z.object({ lat: z.coerce.number().min(-90).max(90), lon: z.coerce.number().min(-180).max(180), days: z.coerce.number().int().min(1).max(16).default(7), place: z.string().max(80).optional() });
const DAILY = "temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,et0_fao_evapotranspiration,wind_speed_10m_max";

export const onRequestGet: PagesFunction<Env> = handle(async ({ request, env }) => {
  await rateLimit(env, request, "weather", 120, 600);
  const u = new URL(request.url);
  const q = Q.safeParse(Object.fromEntries(u.searchParams));
  if (!q.success) throw new HttpError(422, "invalid_request", `${q.error.issues[0].path.join(".")}: ${q.error.issues[0].message}`);
  const { lat, lon, days, place } = q.data;
  const base = env.WEATHER_BASE_URL ?? "https://api.open-meteo.com";
  const url = `${base}/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&daily=${DAILY}&timezone=auto&forecast_days=${days}`;
  const raw = await fetchJson(url, { errorCode: "weather_unavailable", errorMessage: "The weather service is not available right now" });
  let forecast;
  try { forecast = normalizeForecast(raw, new Date().toISOString(), place); } catch { throw new HttpError(502, "weather_unavailable", "The weather service sent data in an unexpected format."); }
  return json({ ok: true, forecast, summary: summarize(forecast), alerts: deriveAlerts(forecast), alertRules: ALERT_RULES, note: WEATHER_CODE_NOTE, alertNote: "Alerts are simple rules over the forecast. They are not official IMD warnings. Check IMD for official warnings." });
});
export const onRequest: PagesFunction<Env> = async () => methodNotAllowed("GET");
