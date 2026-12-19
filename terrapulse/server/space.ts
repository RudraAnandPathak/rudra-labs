/** Space data handlers: NASA APOD, NASA NeoWs asteroid close approaches, NOAA SWPC space weather and
 *  CelesTrak orbital elements for the ISS and Earth-observing satellites. Pure functions with an injectable fetcher. */
import { fetchUpstream, UpstreamError, type FetchLike } from "./http";
import { ValidationError } from "../src/lib/shared/validation";
import { SNAPSHOT, SNAPSHOT_SAVED } from "./satellitesSnapshot";

// ------------------------------------------------------------------ helpers
const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", ndash: "–", mdash: "—", hellip: "…", deg: "°" };
/** Strip HTML to plain text. Used only on text that is then shown as text (never inserted as HTML). */
export function htmlToText(html: unknown): string {
  return String(html ?? "")
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m)
    .replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
}
export function httpsUrl(u: unknown): string | null {
  try { const url = new URL(String(u)); if (url.protocol === "http:") url.protocol = "https:"; return url.protocol === "https:" ? url.href : null; } catch { return null; }
}
const isoDay = (d: Date) => d.toISOString().slice(0, 10);

// ------------------------------------------------------------------ APOD
export const APOD_BASE = "https://science.nasa.gov/wp-json/wp/v2/apod-basic";

export interface Apod { date: string; title: string; explanation: string; credit: string; media_type: string; image: string | null; page: string; alt: string }

