import { describe, expect, it } from "vitest";
import { evaluateEligibility, eligibilityCounts } from "../../lib/core/eligibility";
import { assessBid } from "../../lib/core/bid";
import { generateChecklist, mergeChecklist, progress, newCustomItem } from "../../lib/core/checklist";
import { compareTenders } from "../../lib/core/compare";
import { collectDeadlines, monthGrid } from "../../lib/core/deadlines";
import { EMPTY_PROFILE, type CompanyProfile } from "../../lib/core/types";
import { analyseFixture, NOW, RFP, SUPPLY, WORKS } from "./helpers";

const strong: CompanyProfile = { ...EMPTY_PROFILE, companyName: "Acme Roads Pvt Ltd", businessType: "Private Limited Company", yearsInBusiness: 9, turnoverAvg: 20_000_000, turnoverLatest: 25_000_000, netWorth: 8_000_000, certifications: ["ISO 9001:2015"], registrations: ["GST", "PAN", "Class A contractor (PWD)"], notBlacklisted: true,
  projects: [{ id: "p1", title: "Ring road", client: "X", value: 42_000_000, year: 2025, similar: true }, { id: "p2", title: "Bypass", client: "Y", value: 40_000_000, year: 2024, similar: true }] };

describe("eligibility", () => {
  it("says 'needs verification' for everything when nothing was entered", async () => {
    const { a } = await analyseFixture(WORKS);
    const r = evaluateEligibility(a.requirements, null, 48_500_000);
    expect(r.every((x) => x.status === "verify")).toBe(true);
  });
  it("compares a strong profile and never claims official eligibility", async () => {
    const { a } = await analyseFixture(WORKS);
    const res = evaluateEligibility(a.requirements, strong, 48_500_000, NOW);
    const by = (kind: string, label?: string) => res.find((x) => { const q = a.requirements.find((r) => r.id === x.requirementId)!; return q.kind === kind && (!label || q.label.startsWith(label)); })!;
    expect(by("turnover").status).toBe("satisfied");
    expect(by("net_worth").status).toBe("satisfied");
    expect(by("experience_years").status).toBe("satisfied");
    expect(by("certification", "ISO 9001").status).toBe("satisfied");
    expect(by("registration", "GST").status).toBe("satisfied");
    expect(by("declaration").status).toBe("potentially");
    expect(by("other").status).toBe("verify");
    // Two projects of ₹4.2 Cr and ₹4.0 Cr meet the "two works at 60% (₹2.91 Cr)" option.
    expect(by("similar_work").status).toBe("satisfied");
    expect(res.every((x) => !/\beligible\b/i.test(x.reason) || /not|official/i.test(x.reason))).toBe(true);
  });
  it("applies the three-project option correctly when a third project is added", async () => {
    const { a } = await analyseFixture(WORKS);
    const pick = (projects: CompanyProfile["projects"]) => evaluateEligibility(a.requirements, { ...strong, projects }, 48_500_000, NOW).find((x) => a.requirements.find((q) => q.id === x.requirementId)!.kind === "similar_work")!;
    const mk = (id: string, value: number) => ({ id, title: id, client: "c", value, year: 2024, similar: true });
    expect(pick([mk("a", 25_000_000), mk("b", 22_000_000)]).status).toBe("not_satisfied"); // 2 works but below 60% (₹2.91 Cr), and 3 are needed at 40%
    expect(pick([mk("a", 25_000_000), mk("b", 22_000_000), mk("c", 21_000_000)]).status).toBe("satisfied"); // three works at ≥ 40% (₹1.94 Cr)
    expect(pick([mk("a", 40_000_000)]).status).toBe("satisfied"); // one work at ≥ 80% (₹3.88 Cr)
    expect(pick([mk("a", 38_000_000)]).status).toBe("not_satisfied"); // ₹3.8 Cr is just under 80%
  });
  it("handles the look-back window and missing years", async () => {
    const { a } = await analyseFixture(WORKS);
    const old = { ...strong, projects: [{ id: "a", title: "Old", client: "c", value: 45_000_000, year: 2010, similar: true }, { id: "b", title: "Old2", client: "c", value: 45_000_000, year: 2011, similar: true }, { id: "c", title: "Old3", client: "c", value: 45_000_000, year: 2012, similar: true }] };
    const pick = (p: CompanyProfile) => evaluateEligibility(a.requirements, p, 48_500_000, NOW).find((x) => a.requirements.find((q) => q.id === x.requirementId)!.kind === "similar_work")!;
    expect(pick(old).status).toBe("not_satisfied");
    expect(pick({ ...old, projects: old.projects.map((x) => ({ ...x, year: undefined })) }).status).toBe("potentially");
  });
  it("flags shortfalls and gives 'potentially' when only the latest year is known", async () => {
    const { a } = await analyseFixture(WORKS);
    const weak = { ...strong, turnoverAvg: 5_000_000, netWorth: -1, certifications: ["ISO 14001"], registrations: ["PAN"] };
    const s = (p: CompanyProfile) => Object.fromEntries(evaluateEligibility(a.requirements, p, 48_500_000, NOW).map((r) => [a.requirements.find((q) => q.id === r.requirementId)!.label, r.status]));
    expect(s(weak)).toMatchObject({ "Annual turnover": "not_satisfied", "Net worth": "not_satisfied", "ISO 9001:2015": "not_satisfied", "GST registration": "not_satisfied", PAN: "satisfied" });
    expect(s({ ...strong, turnoverAvg: undefined, turnoverLatest: 20_000_000 })["Annual turnover"]).toBe("potentially");
    expect(s({ ...strong, turnoverAvg: undefined, turnoverLatest: 1_000_000 })["Annual turnover"]).toBe("verify");
  });
  it("mentions MSME and startup exemptions only as 'check the conditions'", async () => {
    const { a } = await analyseFixture(SUPPLY);
    const p = { ...strong, isMsme: true, turnoverAvg: 1_000_000 };
    const t = evaluateEligibility(a.requirements, p, 31_500_000, NOW).find((x) => a.requirements.find((q) => q.id === x.requirementId)!.kind === "turnover")!;
    expect(t.status).toBe("potentially"); expect(t.reason).toMatch(/Check the conditions/);
  });
  it("counts by status", async () => {
    const { a } = await analyseFixture(WORKS);
    const c = eligibilityCounts(evaluateEligibility(a.requirements, strong, 48_500_000, NOW));
    expect(c.satisfied + c.potentially + c.not_satisfied + c.verify).toBe(a.requirements.length);
  });
});

