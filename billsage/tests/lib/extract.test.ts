import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { heuristicExtract } from "../../lib/extract/heuristic";
import { normalizeAiBill, missingFields } from "../../lib/extract/normalize";
import { numberGrounded, dateGrounded } from "../../lib/extract/ground";
import { BillSchema } from "../../lib/schema";
import { verifyBill } from "../../lib/verify";
import { parseJsonReply } from "../../lib/ai/gemini";

const text = readFileSync("tests/fixtures/electricity-consistent.txt", "utf8");

describe("heuristicExtract", () => {
  const { bill, found } = heuristicExtract(text);
  it("reads the labelled fields", () => {
    expect(bill.utility).toBe("electricity");
    expect(bill.periodStart).toBe("2025-03-01");
    expect(bill.periodEnd).toBe("2025-03-31");
    expect(bill.dueDate).toBe("2025-04-20");
    expect(bill.issueDate).toBe("2025-04-03");
    expect(bill.previousReading).toBe(1000);
    expect(bill.currentReading).toBe(1120);
    expect(bill.unitsConsumed).toBe(120);
    expect(bill.statedTotalPayable).toBe(707.2);
    expect(bill.statedCurrentCharges).toBe(657.2);
    expect(bill.sanctionedLoadKw).toBe(2);
    expect(found).toContain("charges");
  });
  it("reads and classifies the charge lines without turning totals into charges", () => {
    const by = (c: string) => bill.charges.filter((x) => x.category === c);
    expect(by("energy")).toHaveLength(2);
    expect(by("energy")[0]).toMatchObject({ amount: 400, quantity: 100, rate: 4 });
    expect(by("fixed")[0].amount).toBe(100);
    expect(by("duty")[0]).toMatchObject({ amount: 37.2, rate: 6, rateUnit: "%" });
    expect(by("previous_dues")[0].amount).toBe(50);
    expect(bill.charges.some((c) => /total/i.test(c.label))).toBe(false);
  });
  it("produces a bill that validates and verifies cleanly", () => {
    const full = BillSchema.parse({ ...bill, id: "x" });
    const r = verifyBill(full);
    expect(r.counts.verified_discrepancy).toBe(0);
    expect(r.counts.no_discrepancy).toBeGreaterThan(3);
  });
  it("returns blanks for a document with nothing recognisable", () => {
    const r = heuristicExtract("Hello world. This is a shopping list: eggs, milk.");
    expect(r.bill.charges).toHaveLength(0);
    expect(r.bill.statedTotalPayable).toBeNull();
    expect(missingFields(BillSchema.parse({ ...r.bill, id: "y" })).length).toBeGreaterThan(4);
  });
});

describe("grounding", () => {
  it("finds numbers with Indian and Western commas, and rejects partial matches", () => {
    expect(numberGrounded("Total 1,05,050.50", 105050.5)).toBe(true);
    expect(numberGrounded("Total 1,200", 1200)).toBe(true);
    expect(numberGrounded("Total 1200", 120)).toBe(false);
    expect(numberGrounded("Total 120.50", 120)).toBe(false);
  });
  it("finds dates written in several styles", () => {
    expect(dateGrounded("Due 20/04/2025", "2025-04-20")).toBe(true);
    expect(dateGrounded("Due 20-Apr-2025", "2025-04-20")).toBe(true);
    expect(dateGrounded("Due April 20, 2025", "2025-04-20")).toBe(true);
    expect(dateGrounded("Due 21/04/2025", "2025-04-20")).toBe(false);
  });
});

describe("normalizeAiBill", () => {
  const good = {
    utility: "electricity", periodStart: "2025-03-01", periodEnd: "2025-03-31", dueDate: "2025-04-20", unitsConsumed: 120, statedTotalPayable: 707.2,
    charges: [{ label: "Fixed Charges", category: "fixed", amount: 100, evidence: "Fixed Charges 100.00" }],
  };
  it("accepts values that appear in the document", () => {
    const r = normalizeAiBill(good, { sourceText: text });
    expect(r.bill.statedTotalPayable).toBe(707.2);
    expect(r.bill.charges).toHaveLength(1);
    expect(r.warnings).toEqual([]);
  });
  it("blanks a number the model invented and says so", () => {
    const r = normalizeAiBill({ ...good, statedTotalPayable: 999.99 }, { sourceText: text });
    expect(r.bill.statedTotalPayable).toBeNull();
    expect(r.ungrounded).toContain("statedTotalPayable");
  });
  it("drops an invented charge line", () => {
    const r = normalizeAiBill({ ...good, charges: [{ label: "Surprise fee", category: "other", amount: 88.88, evidence: "Surprise fee 88.88" }] }, { sourceText: text });
    expect(r.bill.charges).toHaveLength(0);
    expect(r.warnings.join(" ")).toMatch(/Surprise fee/);
  });
  it("tolerates sloppy model output (strings, bad categories, DD/MM/YYYY)", () => {
    const r = normalizeAiBill({ utility: "Electricity", periodEnd: "31/03/2025", unitsConsumed: "120", charges: [{ label: "x", category: "weird", amount: "₹1,00.00" }, "junk", null] }, { sourceText: null });
    expect(r.bill.periodEnd).toBe("2025-03-31");
    expect(r.bill.unitsConsumed).toBe(120);
  });
  it("rejects output that is not an object", () => {
    expect(() => normalizeAiBill("nope", { sourceText: null })).toThrow();
  });
  it("does not ground-check when there is no text (image input)", () => {
    const r = normalizeAiBill({ ...good, statedTotalPayable: 999.99 }, { sourceText: null });
    expect(r.bill.statedTotalPayable).toBe(999.99);
    expect(r.bill.provenance.statedTotalPayable.groundedInText).toBeNull();
  });
});

describe("parseJsonReply", () => {
  it("reads fenced and prose-wrapped JSON", () => {
    expect(parseJsonReply('```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(parseJsonReply('Here you go: {"a":1} hope that helps')).toEqual({ a: 1 });
  });
  it("throws on garbage", () => {
    expect(() => parseJsonReply("no json here")).toThrow();
  });
});
