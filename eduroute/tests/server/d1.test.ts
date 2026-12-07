// @vitest-environment node
import { describe, expect, it, beforeAll } from "vitest";
import { migratedD1, loadStaticDataset } from "../helpers/d1";
import { loadDatasetFromD1 } from "../../functions/api/_lib/store";

describe("D1 schema, migrations and seed", () => {
  let db: D1Database;
  beforeAll(() => { db = migratedD1(); });

  it("applies migrations and seeds every table", async () => {
    for (const [t, min] of [["universities", 30], ["programs", 100], ["scholarships", 8], ["tuition_information", 10], ["admission_requirements", 10], ["application_deadlines", 10], ["sources", 40]] as const) {
      const r = await db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).first<{ n: number }>();
      expect(r!.n, t).toBeGreaterThanOrEqual(min);
    }
  });
  it("matches the static dataset the browser loads (parity)", async () => {
    const fromD1 = await loadDatasetFromD1(db); const staticData = loadStaticDataset();
    const strip = (rows: any[]) => rows.map((r) => ({ ...r })).sort((a, b) => a.id.localeCompare(b.id));
    for (const key of ["universities", "sources", "tuition", "deadlines", "requirements", "programs"] as const) expect(strip(fromD1[key] as any[]), key).toEqual(strip(staticData[key]));
    for (const key of ["featured", "facts", "programDetails", "campusPlaces", "rates"] as const) expect(JSON.parse(JSON.stringify(fromD1[key])), key).toEqual(JSON.parse(JSON.stringify(staticData[key] ?? [])));
    expect(strip(fromD1.scholarships as any[])).toEqual(strip(staticData.scholarships.map((s: any) => ({ ...s, documents: s.documents ?? null }))));
  });
  it("enforces foreign keys", () => {
    const raw = (db as any).raw;
    expect(() => raw.prepare("INSERT INTO programs (id,university_id,name,level,source_id) VALUES ('x','nope','n','masters','rhodes')").run()).toThrow();
  });
  it("enforces check constraints on enumerated values", () => {
    const raw = (db as any).raw;
    expect(() => raw.prepare("UPDATE universities SET type='charity' WHERE id='mit'").run()).toThrow();
  });
  it("is idempotent when the seed is re-applied", async () => {
    const raw = (db as any).raw; const { readFileSync } = await import("node:fs");
    const before = (raw.prepare("SELECT COUNT(*) n FROM universities").get() as any).n;
    raw.exec(readFileSync("db/seed.sql", "utf8"));
    expect((raw.prepare("SELECT COUNT(*) n FROM universities").get() as any).n).toBe(before);
  });
});
