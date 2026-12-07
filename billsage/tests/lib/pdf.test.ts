import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { extractText, getDocumentProxy } from "unpdf";
import { complaintPdf, reportPdf } from "../../lib/report/pdf";
import { buildReport } from "../../lib/report/model";
import { buildComplaint } from "../../lib/complaint";
import { verifyBill } from "../../lib/verify";
import { consistentBill, tariffFixture } from "./helpers";
import { monthly } from "./series";

const hist = monthly("2024-10", [110, 120, 140, 180, 220, 200, 160, 130], { rate: 6 }).map(({ days, daily, key, ratePerUnit, ...p }) => p);

describe("PDF generation", () => {
  it("builds a multi-section report that opens and contains the figures", async () => {
    const bill = consistentBill({ statedTotalPayable: 800 });
    const bytes = await reportPdf(buildReport({ bill, history: hist, tariff: tariffFixture(), now: new Date("2026-12-01T00:00:00Z") }));
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBeGreaterThanOrEqual(2);
    const { text } = await extractText(await getDocumentProxy(new Uint8Array(bytes)), { mergePages: true });
    expect(text).toMatch(/BillSage bill analysis/);
    expect(text).toMatch(/Verified mathematical discrepancy/);
    expect(text).toMatch(/Rs 657\.20|657\.20/);
    expect(text).not.toMatch(/₹/);
    for (const t of ["Calculation verification", "Consumption analytics", "Forecast", "Tariff comparison", "Savings opportunities", "Assumptions and limitations"]) expect(text).toContain(t);
  });
  it("handles a bill with nothing but a total, without crashing or inventing content", async () => {
    const bill = consistentBill({ charges: [], statedCurrentCharges: null, previousReading: null, currentReading: null, unitsConsumed: null, periodStart: null });
    const bytes = await reportPdf(buildReport({ bill }));
    const { text } = await extractText(await getDocumentProxy(new Uint8Array(bytes)), { mergePages: true });
    expect(text).toMatch(/Unavailable: no tariff/);
    expect(text).toMatch(/No consumption history/);
  });
  it("replaces characters the PDF font cannot draw", async () => {
    const bill = consistentBill({ provider: "Test ≥ Power → Company ☃" });
    const bytes = await reportPdf(buildReport({ bill }));
    expect((await PDFDocument.load(bytes)).getPageCount()).toBeGreaterThan(0);
  });
  it("builds the complaint PDF", async () => {
    const bill = consistentBill({ statedTotalPayable: 800 });
    const c = buildComplaint({ bill, verification: verifyBill(bill), complainant: { name: "A Consumer" } });
    const bytes = await complaintPdf(c.subject, c.body);
    const { text } = await extractText(await getDocumentProxy(new Uint8Array(bytes)), { mergePages: true });
    expect(text).toMatch(/Request to review bill/);
    expect(text).not.toMatch(/overcharg/i);
  });
});
