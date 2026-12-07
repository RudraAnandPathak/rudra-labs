import { describe, expect, it } from "vitest";
import { parseMoney, parsePct, formatRupees, formatCompact } from "../../lib/core/money";
import { parseDates, deadlineStatus, formatDate, toMs } from "../../lib/core/dates";

describe("money", () => {
  it("reads Indian rupee formats", () => {
    expect(parseMoney("Rs. 4,85,00,000/-")[0].amount).toBe(48_500_000);
    expect(parseMoney("₹ 9,70,000")[0].amount).toBe(970_000);
    expect(parseMoney("INR 2.5 Crore")[0].amount).toBe(25_000_000);
    expect(parseMoney("Rs. 30 lakh")[0].amount).toBe(3_000_000);
    expect(parseMoney("not less than 50 Lakhs")[0].amount).toBe(5_000_000);
  });
  it("never reads plain numbers as money", () => {
    expect(parseMoney("at least 5 years of experience in 3 works")).toEqual([]);
    expect(parseMoney("Class A contractor, 14 ward roads, 18.4 km")).toEqual([]);
  });
  it("reads percentages and formats with Indian grouping", () => {
    expect(parsePct("2% of estimated cost and 0.5 per cent per week").map((p) => p.pct)).toEqual([2, 0.5]);
    expect(formatRupees(48_500_000)).toBe("₹ 4,85,00,000");
    expect(formatCompact(48_500_000)).toBe("₹ 4.85 Crore");
    expect(formatCompact(970_000)).toBe("₹ 9.7 Lakh");
    expect(formatRupees(5000, true)).toBe("Rs. 5,000");
  });
});

describe("dates", () => {
  it("reads day-first numeric dates with times", () => {
    const d = parseDates("Bid Submission End Date: 28/06/2027 15:00 Hrs");
    expect(d[0].iso).toBe("2027-06-28T15:00");
    expect(parseDates("on 14-06-2027 at 11:30 AM")[0].iso).toBe("2027-06-14T11:30");
    expect(parseDates("20/01/2027 at 5:00 PM")[0].iso).toBe("2027-01-20T17:00");
    expect(parseDates("05/09/2026 03:00 PM")[0].iso).toBe("2026-09-05T15:00");
  });
  it("reads written months and ISO dates", () => {
    expect(parseDates("15th January 2027, 3 PM")[0].iso).toBe("2027-01-15T15:00");
    expect(parseDates("January 5, 2027")[0].date).toBe("2027-01-05");
    expect(parseDates("2027-03-09")[0].iso).toBe("2027-03-09");
  });
  it("ignores impossible dates and never invents one", () => {
    expect(parseDates("31/02/2027")).toEqual([]);
    expect(parseDates("99/99/2027")).toEqual([]);
    expect(parseDates("Version 1.2.3 of the form, 10 days")).toEqual([]);
  });
  it("computes deadline status in IST", () => {
    const now = Date.parse("2026-12-02T10:00:00+05:30");
    expect(deadlineStatus("2026-12-01T10:00", now).state).toBe("passed");
    expect(deadlineStatus("2026-12-02T15:00", now).state).toBe("today");
    expect(deadlineStatus("2026-12-04T10:00", now).state).toBe("urgent");
    expect(deadlineStatus("2026-12-08T10:00", now).state).toBe("soon");
    expect(deadlineStatus("2027-03-01", now).state).toBe("upcoming");
    expect(toMs("2026-12-02")).toBe(Date.parse("2026-12-02T23:59:59+05:30"));
    expect(formatDate("2027-06-28T15:00")).toBe("28 Jun 2027, 15:00 IST");
  });
});
