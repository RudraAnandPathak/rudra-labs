import { describe, expect, it } from "vitest";
import { buildShortlist, shortlistCsv } from "../../src/lib/shortlist";
import { ix } from "../helpers";

describe("shortlist", () => {
  const rows = buildShortlist(ix, ["ntu", "nus", "not-a-university"], []);
  it("skips unknown ids and carries NTU's India facts, dates and scholarships", () => {
    expect(rows.map((r) => r.id)).toEqual(["ntu", "nus"]);
    const ntu = rows[0]; expect(ntu.indiaFacts.length).toBeGreaterThan(0); expect(ntu.deadlines.length).toBeGreaterThan(0); expect(ntu.scholarships.length).toBeGreaterThan(0); expect(ntu.prep).toBeNull();
  });
  it("writes Information unavailable instead of blanks in the export", () => {
    const csv = shortlistCsv(buildShortlist(ix, ["minnesota"], []), "2026-11-30");
    expect(csv).toContain("Information unavailable"); expect(csv).toContain("Not started");
  });
});
