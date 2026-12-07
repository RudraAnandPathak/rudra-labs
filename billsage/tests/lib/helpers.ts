import { BillSchema, type Bill, type Charge, type Tariff } from "../../lib/schema";

let n = 0;
export const charge = (over: Partial<Charge> & Pick<Charge, "label" | "category" | "amount">): Charge => ({ id: `c${++n}`, ...over });

/** A bill whose numbers are internally consistent, built only for tests. */
export function consistentBill(over: Partial<Bill> = {}): Bill {
  return BillSchema.parse({
    id: "b1",
    utility: "electricity",
    periodStart: "2025-03-01",
    periodEnd: "2025-03-31",
    issueDate: "2025-04-03",
    dueDate: "2025-04-20",
    previousReading: 1000,
    currentReading: 1120,
    unitsConsumed: 120,
    statedCurrentCharges: 657.2,
    statedTotalPayable: 707.2,
    charges: [
      charge({ label: "Energy 0-100", category: "energy", amount: 400, quantity: 100, rate: 4 }),
      charge({ label: "Energy 101-120", category: "energy", amount: 120, quantity: 20, rate: 6 }),
      charge({ label: "Fixed charge", category: "fixed", amount: 100 }),
      charge({ label: "Electricity duty", category: "duty", amount: 37.2, rate: 6, rateUnit: "%" }),
      charge({ label: "Arrears", category: "previous_dues", amount: 50 }),
    ],
    ...over,
  });
}

export const tariffFixture = (over: Partial<Tariff> = {}): Tariff => ({
  id: "t1",
  name: "Test tariff (user configured)",
  utility: "electricity",
  source: { kind: "user", note: "Built for tests" },
  slabMode: "telescopic",
  slabs: [
    { fromUnit: 0, toUnit: 100, rate: 4 },
    { fromUnit: 100, toUnit: null, rate: 6 },
  ],
  fixedCharge: { basis: "flat", amount: 100 },
  surcharges: [{ id: "d", name: "Electricity duty", basis: "percent_of_energy_fixed", value: 6, category: "duty" }],
  ...over,
});
