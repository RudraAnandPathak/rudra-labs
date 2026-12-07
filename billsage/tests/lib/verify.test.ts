import { describe, expect, it } from "vitest";
import { verifyBill, unitsFromReadings } from "../../lib/verify";
import { charge, consistentBill, tariffFixture } from "./helpers";

const byCheck = (r: ReturnType<typeof verifyBill>, check: string) => r.findings.filter((f) => f.check === check);

describe("verifyBill: correct bills", () => {
  it("finds no discrepancy in an internally consistent bill", () => {
    const r = verifyBill(consistentBill());
    expect(r.counts.verified_discrepancy).toBe(0);
    expect(byCheck(r, "current_charges_sum")[0].status).toBe("no_discrepancy");
    expect(byCheck(r, "payable_total")[0].status).toBe("no_discrepancy");
    expect(byCheck(r, "meter_consumption")[0].status).toBe("no_discrepancy");
    expect(byCheck(r, "unit_rates")[0].status).toBe("no_discrepancy");
    expect(byCheck(r, "slab_quantities")[0].status).toBe("no_discrepancy");
    expect(byCheck(r, "percent_lines")[0].status).toBe("no_discrepancy");
    expect(r.computed.currentChargesSum).toBeCloseTo(657.2, 2);
    expect(r.computed.payableSum).toBeCloseTo(707.2, 2);
  });
  it("treats a difference under one rupee as rounding", () => {
    const r = verifyBill(consistentBill({ statedCurrentCharges: 657, statedTotalPayable: 707 }));
    expect(byCheck(r, "current_charges_sum")[0].status).toBe("no_discrepancy");
    expect(byCheck(r, "payable_total")[0].status).toBe("no_discrepancy");
  });
});

describe("verifyBill: incorrect totals", () => {
  it("flags a current bill amount that does not match the line items", () => {
    const r = verifyBill(consistentBill({ statedCurrentCharges: 700, statedTotalPayable: 750 }));
    const f = byCheck(r, "current_charges_sum")[0];
    expect(f.status).toBe("verified_discrepancy");
    expect(f.difference).toBeCloseTo(42.8, 2);
    expect(f.steps.join(" ")).toContain("Sum of line items");
    expect(r.headline).toMatch(/mathematical discrepanc/);
  });
  it("flags a total payable that does not equal current charges plus dues", () => {
    const f = byCheck(verifyBill(consistentBill({ statedTotalPayable: 800 })), "payable_total")[0];
    expect(f.status).toBe("verified_discrepancy");
    expect(f.expected).toBeCloseTo(707.2, 2);
  });
  it("flags a line whose amount is not quantity × rate", () => {
    const bill = consistentBill();
    bill.charges[0] = { ...bill.charges[0], amount: 450 };
    const r = verifyBill(bill);
    expect(r.findings.some((f) => f.check === "unit_rates" && f.status === "verified_discrepancy")).toBe(true);
  });
  it("flags billed units that disagree with the meter readings", () => {
    const f = byCheck(verifyBill(consistentBill({ unitsConsumed: 150 })), "meter_consumption")[0];
    expect(f.status).toBe("verified_discrepancy");
    expect(f.expected).toBe(120);
  });
  it("flags slab quantities that do not add up to billed units", () => {
    const bill = consistentBill({ unitsConsumed: 120 });
    bill.charges[1] = { ...bill.charges[1], quantity: 40, amount: 240 };
    expect(byCheck(verifyBill(bill), "slab_quantities")[0].status).toBe("verified_discrepancy");
  });
});

