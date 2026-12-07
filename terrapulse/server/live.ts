/** Live data handlers. Pure functions taking an injectable fetcher so they can be unit-tested. */
import { fetchUpstream, type FetchLike } from "./http";
import { parseDays, parseLatLon, ValidationError } from "../src/lib/shared/validation";

// ------------------------------------------------------------------ NOAA daily CO2
export function parseNoaaDaily(csv: string) {
  const rows: { date: string; value: number }[] = [];
  for (const line of csv.split(/\r?\n/)) {
    if (!line || line.startsWith("#")) continue;
    const p = line.split(",").map(s => s.trim());
    if (p.length < 5 || !/^\d{4}$/.test(p[0])) continue;
    const v = Number(p[4]);
    if (!Number.isFinite(v) || v < 300 || v > 600) continue;
    rows.push({ date: `${p[0]}-${p[1].padStart(2, "0")}-${p[2].padStart(2, "0")}`, value: v });
  }
  return rows;
}

export async function co2Daily(fetcher?: FetchLike) {
  const url = "https://gml.noaa.gov/webdata/ccgg/trends/co2/co2_daily_mlo.csv";
  const r = await fetchUpstream(url, { fetcher, name: "NOAA GML" });
  const rows = parseNoaaDaily(await r.text());
  if (!rows.length) throw new ValidationError("NOAA daily CO₂ file contained no valid rows.");
  const recent = rows.slice(-60);
  return {
    source: "NOAA Global Monitoring Laboratory – Mauna Loa daily mean CO₂", source_url: "https://gml.noaa.gov/ccgg/trends/", kind: "observed",
    unit: "ppm", latest: recent[recent.length - 1], recent, note: "Daily means are preliminary and subject to quality control; days without valid background measurements are omitted.",
  };
}

// ------------------------------------------------------------------ NASA POWER point climate
export async function pointClimate(params: URLSearchParams, fetcher?: FetchLike, now = new Date()) {
  const { lat, lon } = parseLatLon(params.get("lat"), params.get("lon"));
  const end = now.getUTCFullYear() - 1, start = end - 2;
  const url = `https://power.larc.nasa.gov/api/temporal/monthly/point?parameters=T2M,PRECTOTCORR&community=AG&longitude=${lon}&latitude=${lat}&start=${start}&end=${end}&format=JSON`;
  const r = await fetchUpstream(url, { fetcher, name: "NASA POWER", timeoutMs: 20000 });
  const body = await r.json() as { geometry?: { coordinates?: number[] }; properties?: { parameter?: Record<string, Record<string, number>> }; parameters?: Record<string, { units: string; longname: string }>; header?: { fill_value?: number } };
  const par = body.properties?.parameter;
  if (!par?.T2M) throw new ValidationError("NASA POWER returned no data for this location.");
  const fill = body.header?.fill_value ?? -999;
  const out: Record<string, { label: string; unit: string; monthly: [string, number][]; annual: [number, number][] }> = {};
  for (const [k, series] of Object.entries(par)) {
    const monthly: [string, number][] = [], annual: [number, number][] = [];
    for (const [key, v] of Object.entries(series)) {
      if (v === fill || !Number.isFinite(v)) continue;
      const y = Number(key.slice(0, 4)), m = Number(key.slice(4));
      if (m === 13) annual.push([y, v]); else monthly.push([`${y}-${String(m).padStart(2, "0")}`, v]);
    }
    monthly.sort((a, b) => a[0].localeCompare(b[0]));
    out[k] = { label: body.parameters?.[k]?.longname ?? k, unit: body.parameters?.[k]?.units ?? "", monthly, annual };
  }
  return {
    location: { lat, lon, elevation_m: body.geometry?.coordinates?.[2] ?? null }, period: `${start}–${end}`, kind: "reanalysis",
    source: "NASA POWER (MERRA-2 / GEOS based)", source_url: "https://power.larc.nasa.gov/", parameters: out,
  };
}

// ------------------------------------------------------------------ CAMS air quality (via Open-Meteo)
const AQ_VARS: Record<string, string> = { pm2_5: "PM2.5", pm10: "PM10", nitrogen_dioxide: "NO₂", ozone: "O₃", carbon_monoxide: "CO", sulphur_dioxide: "SO₂" };

