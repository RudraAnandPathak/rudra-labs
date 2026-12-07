import { beforeEach, describe, expect, it } from "vitest";
import { ix } from "../helpers";
import { buildTimeline, generateChecklist, monthGrid, newApplication, nextSteps, pickDeadline, progress, STATUS_LABEL, STATUSES, applicationSchema } from "../../src/lib/planner";
import { annualAmounts, daysBetween, freshness, money, normalize, relativeDays, tuitionRange } from "../../src/lib/format";
import { readStore, writeStore } from "../../src/lib/storage";

const TODAY = "2026-11-30";
describe("planner", () => {
  it("offers exactly the nine requested statuses", () => {
    expect(STATUSES.map((s) => STATUS_LABEL[s])).toEqual(["Interested", "Researching", "Preparing", "Ready to apply", "Submitted", "Under review", "Accepted", "Rejected", "Waitlisted"]);
  });
  it("creates an application with a sourced deadline and checklist", () => {
    const a = newApplication(ix, "toronto", "bachelors", "2026-11-30T00:00:00Z");
    expect(a.status).toBe("interested"); expect(a.deadline).toMatch(/^\d{4}-\d{2}-\d{2}$/); expect(a.deadlineSourceId).toBe("uoft-deadlines");
    expect(a.checklist.some((c) => c.kind === "recorded" && /English test report/.test(c.label))).toBe(true); expect(a.checklist.some((c) => c.kind === "typical")).toBe(true);
    expect(applicationSchema.safeParse(a).success).toBe(true);
  });
  it("leaves the deadline empty when no dated record exists", () => { const a = newApplication(ix, "kaist"); expect(a.deadline).toBeNull(); expect(a.checklist.every((c) => c.kind !== "recorded")).toBe(true); });
  it("picks the earliest upcoming dated application deadline, ignoring past and recurring ones", () => {
    expect(pickDeadline(ix, "toronto", "bachelors", "2026-11-30")!.iso).toBe("2027-01-15");
    expect(pickDeadline(ix, "toronto", "bachelors", "2026-11-01")!.iso).toBe("2026-11-07");
    expect(pickDeadline(ix, "toronto", "bachelors", "2027-06-01")).toBeNull(); expect(pickDeadline(ix, "delft", "masters", TODAY)).toBeNull();
  });
  it("adds MIT's SAT/ACT item from the record", () => expect(generateChecklist(ix, "mit", "bachelors").some((c) => /SAT or ACT/.test(c.label) && c.sourceId === "mit-international")).toBe(true));
  it("tracks progress across checklist, tests, recommenders and fees", () => {
    const a = newApplication(ix, "tum", "masters"); a.checklist[0].done = true; a.tests.push({ id: "t", name: "IELTS", date: null, done: true }); a.recommenders.push({ id: "r", name: "Dr. A", status: "received" }, { id: "r2", name: "Dr. B", status: "asked" }); a.fees.push({ id: "f", label: "Fee", amount: 75, currency: "EUR", paid: false });
    expect(progress(a)).toEqual({ done: 3, total: a.checklist.length + 4 });
  });
  it("builds a sorted timeline and flags overdue items", () => {
    const a = newApplication(ix, "toronto", "bachelors"); a.deadline = "2026-11-01"; a.tests.push({ id: "t1", name: "IELTS", date: "2026-12-10", done: false }, { id: "t2", name: "SAT", date: "2026-12-12", done: true });
    const t = buildTimeline(ix, [a], TODAY); const dates = t.map((e) => e.date); expect(dates).toEqual([...dates].sort());
    expect(t.find((e) => e.id.endsWith("-dl"))).toMatchObject({ overdue: true }); expect(t.some((e) => e.title === "SAT")).toBe(false); expect(t.some((e) => e.kind === "record")).toBe(true);
  });
  it("drops the deadline from the timeline once submitted", () => { const a = newApplication(ix, "toronto", "bachelors"); a.status = "submitted"; expect(buildTimeline(ix, [a], TODAY).some((e) => e.kind === "deadline")).toBe(false); });
  it("renders a 6-week Monday-first month grid with events on the right day", () => {
    const a = newApplication(ix, "toronto", "bachelors"); a.deadline = "2027-01-15"; const cells = monthGrid(2027, 0, buildTimeline(ix, [a], TODAY), TODAY);
    expect(cells).toHaveLength(42); expect(cells[0].date).toBe("2026-12-28"); expect(cells.find((c) => c.date === "2027-01-15")!.events.length).toBeGreaterThan(0); expect(cells.find((c) => c.date === "2026-11-30")).toBeUndefined();
    expect(monthGrid(2026, 10, [], TODAY).find((c) => c.date === TODAY)!.today).toBe(true);
  });
  it("suggests next steps from real state", () => {
    expect(nextSteps(ix, [], TODAY)[0].text).toMatch(/Add a university/);
    const a = newApplication(ix, "toronto", "bachelors"); a.deadline = "2026-12-15"; expect(nextSteps(ix, [a], TODAY)[0].text).toMatch(/deadline in 15 days/);
    a.deadline = "2026-11-01"; expect(nextSteps(ix, [a], TODAY)[0].text).toMatch(/has passed/); a.status = "submitted"; expect(nextSteps(ix, [a], TODAY)).toEqual([]);
  });
  it("rejects a corrupt stored application", () => expect(applicationSchema.safeParse({ id: 1 }).success).toBe(false));
});
describe("format helpers", () => {
  it("formats money and tuition ranges", () => { expect(money(25633, "EUR")).toBe("€25,633"); expect(tuitionRange({ amountMin: 2000, amountMax: 3000, currency: "EUR", period: "semester" })).toBe("€2,000 – €3,000 per semester"); expect(tuitionRange({ amountMin: null, amountMax: null, currency: "EUR", period: "year" })).toBe("Information unavailable"); });
  it("annualises semesters but not per-programme fees", () => { const t = (period: any) => ({ amountMin: 100, amountMax: 200, period }) as any; expect(annualAmounts(t("semester"))).toEqual([200, 400]); expect(annualAmounts(t("programme"))).toBeNull(); });
  it("computes day differences and relative labels", () => { expect(daysBetween("2026-11-30", "2027-01-15")).toBe(46); expect(relativeDays(0)).toBe("today"); expect(relativeDays(-3)).toBe("3 days ago"); });
  it("grades freshness by age", () => { expect(freshness("2026-11-30", "2026-11-30").level).toBe("fresh"); expect(freshness("2026-07-30", "2026-11-30").level).toBe("aging"); expect(freshness("2026-01-01", "2026-11-30").level).toBe("stale"); });
  it("normalises accents and punctuation", () => expect(normalize("São Paulo — Université")).toBe("sao paulo universite"));
});
describe("local storage persistence", () => {
  beforeEach(() => localStorage.clear());
  it("round-trips values and falls back on corrupt data", () => { expect(writeStore("k", { a: 1 })).toBe(true); expect(readStore("k", null)).toEqual({ a: 1 }); localStorage.setItem("eduroute:v1:k", "{bad"); expect(readStore("k", "fallback")).toBe("fallback"); });
  it("falls back when stored data fails its schema", () => { localStorage.setItem("eduroute:v1:apps", JSON.stringify([{ nope: true }])); expect(readStore("apps", [], applicationSchema.array())).toEqual([]); });
  it("reports failure instead of throwing when storage is blocked", () => { const orig = Storage.prototype.setItem; Storage.prototype.setItem = () => { throw new Error("blocked"); }; try { expect(writeStore("x", 1)).toBe(false); } finally { Storage.prototype.setItem = orig; } });
});