describe("verifyBill: missing information", () => {
  it("reports missing information instead of guessing when there are no charges", () => {
    const r = verifyBill(consistentBill({ charges: [], statedCurrentCharges: null, statedTotalPayable: null }));
    expect(byCheck(r, "current_charges_sum")[0].status).toBe("missing_information");
    expect(byCheck(r, "payable_total")[0].status).toBe("missing_information");
    expect(byCheck(r, "unit_rates")[0].status).toBe("missing_information");
  });
  it("reports missing meter readings", () => {
    const f = byCheck(verifyBill(consistentBill({ previousReading: null })), "meter_consumption")[0];
    expect(f.status).toBe("missing_information");
  });
  it("reports missing period dates", () => {
    expect(byCheck(verifyBill(consistentBill({ periodStart: null })), "dates")[0].status).toBe("missing_information");
  });
  it("says there is not enough information when nothing can be checked", () => {
    const r = verifyBill(consistentBill({ charges: [], statedCurrentCharges: null, statedTotalPayable: null, previousReading: null, currentReading: null, unitsConsumed: null, periodStart: null, periodEnd: null }));
    expect(r.counts.no_discrepancy).toBe(0);
    expect(r.headline).toMatch(/Not enough information/);
  });
});

describe("meter readings", () => {
  it("allows for a roll-over", () => {
    const b = consistentBill({ previousReading: 9950, currentReading: 30, meterDigits: 4, unitsConsumed: 80 });
    expect(unitsFromReadings(b)).toEqual({ units: 80, rolledOver: true });
    expect(byCheck(verifyBill(b), "meter_consumption")[0].status).toBe("no_discrepancy");
  });
  it("applies a multiplying factor", () => {
    const b = consistentBill({ previousReading: 100, currentReading: 150, multiplier: 2, unitsConsumed: 100 });
    expect(unitsFromReadings(b).units).toBe(100);
  });
  it("calls a lower reading that does not fit a roll-over a potential anomaly, not a verified error", () => {
    const b = consistentBill({ previousReading: 500, currentReading: 400, meterDigits: 5, unitsConsumed: 120 });
    expect(byCheck(verifyBill(b), "meter_consumption")[0].status).toBe("potential_anomaly");
  });
});

describe("dates and duplicates", () => {
  it("flags a due date before the issue date", () => {
    const f = byCheck(verifyBill(consistentBill({ dueDate: "2025-04-01", issueDate: "2025-04-03" })), "dates")[0];
    expect(f.status).toBe("potential_anomaly");
    expect(f.message).toMatch(/due date is before/);
  });
  it("flags an unusually long billing period", () => {
    expect(byCheck(verifyBill(consistentBill({ periodStart: "2025-01-01", periodEnd: "2025-03-31" })), "dates")[0].status).toBe("potential_anomaly");
  });
  it("flags repeated identical lines as a potential anomaly", () => {
    const bill = consistentBill();
    bill.charges.push(charge({ label: "Fixed charge", category: "fixed", amount: 100 }));
    expect(byCheck(verifyBill(bill), "duplicates")[0].status).toBe("potential_anomaly");
  });
});

describe("tariff comparison", () => {
  it("matches the billed amounts when the tariff reproduces the bill", () => {
    const r = verifyBill(consistentBill(), { tariff: tariffFixture() });
    const t = byCheck(r, "tariff");
    expect(t.length).toBeGreaterThan(0);
    expect(t.every((f) => f.status === "no_discrepancy")).toBe(true);
  });
  it("labels a tariff mismatch as unverified, never as a verified discrepancy", () => {
    const r = verifyBill(consistentBill(), { tariff: tariffFixture({ slabs: [{ fromUnit: 0, toUnit: 100, rate: 5 }, { fromUnit: 100, toUnit: null, rate: 7 }] }) });
    const t = byCheck(r, "tariff").filter((f) => f.status !== "no_discrepancy");
    expect(t.length).toBeGreaterThan(0);
    expect(t.every((f) => f.status === "unverified_tariff_discrepancy")).toBe(true);
    expect(t[0].message).toMatch(/unverified/i);
  });
  it("reports missing information when the tariff needs sanctioned load that was not given", () => {
    const r = verifyBill(consistentBill(), { tariff: tariffFixture({ fixedCharge: { basis: "per_kw", amount: 50 } }) });
    expect(byCheck(r, "tariff").some((f) => f.status === "missing_information")).toBe(true);
  });
});
