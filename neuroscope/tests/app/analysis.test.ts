import { describe, expect, it } from "vitest";
import { analyzeAbstract, methodCategories, polarity, sampleSizes, structuredBlocks } from "../../src/lib/shared/analysis";

const ABS = "Background: Sleep loss is common. Methods: We enrolled 1,204 adults in a randomised controlled trial. Results: Treatment improved sleep quality significantly (p < 0.05). Conclusions: The effect may be modest; larger studies are needed. A limitation is the short follow-up.";

describe("analyzeAbstract", () => {
  const a = analyzeAbstract(ABS, { type: "article", source: "openalex" });
  it("quotes only sentences that exist verbatim in the abstract", () => {
    for (const s of a.sections) for (const e of s.extracts) expect(ABS.replace(/\s+/g, " ")).toContain(e.sentence.replace(/\s+/g, " "));
  });
  it("marks a section unavailable instead of guessing", () => {
    const b = analyzeAbstract("We describe a new pump design for laboratory use.");
    expect(b.sections.some(s => !s.available)).toBe(true);
    expect(b.sections.find(s => s.key === "dataset")!.available).toBe(false);
  });
  it("detects structured abstract headings", () => expect(structuredBlocks(ABS)?.length).toBeGreaterThanOrEqual(3));
  it("reads sample sizes and methods", () => {
    expect(sampleSizes(ABS).some(s => s.value === 1204)).toBe(true);
    expect(methodCategories(ABS).join(" ").toLowerCase()).toMatch(/trial|experiment|randomi/);
  });
});

describe("polarity", () => {
  it("separates positive from null wording and abstains otherwise", () => {
    expect(polarity("The treatment significantly improved outcomes.")).toBe("positive");
    expect(polarity("We found no significant difference between groups.")).toBe("null");
    expect(polarity("The pump is made of steel.")).toBeNull();
  });
});
