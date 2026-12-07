import { describe, expect, it } from "vitest";
import { buildChecklist, checklistText } from "../../lib/engine/checklist";
import { buildGuide } from "../../lib/engine/guide";
import { compareServices } from "../../lib/engine/compare";
import { checklistReport, guideReport, complaintReport, comparisonReport, reportToText } from "../../lib/engine/reportdoc";
import { classifyGrievance, generateComplaint } from "../../lib/engine/grievance";
import { SERVICE_BY_ID } from "../../lib/data";

const inc = SERVICE_BY_ID["up-income-certificate"];
const chr = SERVICE_BY_ID["up-character-certificate"];

describe("checklist", () => {
  it("lists only sourced documents and tracks what the person has", () => {
    const c = buildChecklist(inc);
    expect(c.verified).toBe(true);
    expect(c.required.length + c.conditional.length + c.optional.length).toBe(inc.documents.length);
    const first = c.required[0].id;
    const c2 = buildChecklist(inc, [first, "made-up-id"]);
    expect(c2.have).toEqual([first]);
    expect(c2.missing.length).toBe(c.required.length - 1);
    expect(c2.readyPercent).toBeGreaterThan(0);
  });
  it("unverified service returns no invented documents", () => {
    const c = buildChecklist(chr);
    expect(c.verified).toBe(false);
    expect(c.required).toHaveLength(0);
    expect(c.readyPercent).toBeNull();
    expect(c.notVerifiedNote?.en).toContain("do not guess");
  });
  it("text export is non-empty in both languages", () => {
    const c = buildChecklist(inc);
    expect(checklistText(inc, c, "en").length).toBeGreaterThan(20);
    expect(checklistText(inc, c, "hi")).toMatch(/[ऀ-ॿ]/);
  });
});

describe("guide", () => {
  it("never implies CivicResolve submits the application", () => {
    const g = buildGuide(inc);
    expect(g.notice.en.toLowerCase()).toContain("does not");
    expect(JSON.stringify(g).toLowerCase()).not.toMatch(/we (will )?submit/);
  });
  it("progress counts completed steps", () => {
    const g = buildGuide(inc);
    const first = g.steps[0].id;
    expect(buildGuide(inc, [first]).progress.done).toBe(1);
  });
  it("flags unverified services", () => { expect(buildGuide(chr).notVerified).toBe(true); });
});

describe("compare", () => {
  it("shows 'not stated' as null cells rather than inventing values", () => {
    const rows = compareServices([inc, chr]);
    expect(rows.length).toBeGreaterThan(0);
    const fee = rows.find((r) => r.key === "fee");
    if (fee) expect(fee.cells[1].text).toBeNull();
  });
});

describe("grievance", () => {
  it.each([
    ["my electricity meter is faulty and bill is too high", "electricity"],
    ["ration shop owner refuses to give wheat", "ration"],
    ["garbage not collected in my ward and drain is blocked", "municipal"],
    ["bijli nahi aa rahi 3 din se", "electricity"],
  ])("classifies %s", (text, id) => { expect(classifyGrievance(text).category.id).toBe(id); });
  it("unclassifiable text falls back to 'other' with low confidence", () => {
    const c = classifyGrievance("something vague happened");
    expect(c.category.id).toBe("other"); expect(c.confidence).toBe("low");
  });
  it("complaint uses only the user's facts and lists missing fields", () => {
    const c = generateComplaint({ categoryId: "electricity", lang: "en", description: "No supply since Monday in our lane." });
    expect(c.missing).toContain("name");
    expect(c.text).toContain("No supply since Monday in our lane.");
    expect(c.channels.length).toBeGreaterThan(0);
  });
  it("complete input leaves nothing missing and rejects a short description", () => {
    const c = generateComplaint({ categoryId: "electricity", lang: "hi", name: "A", address: "B", district: "C", accountOrRef: "1", dateOfIssue: "1 Dec", description: "बिजली नहीं आ रही है तीन दिन से", desiredResolution: "x" });
    expect(c.missing).toHaveLength(0);
    expect(() => generateComplaint({ categoryId: "nope", lang: "en", description: "long enough text here" })).toThrow();
  });
  it("report documents render to text with a disclaimer that nothing was submitted", () => {
    const c = generateComplaint({ categoryId: "electricity", lang: "en", description: "No supply since Monday." });
    const t = reportToText(complaintReport(c, "en", "2026-12-01"));
    expect(t.length).toBeGreaterThan(50);
    expect(reportToText(checklistReport(inc, [], "en", "2026-12-01"))).toContain(inc.name.en);
    expect(t.toLowerCase()).toMatch(/not (been )?(submitted|filed)|does not submit|did not submit/);
    expect(reportToText(guideReport(inc, [], "en", "2026-12-01")).length).toBeGreaterThan(50);
    expect(reportToText(comparisonReport([inc, chr], "en", "2026-12-01")).length).toBeGreaterThan(50);
  });
});

import { retrieve } from "../../lib/engine/retrieval";
describe("assistant retrieval follow-ups", () => {
  it("a short follow-up inherits the previous topic", () => {
    const r = retrieve("what documents?", ["how do I get an income certificate"]);
    expect(r.services.map((s) => s.id)).toContain("up-income-certificate");
  });
  it("a pronoun follow-up inherits the previous topic", () => {
    expect(retrieve("how much is the fee for it", ["income certificate"]).services.map((s) => s.id)).toContain("up-income-certificate");
  });
  it("an unrelated new question does not inherit the previous topic", () => {
    const r = retrieve("who will win the world cup", ["What documents do I need for an income certificate?"]);
    expect(r.empty).toBe(true);
    expect(r.services).toHaveLength(0);
  });
});
