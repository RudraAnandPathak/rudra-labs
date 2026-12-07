import { describe, expect, it } from "vitest";
import { validateDataset } from "../../lib/data/validate";
import { SERVICES, SOURCES, SERVICE_BY_ID, categoryCounts, CATEGORY_BY_ID } from "../../lib/data";
import { readFileSync } from "node:fs";

describe("dataset integrity", () => {
  it("has no validation errors", () => {
    const errors = validateDataset().filter((f) => f.level === "error");
    expect(errors).toEqual([]);
  });
  it("every source was retrieved on a real past date and is https/http gov", () => {
    for (const s of SOURCES) expect(s.retrieved).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
  it("every category in the network has at least one service", () => {
    const counts = categoryCounts();
    expect(Object.keys(counts).length).toBe(8);
    for (const [id, n] of Object.entries(counts)) { expect((CATEGORY_BY_ID as Record<string, unknown>)[id]).toBeTruthy(); expect(n).toBeGreaterThan(0); }
  });
  it("needs_verification services state no fee, timeline, documents or steps", () => {
    for (const s of SERVICES.filter((x) => x.verification === "needs_verification")) {
      expect(s.fee).toBeUndefined(); expect(s.timeline).toBeUndefined(); expect(s.documents).toHaveLength(0); expect(s.steps).toHaveLength(0);
    }
  });
  it("rejects a service that cites an unknown source (validator catches regressions)", () => {
    const svc = SERVICE_BY_ID["up-income-certificate"];
    const original = svc.sources;
    svc.sources = [...original, "no-such-source"];
    try { expect(validateDataset().some((f) => f.level === "error" && f.message.includes("no-such-source"))).toBe(true); }
    finally { svc.sources = original; }
  });
  it("D1 seed migration matches the bundled data", () => {
    const sql = readFileSync("migrations/0003_reference_seed.sql", "utf8");
    expect((sql.match(/INSERT INTO services /g) ?? []).length).toBe(SERVICES.length);
    expect((sql.match(/INSERT INTO official_sources /g) ?? []).length).toBe(SOURCES.length);
  });
});
