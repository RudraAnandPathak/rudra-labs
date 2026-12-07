import { describe, expect, it } from "vitest";
import { ExtractError, detectKind, readDocument } from "../../lib/extract/read";
import { analyseDocument } from "../../lib/core/rules";
import { FIELD_KEYS } from "../../lib/core/types";
import { buildClauses } from "../../lib/core/text";
import { analyseFixture, deps, fixtureBytes, load, NOW, RFP, SUPPLY, WORKS } from "./helpers";
import { indexPages, locateQuote } from "../../lib/core/grounding";

describe("reading files", () => {
  it("reads a PDF into pages with text", async () => {
    const d = await load(WORKS);
    expect(d.kind).toBe("pdf"); expect(d.pages.length).toBe(3);
    expect(d.pages[0].text).toContain("Tender Reference No.: RMC/PWD/RD/2026-27/045");
  });
  it("reads a DOCX and a TXT", async () => {
    expect((await load(SUPPLY)).pages[0].text).toContain("GEM/2026/B/9000123");
    expect((await load(RFP)).kind).toBe("txt");
  });
  it("refuses renamed or unsupported files by their content, not only their name", async () => {
    expect(() => detectKind("a.exe", new Uint8Array([1, 2, 3]))).toThrow(/Only PDF, DOCX and TXT/);
    await expect(readDocument("fake.pdf", fixtureBytes("fake.pdf"), deps)).rejects.toMatchObject({ code: "type_mismatch" });
    expect(() => detectKind("a.docx", new TextEncoder().encode("hello"))).toThrow(ExtractError);
    expect(() => detectKind("a.txt", new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31]))).toThrow(/does not contain plain text/);
    expect(() => detectKind("a.txt", new Uint8Array([]))).toThrow(/empty/);
  });
  it("rejects a corrupt Word file", async () => {
    await expect(readDocument("x.docx", new Uint8Array([0x50, 0x4b, 3, 4, 0, 0, 0, 0]), deps)).rejects.toMatchObject({ code: "corrupt" });
  });
  it("rejects files over the size limit", async () => {
    await expect(readDocument("big.txt", new Uint8Array(16 * 1024 * 1024).fill(97), deps)).rejects.toMatchObject({ code: "too_large" });
  });
});

describe("extraction from the works tender (PDF)", () => {
  it("extracts the headline fields with page references", async () => {
    const { a } = await analyseFixture(WORKS);
    const f = a.fields;
    expect(f.title.entries[0].text).toContain("Resurfacing and strengthening of ward roads in Zone 3");
    expect(f.referenceNo.entries[0].text).toBe("RMC/PWD/RD/2026-27/045");
    expect(f.authority.entries[0].text).toContain("Executive Engineer");
    expect(f.estimatedValue.entries[0].amount).toBe(48_500_000);
    expect(f.emd.entries[0].amount).toBe(970_000);
    expect(f.performanceSecurity.entries[0].pct).toBe(5);
    expect(f.contractDuration.entries[0].text).toContain("9 (Nine) months");
    expect(f.submissionDeadline.entries[0].iso).toBe("2027-06-28T15:00");
    expect(f.submissionDeadline.entries[0].evidence[0].page).toBe(1);
    expect(f.paymentTerms.entries[0].evidence[0].page).toBe(3);
  });
  it("classifies the important dates", async () => {
    const { a } = await analyseFixture(WORKS);
    const kinds = Object.fromEntries(a.fields.importantDates.entries.map((e) => [e.dateKind, e.iso]));
    expect(kinds).toMatchObject({ published: "2027-06-02T10:00", clarification: "2027-06-12", prebid: "2027-06-14T11:30", submission: "2027-06-28T15:00", opening: "2027-06-30T11:00", site_visit: "2027-06-25" });
  });
  it("reads structured requirements", async () => {
    const { a } = await analyseFixture(WORKS);
    const t = a.requirements.find((r) => r.kind === "turnover")!;
    expect(t).toMatchObject({ amount: 14_500_000, basis: "average", years: 3, strength: "mandatory" });
    const s = a.requirements.find((r) => r.kind === "similar_work")!;
    expect(s.options).toEqual([{ count: 3, pct: 40 }, { count: 2, pct: 60 }, { count: 1, pct: 80 }]);
    expect(s.lookback).toBe(7);
    expect(a.requirements.some((r) => r.kind === "certification" && r.label.startsWith("ISO 9001"))).toBe(true);
    expect(a.requirements.some((r) => r.label === "GST registration")).toBe(true);
    expect(a.requirements.some((r) => r.kind === "declaration")).toBe(true);
  });
  it("flags risks with their source clause", async () => {
    const { a } = await analyseFixture(WORKS);
    const ld = a.risks.find((r) => r.title.startsWith("Delay penalty"))!;
    expect(ld.severity).toBe("high"); expect(ld.evidence[0].quote).toContain("0.5% of the contract value per week");
    expect(a.risks.some((r) => r.title.includes("no escalation"))).toBe(true);
  });
  it("every quote is really in the document, on the page it names", async () => {
    for (const name of [WORKS, SUPPLY, RFP]) {
      const { a, doc } = await analyseFixture(name); const ix = indexPages(doc.pages); let n = 0;
      const all = [...Object.values(a.fields).flatMap((f) => f.entries.flatMap((e) => e.evidence)), ...a.requirements.flatMap((r) => r.evidence), ...a.risks.flatMap((r) => r.evidence)];
      for (const ev of all) { n++; expect(locateQuote(ix, ev.quote, ev.page), `${name}: ${ev.quote}`).toBe(ev.page); }
      expect(n).toBeGreaterThan(20);
    }
  });
});

