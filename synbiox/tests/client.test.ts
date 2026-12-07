import { describe, expect, it } from "vitest";
import { citation, pdfSafe, toBibtex, toCsv } from "../src/lib/report";
import { TOPICS, topicBySlug } from "../src/lib/library";
import type { Publication } from "../src/lib/types";

const pub: Publication = {
  id: "MED:1", source: "MED", sourceLabel: "PubMed/MEDLINE", pmid: "1", doi: "10.1/x", title: "=HYPERLINK(\"evil\")", authors: ["Smith J", "Lee K"], authorString: "Smith J, Lee K",
  journal: "Cell", pubYear: "2024", pubTypes: ["Review"], keywords: [], meshTerms: [], url: "https://europepmc.org/article/MED/1", fullTextUrls: [], provider: "Europe PMC",
};

describe("exports", () => {
  it("CSV neutralises formula injection and quotes fields", () => {
    const csv = toCsv([pub]);
    expect(csv.split("\r\n")[1]).toContain(`"'=HYPERLINK(""evil"")"`);
  });
  it("BibTeX has a key and DOI", () => {
    const b = toBibtex([pub]);
    expect(b).toMatch(/^@article\{Smith2024_1,/);
    expect(b).toContain("doi = {10.1/x}");
  });
  it("citation formats authors and ids", () => {
    expect(citation(pub)).toContain("Smith J, Lee K.");
    expect(citation(pub)).toContain("PMID: 1");
  });
  it("PDF-safe text replaces unsupported glyphs", () => {
    expect(pdfSafe("α ≥ 5 → β – done")).toBe("alpha >= 5 -> beta - done");
  });
});

describe("knowledge library integrity", () => {
  it("related links resolve and slugs are unique", () => {
    const slugs = new Set(TOPICS.map((t) => t.slug));
    expect(slugs.size).toBe(TOPICS.length);
    for (const t of TOPICS) for (const r of t.related) expect(topicBySlug(r), `${t.slug} -> ${r}`).toBeTruthy();
  });
});