describe("bid / no-bid", () => {
  it("says 'insufficient information' when nothing was entered and never gives a win probability", async () => {
    const { a } = await analyseFixture(WORKS);
    const b = assessBid({ analysis: a, eligibility: null, checklist: null, now: NOW.getTime() });
    expect(b.recommendation).toBe("insufficient_info");
    expect(JSON.stringify(b)).not.toMatch(/probabilit|chance of winning|% (?:chance|likely)/i);
    expect(b.basis).toMatch(/does not predict/);
  });
  it("indicates no-bid after the deadline", async () => {
    const { a } = await analyseFixture(SUPPLY);
    const b = assessBid({ analysis: a, eligibility: null, checklist: null, now: NOW.getTime() });
    expect(b.recommendation).toBe("no_bid_indicated");
    expect(b.nextSteps[0]).toMatch(/corrigendum or extended deadline/);
  });
  it("indicates no-bid when a stated condition is not met, and caution when items are pending", async () => {
    const { a } = await analyseFixture(WORKS);
    const weak = evaluateEligibility(a.requirements, { ...strong, turnoverAvg: 1_000_000 }, 48_500_000, NOW);
    expect(assessBid({ analysis: a, eligibility: weak, checklist: { done: 0, total: 10 }, now: NOW.getTime() }).recommendation).toBe("no_bid_indicated");
    const full = { ...strong, projects: [...strong.projects, { id: "p3", title: "L", client: "z", value: 21_000_000, year: 2023, similar: true }] };
    const ok = assessBid({ analysis: a, eligibility: evaluateEligibility(a.requirements, full, 48_500_000, NOW), checklist: { done: 3, total: 12 }, now: NOW.getTime() });
    expect(ok.recommendation).toBe("bid_with_caution");
    expect(ok.factors.map((f) => f.key)).toEqual(["eligibility", "financial", "experience", "docs", "deadline", "technical", "risks"]);
    expect(ok.risks.length).toBeGreaterThan(3);
    expect(ok.nextSteps.join(" ")).toMatch(/pre-bid meeting/);
  });
});