export function parseApod(item: Record<string, unknown> | undefined): Apod {
  if (!item || typeof item !== "object") throw new ValidationError("NASA returned no picture for this date.");
  const rawTitle = (item.title as { rendered?: string } | string | undefined);
  const title = htmlToText(typeof rawTitle === "object" && rawTitle ? rawTitle.rendered : rawTitle) || "Untitled";
  let explanation = htmlToText(item.explanation).replace(/^Explanation:\s*/i, "");
  explanation = explanation.split(/\n?Tomorrow'?s picture:/i)[0].replace(/\s+/g, " ").trim();
  const media = String(item.media_type ?? "image").toLowerCase();
  const hd = httpsUrl(item.hdurl);
  return {
    date: String(item.date ?? "").slice(0, 10), title, explanation,
    credit: htmlToText(item.credit) || htmlToText(item.copyright) || "NASA",
    media_type: media, image: media === "image" ? hd : null,
    page: httpsUrl(item.permalink) ?? httpsUrl(item.url) ?? "https://science.nasa.gov/apod/", alt: htmlToText(item.alt) || title,
  };
}

export async function apodToday(fetcher?: FetchLike): Promise<Apod & { source: string; source_url: string }> {
  const r = await fetchUpstream(`${APOD_BASE}?per_page=1`, { fetcher, name: "NASA APOD" });
  const body = await r.json() as unknown;
  const item = Array.isArray(body) ? body[0] : undefined;
  return { ...parseApod(item as Record<string, unknown>), source: "NASA Astronomy Picture of the Day", source_url: "https://science.nasa.gov/apod/" };
}

// ------------------------------------------------------------------ NeoWs asteroids
export const LUNAR_DISTANCE_KM = 384400;
export interface Asteroid {
  id: string; name: string; when: string; epoch: number; miss_km: number; miss_ld: number; speed_kms: number;
  size_min_m: number; size_max_m: number; hazardous: boolean; url: string | null;
}

interface NeoRaw {
  id?: string; name?: string; is_potentially_hazardous_asteroid?: boolean; nasa_jpl_url?: string;
  estimated_diameter?: { meters?: { estimated_diameter_min?: number; estimated_diameter_max?: number } };
  close_approach_data?: { close_approach_date_full?: string; close_approach_date?: string; epoch_date_close_approach?: number; orbiting_body?: string;
    miss_distance?: { kilometers?: string; lunar?: string }; relative_velocity?: { kilometers_per_second?: string } }[];
}

export function parseNeoFeed(body: { near_earth_objects?: Record<string, NeoRaw[]> }): Asteroid[] {
  const out: Asteroid[] = [];
  for (const list of Object.values(body.near_earth_objects ?? {})) {
    for (const o of list ?? []) {
      const ca = (o.close_approach_data ?? []).find(c => (c.orbiting_body ?? "Earth") === "Earth");
      const km = Number(ca?.miss_distance?.kilometers), ld = Number(ca?.miss_distance?.lunar), v = Number(ca?.relative_velocity?.kilometers_per_second);
      const d = o.estimated_diameter?.meters;
      if (!ca || !Number.isFinite(km) || !Number.isFinite(v) || !d) continue;
      out.push({
        id: String(o.id ?? ""), name: String(o.name ?? "").replace(/^\((.*)\)$/, "$1"), when: String(ca.close_approach_date_full ?? ca.close_approach_date ?? ""),
        epoch: Number(ca.epoch_date_close_approach ?? 0), miss_km: km, miss_ld: Number.isFinite(ld) ? ld : km / LUNAR_DISTANCE_KM, speed_kms: v,
        size_min_m: Number(d.estimated_diameter_min ?? 0), size_max_m: Number(d.estimated_diameter_max ?? 0),
        hazardous: !!o.is_potentially_hazardous_asteroid, url: httpsUrl(o.nasa_jpl_url),
      });
    }
  }
  return out.sort((a, b) => a.epoch - b.epoch);
}

export async function asteroidWeek(apiKey: string | undefined, fetcher?: FetchLike, now = new Date()) {
  const start = isoDay(now);
  const endD = new Date(now); endD.setUTCDate(endD.getUTCDate() + 6);
  const end = isoDay(endD);
  const key = (apiKey ?? "").trim() || "DEMO_KEY";
  const url = `https://api.nasa.gov/neo/rest/v1/feed?start_date=${start}&end_date=${end}&api_key=${encodeURIComponent(key)}`;
  let r: Response;
  try { r = await fetchUpstream(url, { fetcher, name: "NASA NeoWs", timeoutMs: 20000 }); }
  catch (e) { throw e instanceof UpstreamError ? new UpstreamError(e.message.replace(key, "***"), e.upstream) : e; }
  const list = parseNeoFeed(await r.json() as { near_earth_objects?: Record<string, NeoRaw[]> });
  if (!list.length) throw new ValidationError("NASA listed no asteroid close approaches for this week.");
  const closest = list.reduce((a, b) => (b.miss_km < a.miss_km ? b : a));
  const biggest = list.reduce((a, b) => (b.size_max_m > a.size_max_m ? b : a));
  return {
    period: { start, end }, count: list.length, hazardous: list.filter(a => a.hazardous).length, closest: closest.id, biggest: biggest.id, asteroids: list,
    lunar_distance_km: LUNAR_DISTANCE_KM, kind: "observed",
    source: "NASA Near Earth Object Web Service (NeoWs), data from the JPL Center for Near-Earth Object Studies", source_url: "https://api.nasa.gov/",
    note: "Sizes are estimated from brightness, so each asteroid has a size range. 'Potentially hazardous' is a watch-list label based on size and orbit; it does not mean an impact is expected.",
  };
}

// ------------------------------------------------------------------ NOAA SWPC space weather
export function kpToG(kp: number): number { return kp >= 9 ? 5 : kp >= 8 ? 4 : kp >= 7 ? 3 : kp >= 6 ? 2 : kp >= 5 ? 1 : 0; }

/** SWPC serves the planetary K index either as objects or, in older files, as rows with a header row. */
export function parseKp(body: unknown): { time: string; kp: number }[] {
  if (!Array.isArray(body)) return [];
  const out: { time: string; kp: number }[] = [];
  for (const row of body) {
    if (Array.isArray(row)) {
      const kp = Number(row[1]);
      if (row[0] === "time_tag" || !Number.isFinite(kp)) continue;
      out.push({ time: String(row[0]).replace(" ", "T").slice(0, 16), kp });
    } else if (row && typeof row === "object") {
      const o = row as { time_tag?: string; Kp?: number | string; kp_index?: number | string };
      const kp = Number(o.Kp ?? o.kp_index);
      if (!o.time_tag || !Number.isFinite(kp)) continue;
      out.push({ time: String(o.time_tag).replace(" ", "T").slice(0, 16), kp });
    }
  }
  return out.filter(p => p.kp >= 0 && p.kp <= 9);
}

export function parseScales(body: unknown): { date: string; g: number; s: number | null; r: number | null }[] {
  if (!body || typeof body !== "object") return [];
  const rows = Object.entries(body as Record<string, { DateStamp?: string; G?: { Scale?: string | null }; S?: { Scale?: string | null }; R?: { Scale?: string | null } }>)
    .filter(([k]) => /^-?\d+$/.test(k)).sort((a, b) => Number(a[0]) - Number(b[0]));
  const num = (v: string | null | undefined) => (v === null || v === undefined || v === "" ? null : Number(v));
  return rows.map(([, v]) => ({ date: String(v.DateStamp ?? ""), g: num(v.G?.Scale) ?? 0, s: num(v.S?.Scale), r: num(v.R?.Scale) }));
}

export async function spaceWeather(fetcher?: FetchLike) {
  const [kpR, scR] = await Promise.all([
    fetchUpstream("https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json", { fetcher, name: "NOAA SWPC" }),
    fetchUpstream("https://services.swpc.noaa.gov/products/noaa-scales.json", { fetcher, name: "NOAA SWPC" }).catch(() => null),
  ]);
  const kp = parseKp(await kpR.json()).slice(-56);
  if (!kp.length) throw new ValidationError("NOAA returned no Kp values.");
  const scales = scR ? parseScales(await scR.json().catch(() => null)) : [];
  const latest = kp[kp.length - 1];
  const max24 = Math.max(...kp.slice(-8).map(p => p.kp));
  const forecast = scales.filter(s => s.date > latest.time.slice(0, 10)).map(s => ({ date: s.date, g: s.g }));
  return {
    kp, latest, latest_g: kpToG(latest.kp), max24, max24_g: kpToG(max24), forecast, kind: "observed",
    source: "NOAA Space Weather Prediction Center – planetary K index and NOAA space weather scales", source_url: "https://www.swpc.noaa.gov/",
    note: "Kp is estimated every 3 hours from magnetometers around the world. Recent values are preliminary.",
  };
}

// ------------------------------------------------------------------ CelesTrak satellites
export interface SatInfo { catnr: number; name: string; role: string; link: string | null; group: "station" | "earth" }
export const SATELLITES: SatInfo[] = [
  { catnr: 25544, name: "ISS", role: "Space station. Astronauts live here and photograph Earth.", link: null, group: "station" },
  { catnr: 43013, name: "NOAA-20", role: "VIIRS camera: spots fires. TerraPulse's wildfire map uses its detections.", link: "/wildfires", group: "earth" },
  { catnr: 37849, name: "Suomi NPP", role: "VIIRS camera: fires, night lights and clouds.", link: "/wildfires", group: "earth" },
  { catnr: 25994, name: "Terra", role: "MODIS camera: fires, plants, smoke and dust.", link: "/explorer", group: "earth" },
  { catnr: 27424, name: "Aqua", role: "MODIS camera: sea temperature, water vapour and fires.", link: "/oceans", group: "earth" },
  { catnr: 42969, name: "Sentinel-5P", role: "Measures air pollution gases such as nitrogen dioxide.", link: "/atmosphere", group: "earth" },
  { catnr: 39084, name: "Landsat 8", role: "Detailed land images. Forest-loss maps are built from Landsat.", link: "/forests", group: "earth" },
  { catnr: 49260, name: "Landsat 9", role: "Detailed land images, working as a pair with Landsat 8.", link: "/forests", group: "earth" },
  { catnr: 40697, name: "Sentinel-2A", role: "Sharp colour images of land, crops and forests.", link: "/explorer", group: "earth" },
  { catnr: 42063, name: "Sentinel-2B", role: "Sharp colour images of land, crops and forests.", link: "/explorer", group: "earth" },
];

const OMM_KEYS = ["OBJECT_NAME", "OBJECT_ID", "EPOCH", "MEAN_MOTION", "ECCENTRICITY", "INCLINATION", "RA_OF_ASC_NODE", "ARG_OF_PERICENTER", "MEAN_ANOMALY", "NORAD_CAT_ID", "BSTAR", "MEAN_MOTION_DOT", "MEAN_MOTION_DDOT", "EPHEMERIS_TYPE", "CLASSIFICATION_TYPE", "ELEMENT_SET_NO", "REV_AT_EPOCH"] as const;
export function pickOmm(o: Record<string, unknown>): Record<string, unknown> | null {
  if (!o || typeof o.MEAN_MOTION !== "number" || typeof o.EPOCH !== "string") return null;
  const out: Record<string, unknown> = {};
  for (const k of OMM_KEYS) if (k in o) out[k] = o[k];
  return out;
}

const CELESTRAK_GROUPS = ["stations", "resource", "weather"] as const;

async function celestrakJson(url: string, fetcher?: FetchLike, timeoutMs = 6000): Promise<Record<string, unknown>[]> {
  const r = await fetchUpstream(url, { fetcher, name: "CelesTrak", retries: 0, timeoutMs,
    init: { headers: { accept: "application/json", "user-agent": "TerraPulse/1.3 (Rudra Labs; Cloudflare Pages)" } } });
  const text = await r.text();
  if (!text.trim().startsWith("[")) throw new UpstreamError("CelesTrak has no data for this request.", "CelesTrak");
  return JSON.parse(text) as Record<string, unknown>[];
}

const SOURCE = "CelesTrak general perturbations (GP) orbital elements, from US Space Force tracking data";
const NOTE = "Positions are calculated in your browser with the SGP4 model from the orbital elements; they are accurate to a few kilometres, enough for a world map.";

/** Three CelesTrak group requests at once, each with a short time limit, so the page never waits long.
 *  If CelesTrak is slow or blocks the request, saved real elements are used instead and the page says so. */
export async function satellites(fetcher?: FetchLike, timeoutMs = 6000) {
  const wanted = new Set(SATELLITES.map(s => s.catnr));
  const found = new Map<number, Record<string, unknown>>();
  const results = await Promise.allSettled(CELESTRAK_GROUPS.map(g =>
    celestrakJson(`https://celestrak.org/NORAD/elements/gp.php?GROUP=${g}&FORMAT=JSON`, fetcher, timeoutMs)));
  const errors: string[] = [];
  results.forEach((r, i) => {
    if (r.status === "rejected") { errors.push(`${CELESTRAK_GROUPS[i]}: ${(r.reason as Error).message}`); return; }
    for (const o of r.value) {
      const id = Number(o.NORAD_CAT_ID);
      if (wanted.has(id) && !found.has(id)) { const omm = pickOmm(o); if (omm) found.set(id, omm); }
    }
  });
  const live = found.size > 0;
  if (errors.length) console.warn("celestrak", errors.join(" | "));
  // Fill gaps (or everything, if CelesTrak failed) from the saved snapshot.
  let fromSnapshot = 0;
  for (const o of SNAPSHOT) {
    const id = Number(o.NORAD_CAT_ID);
    if (wanted.has(id) && !found.has(id)) { const omm = pickOmm(o); if (omm) { found.set(id, omm); fromSnapshot++; } }
  }
  const sats = SATELLITES.filter(s => found.has(s.catnr)).map(s => ({ ...s, omm: found.get(s.catnr)! }));
  if (!sats.length) throw new UpstreamError(`CelesTrak could not be reached (${errors[0] ?? "no data"}).`, "CelesTrak");
  return {
    satellites: sats, missing: SATELLITES.filter(s => !found.has(s.catnr)).map(s => s.name),
    kind: live ? "observed" : "snapshot", live, from_snapshot: fromSnapshot,
    source: live ? SOURCE : `${SOURCE} – saved copy from ${SNAPSHOT_SAVED}`, source_url: "https://celestrak.org/",
    note: live ? NOTE : `CelesTrak did not answer in time, so the map uses orbital elements saved on ${SNAPSHOT_SAVED}. ${NOTE}`,
  };
}
