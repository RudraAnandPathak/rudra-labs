import type { Feature, FeatureCollection, LineString, Point } from "geojson";
import { getJson } from "./data";
import type { CablesFile, Country } from "./shared/types";

export interface PowerPlants { format: "columnar"; columns: string[]; fuels: string[]; rows: (string | number | null)[][] }
export interface Plant { lon: number; lat: number; mw: number; fuel: string; year: number | null; name: string; iso3: string; id: string; owner: string | null; gen_gwh: number | null }

export async function loadPlants(): Promise<{ plants: Plant[]; fuels: string[] }> {
  const raw = await getJson<PowerPlants>("/data/geo/power_plants.json");
  const ix = Object.fromEntries(raw.columns.map((c, i) => [c, i]));
  const plants = raw.rows.map(r => ({
    lon: r[ix.lon] as number, lat: r[ix.lat] as number, mw: r[ix.mw] as number, fuel: raw.fuels[r[ix.fuel] as number] ?? "Other",
    year: r[ix.year] as number | null, name: String(r[ix.name] ?? ""), iso3: String(r[ix.iso3] ?? ""), id: String(r[ix.id] ?? ""),
    owner: (r[ix.owner] as string | null) ?? null, gen_gwh: (r[ix.gen_gwh] as number | null) ?? null,
  }));
  return { plants, fuels: raw.fuels };
}

export function plantsGeo(plants: Plant[]): FeatureCollection<Point> {
  return { type: "FeatureCollection", features: plants.map(p => ({ type: "Feature", geometry: { type: "Point", coordinates: [p.lon, p.lat] },
    properties: { name: p.name, mw: p.mw, fuel: p.fuel, year: p.year, iso3: p.iso3, id: p.id, owner: p.owner, gen_gwh: p.gen_gwh } })) };
}

/** Great-circle interpolation between two lon/lat points with longitudes unwrapped so lines don't jump across the map. */
export function greatCircle(a: [number, number], b: [number, number], n = 48): [number, number][] {
  const toR = Math.PI / 180, toD = 180 / Math.PI;
  const [l1, p1] = [a[0] * toR, a[1] * toR], [l2, p2] = [b[0] * toR, b[1] * toR];
  const d = 2 * Math.asin(Math.sqrt(Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin((l2 - l1) / 2) ** 2));
  if (d < 1e-6) return [a, b];
  const out: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n, A = Math.sin((1 - f) * d) / Math.sin(d), B = Math.sin(f * d) / Math.sin(d);
    const x = A * Math.cos(p1) * Math.cos(l1) + B * Math.cos(p2) * Math.cos(l2);
    const y = A * Math.cos(p1) * Math.sin(l1) + B * Math.cos(p2) * Math.sin(l2);
    const z = A * Math.sin(p1) + B * Math.sin(p2);
    out.push([Math.atan2(y, x) * toD, Math.atan2(z, Math.sqrt(x * x + y * y)) * toD]);
  }
  for (let i = 1; i < out.length; i++) {
    while (out[i][0] - out[i - 1][0] > 180) out[i][0] -= 360;
    while (out[i][0] - out[i - 1][0] < -180) out[i][0] += 360;
  }
  return out;
}

/** Point used to anchor a country in schematic link diagrams: its capital where known, else the polygon centroid. */
export function anchor(c: Country | undefined): [number, number] | null {
  if (!c) return null;
  if (c.lon !== null && c.lat !== null) return [c.lon, c.lat];
  return c.centroid ?? null;
}

/** Schematic links between countries that share at least one submarine cable (NOT cable routes). */
export function cableLinks(cables: CablesFile, countries: Map<string, Country>, minN = 1): FeatureCollection<LineString> {
  const features: Feature<LineString>[] = [];
  for (const l of cables.links) {
    if (l.n < minN) continue;
    const a = anchor(countries.get(l.a)), b = anchor(countries.get(l.b));
    if (!a || !b) continue;
    features.push({ type: "Feature", geometry: { type: "LineString", coordinates: greatCircle(a, b) },
      properties: { a: l.a, b: l.b, n: l.n, an: countries.get(l.a)?.name, bn: countries.get(l.b)?.name } });
  }
  return { type: "FeatureCollection", features };
}
