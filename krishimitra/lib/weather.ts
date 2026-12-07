import { z } from "zod";
import type { Bi } from "./i18n";
import { b } from "./i18n";
import { round } from "./units";

/** Open-Meteo forecast response (daily block only), validated before use. */
export const OpenMeteoDaily = z.object({
  time: z.array(z.string()),
  temperature_2m_max: z.array(z.number().nullable()),
  temperature_2m_min: z.array(z.number().nullable()),
  precipitation_sum: z.array(z.number().nullable()),
  precipitation_probability_max: z.array(z.number().nullable()).optional(),
  et0_fao_evapotranspiration: z.array(z.number().nullable()),
  wind_speed_10m_max: z.array(z.number().nullable()),
});
export const OpenMeteoResponse = z.object({ latitude: z.number(), longitude: z.number(), timezone: z.string().optional(), daily: OpenMeteoDaily });

export interface DayForecast { date: string; tMax: number | null; tMin: number | null; rainMm: number | null; rainProb: number | null; et0: number | null; windKmh: number | null }
export interface Forecast {
  latitude: number; longitude: number; days: DayForecast[];
  source: string; sourceUrl: string; fetchedAt: string; place?: string;
}
export const OPEN_METEO_URL = "https://open-meteo.com";

export function normalizeForecast(raw: unknown, fetchedAt: string, place?: string): Forecast {
  const r = OpenMeteoResponse.parse(raw);
  const d = r.daily;
  const n = d.time.length;
  for (const k of ["temperature_2m_max", "temperature_2m_min", "precipitation_sum", "et0_fao_evapotranspiration", "wind_speed_10m_max"] as const) if (d[k].length !== n) throw new Error(`Weather data is inconsistent (${k}).`);
  const days: DayForecast[] = d.time.map((date, i) => ({ date, tMax: d.temperature_2m_max[i], tMin: d.temperature_2m_min[i], rainMm: d.precipitation_sum[i], rainProb: d.precipitation_probability_max?.[i] ?? null, et0: d.et0_fao_evapotranspiration[i], windKmh: d.wind_speed_10m_max[i] }));
  return { latitude: r.latitude, longitude: r.longitude, days, source: "Open-Meteo (open-meteo.com)", sourceUrl: OPEN_METEO_URL, fetchedAt, place };
}

export type AlertKind = "heat" | "cold" | "heavy_rain" | "dry_spell" | "wind";
export interface WeatherAlert { kind: AlertKind; severity: "watch" | "warning"; dates: string[]; title: Bi; detail: Bi }
/** Thresholds are simple, documented rules over the forecast. They are not IMD warnings. */
export const ALERT_RULES = { heatC: 40, coldC: 4, heavyRainMm: 64.5, windKmh: 40, dryDays: 7 } as const;

export function deriveAlerts(f: Forecast): WeatherAlert[] {
  const out: WeatherAlert[] = [];
  const pick = (pred: (d: DayForecast) => boolean) => f.days.filter(pred).map((d) => d.date);
  const heat = pick((d) => d.tMax !== null && d.tMax >= ALERT_RULES.heatC);
  if (heat.length) out.push({ kind: "heat", severity: "warning", dates: heat, title: b("High temperature forecast", "ऊँचे तापमान का पूर्वानुमान"), detail: b(`Maximum temperature of ${ALERT_RULES.heatC}°C or more is forecast. Heat can stress crops and workers; irrigate in the cool hours.`, `अधिकतम तापमान ${ALERT_RULES.heatC}°C या अधिक रहने का पूर्वानुमान है। गर्मी फसल और मज़दूरों पर दबाव डालती है; सिंचाई ठंडे समय में करें।`) });
  const cold = pick((d) => d.tMin !== null && d.tMin <= ALERT_RULES.coldC);
  if (cold.length) out.push({ kind: "cold", severity: "warning", dates: cold, title: b("Low temperature forecast", "कम तापमान का पूर्वानुमान"), detail: b(`Minimum temperature of ${ALERT_RULES.coldC}°C or less is forecast. Frost-sensitive crops such as potato, tomato and mustard flowers may be at risk.`, `न्यूनतम तापमान ${ALERT_RULES.coldC}°C या कम रहने का पूर्वानुमान है। आलू, टमाटर और सरसों के फूल जैसी पाले से संवेदनशील फसलें जोखिम में हो सकती हैं।`) });
  const rain = pick((d) => d.rainMm !== null && d.rainMm >= ALERT_RULES.heavyRainMm);
  if (rain.length) out.push({ kind: "heavy_rain", severity: "warning", dates: rain, title: b("Heavy rain forecast", "भारी बारिश का पूर्वानुमान"), detail: b(`${ALERT_RULES.heavyRainMm} mm or more in a day is forecast. Check drainage, and avoid spraying and fertiliser application around these days.`, `एक दिन में ${ALERT_RULES.heavyRainMm} मिमी या अधिक का पूर्वानुमान है। जल निकास जाँचें और इन दिनों के आसपास छिड़काव व खाद डालने से बचें।`) });
  const wind = pick((d) => d.windKmh !== null && d.windKmh >= ALERT_RULES.windKmh);
  if (wind.length) out.push({ kind: "wind", severity: "watch", dates: wind, title: b("Strong wind forecast", "तेज़ हवा का पूर्वानुमान"), detail: b(`Wind of ${ALERT_RULES.windKmh} km/h or more is forecast. Tall crops such as maize and sugarcane can lodge. Do not spray in strong wind.`, `${ALERT_RULES.windKmh} किमी/घंटा या अधिक हवा का पूर्वानुमान है। मक्का और गन्ने जैसी ऊँची फसलें गिर सकती हैं। तेज़ हवा में छिड़काव न करें।`) });
  let run: string[] = [];
  let best: string[] = [];
  for (const d of f.days) { if (d.rainMm !== null && d.rainMm < 1) { run.push(d.date); if (run.length > best.length) best = [...run]; } else run = []; }
  if (best.length >= ALERT_RULES.dryDays) out.push({ kind: "dry_spell", severity: "watch", dates: best, title: b("Dry spell forecast", "सूखे दौर का पूर्वानुमान"), detail: b(`${best.length} days in a row with almost no rain are forecast. Plan irrigation if the crop is in a water-sensitive stage.`, `लगातार ${best.length} दिन लगभग बिना बारिश के रहने का पूर्वानुमान है। फसल पानी-संवेदनशील अवस्था में हो तो सिंचाई की योजना बनाएँ।`) });
  return out;
}
export function summarize(f: Forecast, days = f.days.length) {
  const d = f.days.slice(0, days);
  const sum = (xs: (number | null)[]) => xs.reduce<number>((a, x) => a + (x ?? 0), 0);
  const known = (xs: (number | null)[]) => xs.filter((x): x is number => x !== null);
  const et0s = known(d.map((x) => x.et0));
  return { days: d.length, rainMm: round(sum(d.map((x) => x.rainMm)), 1), meanEt0: et0s.length ? round(et0s.reduce((a, x) => a + x, 0) / et0s.length, 2) : null, et0Days: et0s.length };
}
export const WEATHER_CODE_NOTE = b("Weather forecasts are model outputs and can be wrong, especially for rain amounts at a specific field. Use them as a guide and check local advisories.", "मौसम पूर्वानुमान मॉडल के नतीजे हैं और गलत हो सकते हैं, खासकर किसी खास खेत की बारिश के लिए। इन्हें मार्गदर्शन मानें और स्थानीय सलाह भी देखें।");