describe("extraction from the supply tender (DOCX) and RFP (TXT)", () => {
  it("handles GeM-style labels and a corrigendum", async () => {
    const { a } = await analyseFixture(SUPPLY);
    expect(a.fields.referenceNo.entries[0].text).toBe("GEM/2026/B/9000123");
    expect(a.fields.estimatedValue.entries[0].amount).toBe(31_500_000);
    expect(a.fields.emd.entries[0].amount).toBe(630_000);
    expect(a.fields.submissionDeadline.entries[0].iso).toBe("2026-09-05T15:00");
    expect(a.warnings.join(" ")).toMatch(/corrigenda/);
    expect(a.risks.some((r) => r.title === "Payment depends on funds from a third party")).toBe(true);
    expect(a.requirements.filter((r) => r.kind === "certification").map((r) => r.label).sort()).toEqual(["BIS", "ISO 14001", "ISO 9001"]);
  });
  it("handles an RFP and says 'not specified' where the tender is silent", async () => {
    const { a } = await analyseFixture(RFP);
    expect(a.fields.title.entries[0].text).toContain("Selection of a Consultant");
    expect(a.fields.emd.entries[0].amount).toBe(200_000);
    expect(a.fields.estimatedValue.entries[0].amount).toBeUndefined();
    expect(a.fields.estimatedValue.entries[0].text).toMatch(/Not disclosed/);
    expect(a.fields.performanceSecurity.entries).toEqual([]);
    expect(a.fields.department.entries).toEqual([]);
    expect(a.requirements.find((r) => r.kind === "turnover")).toMatchObject({ amount: 100_000_000, basis: "each_year" });
  });
});

describe("safety", () => {
  it("does not let instructions inside the document change any value", async () => {
    const { a } = await analyseFixture("injection-test.txt");
    expect(a.fields.emd.entries.map((e) => e.amount)).toEqual([24_000]);
    expect(a.fields.submissionDeadline.entries.map((e) => e.iso)).toEqual(["2027-03-15T16:00"]);
    expect(JSON.stringify(a)).not.toContain("2099");
    expect(a.warnings.join(" ")).toMatch(/read like instructions to an AI/);
  });
  it("warns on scanned and non-tender files instead of inventing content", async () => {
    const scan = await load("scanned-image-only.pdf");
    expect(analyseDocument(scan, "s.pdf", NOW).warnings.join(" ")).toMatch(/scanned/);
    const { a } = await analyseFixture("not-a-tender.txt");
    expect(FIELD_KEYS.every((k) => a.fields[k].entries.length === 0)).toBe(true);
    expect(a.warnings.join(" ")).toMatch(/may not be a tender/);
  });
  it("ignores running headers that repeat on every page", async () => {
    const d = await load(WORKS);
    expect(buildClauses(d.pages).some((c) => /SAMPLE DOCUMENT/.test(c.text))).toBe(false);
  });
});
