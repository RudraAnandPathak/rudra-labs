import { describe, expect, it } from "vitest";
import { ix } from "../helpers";
import { buildIcs } from "../../src/lib/ics";
import { csvCell } from "../../src/lib/csv";
import { applicationsCsv, checklistCsv } from "../../src/lib/planExport";
import { buildReminders, buildTimeline, newApplication, summarize, type Application } from "../../src/lib/planner";

const app = (o: Partial<Application> = {}): Application => ({ ...newApplication(ix, "toronto", "masters", "2026-11-01T00:00:00Z"), deadline: null, deadlineSourceId: null, ...o });
const sch = ix.scholarshipById.get("pearson-toronto")!;
describe("reminders and summary", () => {
  it("flags overdue, this-week and soon deadlines in order", () => {
    const r = buildReminders(ix, [app({ id: "a", deadline: "2026-11-25" }), app({ id: "b", deadline: "2026-12-03" }), app({ id: "c", deadline: "2026-12-20" })], [], "2026-11-30");
    expect(r.map((x) => x.level).slice(0, 3)).toEqual(["overdue", "urgent", "soon"]);
  });
  it("ignores submitted applications and includes tracked scholarship deadlines", () => {
    const r = buildReminders(ix, [app({ id: "a", deadline: "2026-12-01", status: "submitted" })], [{ ...sch, deadlineIso: "2026-12-02" }], "2026-11-30");
    expect(r).toHaveLength(1); expect(r[0].text).toMatch(/scholarship deadline/);
  });
  it("summarises stages, checklist progress and the next deadline", () => {
    const a = app({ id: "a", deadline: "2026-12-10" }); const b = app({ id: "b", status: "accepted" });
    const s = summarize(ix, [a, b], "2026-11-30");
    expect(s.total).toBe(2); expect(s.byStage.find((x) => x.stage === "decided")!.count).toBe(1); expect(s.nextDeadline?.date).toBe("2026-12-10");
  });
  it("puts tracked scholarships on the timeline", () => {
    expect(buildTimeline(ix, [], "2026-11-30", [{ ...sch, deadlineIso: "2026-12-05" }]).some((e) => e.kind === "scholarship" && e.date === "2026-12-05")).toBe(true);
  });
});
describe("exports", () => {
  it("builds all-day calendar events with escaped text and folded lines", () => {
    const ics = buildIcs([{ id: "x y", date: "2026-12-31", title: "Deadline; A, B", description: "x".repeat(200) }], new Date("2026-11-30T00:00:00Z"));
    expect(ics).toContain("DTSTART;VALUE=DATE:20261231"); expect(ics).toContain("DTEND;VALUE=DATE:20270101"); expect(ics).toContain("SUMMARY:Deadline\; A\\, B");
    expect(ics.split("\r\n").every((l) => l.length <= 75)).toBe(true);
  });
  it("quotes cells that could run as spreadsheet formulas", () => { expect(csvCell("=1+1")).toBe("\"'=1+1\""); expect(csvCell("a,b")).toBe("\"a,b\""); });
  it("exports applications and a checklist with source notes", () => {
    const a = app({ programName: "=cmd" });
    expect(applicationsCsv(ix, [a])).toContain("\"'=cmd\""); expect(checklistCsv(ix, a)).toMatch(/Typical item|From source/);
  });
});
