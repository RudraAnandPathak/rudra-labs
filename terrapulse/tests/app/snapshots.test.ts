import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { makeStops } from "../../src/lib/colors";
import type { Catalog, CountryInfo, Indicator, MapLayer } from "../../src/lib/shared/types";

const load = <T>(p: string): T => JSON.parse(readFileSync(`public/data/${p}`, "utf8"));

describe("data snapshots consumed by the UI", () => {
  const catalog = load<Catalog>("catalog.json");
  const countries = load<CountryInfo[]>("geo/countries-index.json");

  it("every snapshot source is operational and validated", () => {
    for (const s of catalog.sources) {
      expect(s.status, s.id).toBe("operational");
      expect(["passed", "warnings"], s.id).toContain(s.validation.status);
      expect(s.collected_at, s.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it("indicator files are well-formed and joinable to the map", () => {
    const iso = new Set(countries.map(c => c.iso3));
    for (const f of readdirSync("public/data/indicators")) {
      const d = load<Indicator>(`indicators/${f}`);
      expect(d.source, f).toBeTruthy();
      expect(catalog.sources.some(s => s.id === d.source), f).toBe(true);
      const joinable = Object.keys(d.data).filter(k => iso.has(k)).length;
      expect(joinable, f).toBeGreaterThan(100);
      for (const s of Object.values(d.data)) for (let i = 1; i < s.length; i++) expect(s[i][0]).toBeGreaterThan(s[i - 1][0]);
    }
  });

  it("map layers have tile templates with the placeholders MapLibre needs", () => {
    const layers = load<{ layers: MapLayer[] }>("layers.json").layers;
    for (const l of layers.filter(x => x.status === "operational")) {
      if (l.protocol === "wms") expect(l.tiles).toContain("{bbox-epsg-3857}");
      else expect(l.tiles).toMatch(/\{z\}.*\{[xy]\}.*\{[xy]\}/);
      if (l.time?.start) expect(l.tiles).toContain("{time}");
    }
  });

  it("colour stops are strictly increasing, and diverging stops are symmetric", () => {
    const vals = Array.from({ length: 200 }, (_, i) => (i % 7 === 0 ? 5 : i));
    const s = makeStops(vals, ["a", "b", "c", "d"]);
    for (let i = 1; i < s.length; i++) expect(s[i][0]).toBeGreaterThan(s[i - 1][0]);
    const d = makeStops([-3, -1, 0, 2, 4], ["a", "b", "c"], true);
    expect(d[0][0]).toBeCloseTo(-d[2][0]);
    expect(makeStops([], ["a", "b"])).toHaveLength(2);
    expect(makeStops([7, 7, 7], ["a", "b", "c"]).map(x => x[0])).toEqual([...makeStops([7, 7, 7], ["a", "b", "c"]).map(x => x[0])].sort((a, b) => a - b));
  });
});
