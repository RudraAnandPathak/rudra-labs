/** Runtime health checks for live integrations. Each probe makes a real, small upstream request. */
import { fetchUpstream, type FetchLike } from "./http";
import { GEMINI_DEFAULT_MODEL } from "./gemini";

export interface StatusEnv { FIRMS_MAP_KEY?: string; GEMINI_API_KEY?: string; GEMINI_MODEL?: string; AI?: unknown; AI_MODEL?: string }

type Status = "operational" | "partially_operational" | "awaiting_credentials" | "unavailable";
interface Probe { id: string; run: (f?: FetchLike) => Promise<{ status: Status; detail: string }> }

const ok = (detail: string) => ({ status: "operational" as Status, detail });

export function probes(env: StatusEnv): Probe[] {
  return [
    { id: "live_co2_daily", run: async f => { const r = await fetchUpstream("https://gml.noaa.gov/webdata/ccgg/trends/co2/co2_daily_mlo.csv", { fetcher: f, name: "NOAA GML", timeoutMs: 10000, retries: 0 }); const t = await r.text(); return t.includes("#") ? ok("Daily file retrieved") : { status: "partially_operational", detail: "Unexpected file format" }; } },
    { id: "live_point_climate", run: async f => { const r = await fetchUpstream("https://power.larc.nasa.gov/api/temporal/monthly/point?parameters=T2M&community=AG&longitude=0&latitude=0&start=2020&end=2020&format=JSON", { fetcher: f, name: "NASA POWER", timeoutMs: 12000, retries: 0 }); const j = await r.json() as { properties?: unknown }; return j.properties ? ok("Point query answered") : { status: "partially_operational", detail: "No properties in response" }; } },
    { id: "live_air_quality", run: async f => { const r = await fetchUpstream("https://air-quality-api.open-meteo.com/v1/air-quality?latitude=0&longitude=0&current=pm2_5", { fetcher: f, name: "Open-Meteo", timeoutMs: 10000, retries: 0 }); const j = await r.json() as { current?: unknown }; return j.current ? ok("Current values returned") : { status: "partially_operational", detail: "No current block" }; } },
    { id: "live_firms", run: async f => {
      if (!env.FIRMS_MAP_KEY) return { status: "awaiting_credentials", detail: "FIRMS_MAP_KEY secret not configured" };
      const r = await fetchUpstream(`https://firms.modaps.eosdis.nasa.gov/api/area/csv/${encodeURIComponent(env.FIRMS_MAP_KEY)}/VIIRS_NOAA20_NRT/0,0,1,1/1`, { fetcher: f, name: "NASA FIRMS", timeoutMs: 15000, retries: 0 });
      const t = await r.text();
      return t.startsWith("latitude") || t.trim() === "" ? ok("Area query answered") : { status: "unavailable", detail: `FIRMS: ${t.slice(0, 80)}` };
    } },
    { id: "live_gibs", run: async f => { const r = await fetchUpstream("https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_ShadedRelief_Bathymetry/default/default/GoogleMapsCompatible_Level8/0/0/0.jpeg", { fetcher: f, name: "NASA GIBS", timeoutMs: 10000, retries: 0 }); return (r.headers.get("content-type") ?? "").startsWith("image/") ? ok("Tile served") : { status: "partially_operational", detail: "Non-image response" }; } },
    // Configuration check only: a real generation call here would spend the Gemini quota every time the status cache expires.
    { id: "live_ai", run: async () => aiStatus(env) },
  ];
}

/** Reports which AI providers are configured (never their values). */
export function aiStatus(env: StatusEnv): { status: Status; detail: string } {
  const gemini = Boolean(env.GEMINI_API_KEY?.trim());
  const workers = Boolean(env.AI);
  const model = env.GEMINI_MODEL?.trim() || GEMINI_DEFAULT_MODEL;
  if (gemini && workers) return { status: "operational", detail: `Gemini configured (${model}); Workers AI fallback available. Configuration check only – no generation request is made.` };
  if (gemini) return { status: "operational", detail: `Gemini configured (${model}); no Workers AI fallback. Configuration check only – no generation request is made.` };
  if (workers) return { status: "partially_operational", detail: "GEMINI_API_KEY secret not configured – only the Workers AI fallback is available" };
  return { status: "awaiting_credentials", detail: "No AI provider configured (GEMINI_API_KEY secret or Workers AI binding) – assistant uses retrieval-only answers" };
}

export async function runStatus(env: StatusEnv, fetcher?: FetchLike) {
  const results = await Promise.all(probes(env).map(async p => {
    const t0 = Date.now();
    try { const r = await p.run(fetcher); return { id: p.id, ...r, latency_ms: Date.now() - t0 }; }
    catch (e) { return { id: p.id, status: "unavailable" as Status, detail: (e as Error).message, latency_ms: Date.now() - t0 }; }
  }));
  return { checked_at: new Date().toISOString(), results };
}