describe("checklist", () => {
  it("builds the checklist only from what the tender states, in the seven categories", async () => {
    const { a } = await analyseFixture(WORKS);
    const items = generateChecklist(a);
    const cats = new Set(items.map((i) => i.category));
    expect([...cats]).toEqual(expect.arrayContaining(["Company documents", "Financial documents", "Experience certificates", "Certifications", "EMD and security", "Submission requirements"]));
    expect(items.find((i) => /Power of attorney/i.test(i.text))?.category).toBe("Company documents");
    expect(items.find((i) => /Audited balance sheets/i.test(i.text))?.category).toBe("Financial documents");
    expect(items.find((i) => /Completion certificates/i.test(i.text))?.category).toBe("Experience certificates");
    expect(items.find((i) => /Arrange the EMD: ₹ 9.7 Lakh/.test(i.text))).toBeTruthy();
    expect(items.find((i) => /Submit the bid before 28 Jun 2027/.test(i.text))?.sourceRef).toBe("Page 1, KEY DATES");
    expect(new Set(items.map((i) => i.id)).size).toBe(items.length);
    expect(items.every((i) => !i.done && !i.custom)).toBe(true);
  });
  it("keeps the user's work when the tender is analysed again", async () => {
    const { a } = await analyseFixture(WORKS);
    const first = generateChecklist(a).map((i, k) => (k < 3 ? { ...i, done: true } : i));
    const custom = newCustomItem("Company documents", "Get CA signature", first.length);
    const merged = mergeChecklist([...first, custom], generateChecklist(a));
    expect(merged.length).toBe(first.length + 1);
    expect(progress(merged)).toMatchObject({ done: 3, total: first.length + 1 });
    expect(merged.find((i) => i.id === custom.id)?.custom).toBe(true);
  });
});

describe("comparison and deadlines", () => {
  it("compares tenders side by side and summarises real differences", async () => {
    const [w, s, r] = await Promise.all([WORKS, SUPPLY, RFP].map((n) => analyseFixture(n)));
    const c = compareTenders([{ id: "1", title: "Road resurfacing", analysis: w.a }, { id: "2", title: "Laptop supply", analysis: s.a }, { id: "3", title: "Data platform RFP", analysis: r.a }], NOW.getTime());
    expect(c.rows.map((x) => x.key)).toEqual(["value", "emd", "ps", "turnover", "exp", "certs", "deadline", "duration", "payment", "risks", "conds"]);
    expect(c.rows[0].cells.map((x) => x.num)).toEqual([48_500_000, 31_500_000, undefined]);
    expect(c.rows[0].cells[2].text).toMatch(/Not disclosed/);
    expect(c.differences.join(" ")).toMatch(/Road resurfacing has the highest estimated value/);
    expect(c.differences.join(" ")).toMatch(/ISO 27001 is required only by Data platform RFP/);
    expect(c.differences.join(" ")).toMatch(/earliest submission deadline: .*Laptop supply|Laptop supply has the earliest/);
  });
  it("lists only dates the tenders state, in order, and builds a calendar grid", async () => {
    const [w, s] = await Promise.all([WORKS, SUPPLY].map((n) => analyseFixture(n)));
    const items = collectDeadlines([{ id: "1", title: "Road", analysis: w.a }, { id: "2", title: "Laptops", analysis: s.a }, { id: "3", title: "Pending", analysis: null }], NOW.getTime());
    expect(items.length).toBe(w.a.fields.importantDates.entries.filter((e) => e.dateKind !== "published").length + s.a.fields.importantDates.entries.filter((e) => e.dateKind !== "published").length);
    expect(items[0].iso < items[items.length - 1].iso).toBe(true);
    expect(items.find((i) => i.iso === "2026-09-05T15:00")?.state).toBe("passed");
    const grid = monthGrid(2027, 5, items);
    expect(grid.length % 7).toBe(0);
    expect(grid.find((c) => c.date === "2027-06-28")?.items[0].docId).toBe("1");
    expect(grid[0].date <= "2027-06-01").toBe(true);
  });
});