export async function airQuality(params: URLSearchParams, fetcher?: FetchLike) {
  const { lat, lon } = parseLatLon(params.get("lat"), params.get("lon"));
  const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=${Object.keys(AQ_VARS).join(",")}&domains=cams_global`;
  const r = await fetchUpstream(url, { fetcher, name: "Open-Meteo / CAMS" });
  const body = await r.json() as { current?: Record<string, number | string | null>; current_units?: Record<string, string> };
  if (!body.current) throw new ValidationError("No air-quality data for this location.");
  const values: Record<string, { value: number | null; unit: string; label: string }> = {};
  for (const [k, label] of Object.entries(AQ_VARS)) {
    const v = body.current[k];
    values[k] = { value: typeof v === "number" && Number.isFinite(v) ? v : null, unit: body.current_units?.[k] ?? "µg/m³", label };
  }
  return {
    location: { lat, lon }, time: String(body.current.time ?? ""), kind: "modelled", values,
    source: "Copernicus Atmosphere Monitoring Service global forecast (served by Open-Meteo)", source_url: "https://atmosphere.copernicus.eu/",
  };
}

// ------------------------------------------------------------------ NASA FIRMS area query
export function parseBbox(s: string | null): [number, number, number, number] {
  if (!s) throw new ValidationError("A bounding box (west,south,east,north) is required.");
  const p = s.split(",").map(Number);
  if (p.length !== 4 || p.some(v => !Number.isFinite(v))) throw new ValidationError("Bounding box must be four numbers: west,south,east,north.");
  const [w, so, e, n] = p;
  if (w < -180 || e > 180 || so < -90 || n > 90) throw new ValidationError("Bounding box is outside valid coordinates.");
  if (w >= e || so >= n) throw new ValidationError("Bounding box must have west < east and south < north.");
  if ((e - w) * (n - so) > 5000) throw new ValidationError("Area too large; choose a single country or a smaller region.");
  return [w, so, e, n];
}

export function parseFirmsCsv(csv: string, limit = 5000) {
  const lines = csv.trim().split(/\r?\n/);
  if (!lines.length || !lines[0].includes("latitude")) {
    if (/invalid|error/i.test(csv)) throw new ValidationError(`FIRMS rejected the request: ${csv.slice(0, 160)}`);
    return { count: 0, truncated: false, detections: [], by_day: {}, by_confidence: {} };
  }
  const head = lines[0].split(",");
  const ix = (n: string) => head.indexOf(n);
  const det = [], by_day: Record<string, number> = {}, by_conf: Record<string, number> = {};
  for (const line of lines.slice(1)) {
    const c = line.split(",");
    const lat = Number(c[ix("latitude")]), lon = Number(c[ix("longitude")]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) continue;
    const d = c[ix("acq_date")], conf = { l: "low", n: "nominal", h: "high" }[c[ix("confidence")]] ?? c[ix("confidence")];
    by_day[d] = (by_day[d] ?? 0) + 1;
    by_conf[conf] = (by_conf[conf] ?? 0) + 1;
    if (det.length < limit) det.push({ lat, lon, acq_date: d, acq_time: c[ix("acq_time")], confidence: conf, frp: Number(c[ix("frp")]) || null, daynight: c[ix("daynight")] });
  }
  const count = Object.values(by_day).reduce((a, b) => a + b, 0);
  return { count, truncated: count > det.length, detections: det, by_day: Object.fromEntries(Object.entries(by_day).sort()), by_confidence: by_conf };
}

export async function fires(params: URLSearchParams, key: string | undefined, fetcher?: FetchLike) {
  const bbox = parseBbox(params.get("bbox"));
  const days = parseDays(params.get("days"), 5);
  const sensor = "VIIRS_NOAA20_NRT";
  if (!key) {
    return { status: "awaiting_credentials", source: "NASA FIRMS", sensor, days, bbox, count: 0, truncated: false, by_day: {}, by_confidence: {}, detections: [],
      message: "Point-level FIRMS queries need a free NASA FIRMS MAP_KEY stored as the Cloudflare secret FIRMS_MAP_KEY. It has not been configured for this deployment." };
  }
  const url = `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${encodeURIComponent(key)}/${sensor}/${bbox.join(",")}/${days}`;
  const r = await fetchUpstream(url, { fetcher, name: "NASA FIRMS", timeoutMs: 25000 });
  return { status: "operational", source: "NASA FIRMS", sensor, days, bbox, ...parseFirmsCsv(await r.text()) };
}
