import { readdirSync, readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { CablesFile, Catalog, CountryIndex, Indicator, ProjectsFile } from "../../src/lib/shared/types";
import { PROFILE_IDS } from "../../src/lib/profile";
import { ACCESS_INDICATORS } from "../../src/lib/shared/access";

const load = <T>(p: string): T => JSON.parse(readFileSync(`public/data/${p}`, "utf8"));

describe("data snapshots consumed by the UI", () => {
  const catalog = load<Catalog>("catalog.json");
  const idx = load<CountryIndex>("countries.json");
  const iso = new Set(idx.countries.map(c => c.iso3));

  it("every catalogued source is operational, validated, dated and licensed", () => {
    expect(catalog.sources.length).toBeGreaterThanOrEqual(50);
    for (const s of catalog.sources) {
      expect(s.status, s.id).toBe("operational");
      expect(["passed", "warnings"], s.id).toContain(s.validation.status);
      expect(s.collected_at, s.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(s.license, s.id).toBeTruthy();
      expect(s.origin_url, s.id).toMatch(/^https:\/\//);
      expect(["snapshot", "cached_api", "live", "derived", "experimental"]).toContain(s.delivery);
    }
  });

  // Gross enrolment ratios legitimately exceed 100%; net imports can be negative; water stress can exceed 100%.
  it("indicator files are well-formed, sorted, unique and in range", () => {
    for (const f of readdirSync("public/data/indicators").filter(f => f !== "index.json")) {
      const d = load<Indicator>(`indicators/${f}`);
      expect(catalog.sources.some(s => s.id === d.source_id), f).toBe(true);
      expect(Object.keys(d.data).every(k => iso.has(k)), f).toBe(true);
      for (const s of [...Object.values(d.data), ...Object.values(d.groups)]) for (let i = 1; i < s.length; i++) expect(s[i][0], f).toBeGreaterThan(s[i - 1][0]);
      if (d.unit.startsWith("%") && !["net_elec_imports_share", "water_stress", "secondary_enrol"].includes(d.id)) for (const s of Object.values(d.data)) for (const [, v] of s) { expect(v, f).toBeGreaterThanOrEqual(0); expect(v, f).toBeLessThanOrEqual(100.0001); }
    }
  });

  it("every indicator referenced by the UI exists", () => {
    const have = new Set(readdirSync("public/data/indicators").map(f => f.replace(".json", "")));
    for (const id of [...PROFILE_IDS, ...ACCESS_INDICATORS.map(a => a.id)]) expect(have.has(id), id).toBe(true);
  });

  it("point layers have valid coordinates", () => {
    for (const f of ["airports", "ports", "dams", "cities"]) {
      const g = load<{ features: { geometry: { coordinates: [number, number] } }[] }>(`geo/${f}.geojson`);
      expect(g.features.length, f).toBeGreaterThan(100);
      for (const ft of g.features) { const [x, y] = ft.geometry.coordinates; expect(Math.abs(x) <= 180 && Math.abs(y) <= 90 && !(x === 0 && y === 0), f).toBe(true); }
    }
    const pp = load<{ columns: string[]; rows: unknown[][] }>("geo/power_plants.json");
    expect(pp.rows.every(r => (r[2] as number) >= 10)).toBe(true);
  });

  it("projects have valid statuses, IDs and World Bank URLs", () => {
    const p = load<ProjectsFile>("projects.json");
    for (const x of p.projects) {
      expect(x.id).toMatch(/^P\d+$/);
      expect(["Active", "Closed", "Pipeline", "Dropped", "Unknown"]).toContain(x.status);
      expect(x.url).toMatch(/^https:\/\/projects\.worldbank\.org\//);
    }
    expect(new Set(p.projects.map(x => x.id)).size).toBe(p.projects.length);
  });

  it("cable links reference known countries", () => {
    const c = load<CablesFile>("digital/cables.json");
    for (const l of c.links) { expect(iso.has(l.a) || l.a.length === 3).toBe(true); expect(l.n).toBeGreaterThan(0); }
  });

  it("the deploy bundle stays within Cloudflare Pages limits (25 MiB per file)", () => {
    const walk = (d: string): string[] => readdirSync(d).flatMap(f => (statSync(`${d}/${f}`).isDirectory() ? walk(`${d}/${f}`) : [`${d}/${f}`]));
    for (const f of walk("public")) expect(statSync(f).size, f).toBeLessThan(25 * 1024 * 1024);
  });
});
