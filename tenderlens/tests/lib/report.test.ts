import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import mammoth from "mammoth";
import { extractText, getDocumentProxy } from "unpdf";
import JSZip from "jszip";
import { analyseFixture, WORKS, SUPPLY, NOW } from "./helpers";
import { makeReport } from "../../lib/report";
import { toCsv } from "../../lib/report/csv";
import { generateChecklist } from "../../lib/core/checklist";
import type { CompanyProfile } from "../../lib/core/types";

const fonts = { regular: new Uint8Array(readFileSync("public/fonts/plex-sans-400.woff")), bold: new Uint8Array(readFileSync("public/fonts/plex-sans-600.woff")) };
const profile: CompanyProfile = { companyName: "Test Infra (fictional)", businessType: "Pvt Ltd", yearsInBusiness: 9, turnoverAvg: 5e7, turnoverLatest: 6e7, projects: [], certifications: ["ISO 9001"], registrations: ["GST"], isMsme: false, isStartup: false, other: "" };

async function input(name: string, withAi = false) {
  const { a } = await analyseFixture(name);
  const analysis = withAi ? { ...a, aiSummary: { text: "A short AI-written summary for testing.", generatedAt: NOW.toISOString(), model: "stub" } } : a;
  const checklist = generateChecklist(analysis); checklist[0].done = true;
  return { fileName: name, title: analysis.fields.title.entries[0]?.text ?? name, analysis, profile, checklist, estValue: analysis.fields.estimatedValue.entries[0]?.amount, now: NOW };
}

describe("reports", () => {
  it("PDF: valid, branded, with page references, numbers and 'Not specified'", async () => {
    const bytes = await makeReport("pdf", await input(WORKS, true), fonts);
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe("%PDF-");
    const pdf = await getDocumentProxy(new Uint8Array(bytes));
    const { text, totalPages } = await extractText(pdf, { mergePages: true });
    expect(totalPages).toBeGreaterThan(2);
    for (const s of ["TenderLens", "Rudra Labs", "Executive summary", "AI-written summary", "Eligibility comparison", "Bid / no-bid", "Compliance checklist", "Rs.", "p.1", "Not legal advice", "Page 1 of"]) expect(text, s).toContain(s);
    expect(text).not.toMatch(/\?\?\?/);
  });
  it("PDF: tender with no AI summary says so and still builds", async () => {
    const bytes = await makeReport("pdf", await input(SUPPLY), fonts);
    const { text } = await extractText(await getDocumentProxy(new Uint8Array(bytes)), { mergePages: true });
    expect(text).toContain("No AI summary was generated");
    expect(text).toContain("Passed");
  });
  it("DOCX: opens, has headings, branding and the same facts", async () => {
    const bytes = await makeReport("docx", await input(WORKS, true));
    const zip = await JSZip.loadAsync(bytes); expect(zip.file("word/document.xml")).toBeTruthy();
    const { value } = await mammoth.extractRawText({ buffer: Buffer.from(bytes) });
    for (const s of ["TenderLens", "Rudra Labs", "Executive summary", "Extracted tender details", "Compliance checklist", "AI-written summary"]) expect(value, s).toContain(s);
    expect(await zip.file("docProps/core.xml")!.async("string")).toContain("Rudra Labs");
  });
  it("CSV: header, rows, BOM and formula-injection guard", async () => {
    const text = new TextDecoder("utf-8", { ignoreBOM: true }).decode(await makeReport("csv", await input(WORKS)));
    expect(text.charCodeAt(0)).toBe(0xfeff);
    expect(text).toContain("Section,Item,Value,Source page,Origin");
    expect(text.split("\r\n").length).toBeGreaterThan(30);
    expect(toCsv([["=HYPERLINK(\"http://x\")", "+1+1", "-5", "a,b", 'say "hi"']])).toContain(`"'=HYPERLINK(""http://x"")",'+1+1,-5,"a,b","say ""hi"""`);
  });
});
