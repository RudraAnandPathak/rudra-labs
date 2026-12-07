import type { Bill } from "../schema";

const FIELDS = ["periodStart", "periodEnd", "issueDate", "dueDate", "previousReading", "currentReading", "multiplier", "unitsConsumed", "statedCurrentCharges", "statedTotalPayable", "previousBillAmount", "sanctionedLoadKw", "accountNumber"] as const;

/** Fills blanks in the primary extraction from the secondary one. Never overwrites a value that exists. */
export function fillBlanks(primary: Bill, secondary: Omit<Bill, "id">): Bill {
  const out: Bill = { ...primary, provenance: { ...primary.provenance } };
  for (const f of FIELDS) {
    if ((out[f] === null || out[f] === undefined) && secondary[f] !== null && secondary[f] !== undefined) {
      (out as Record<string, unknown>)[f] = secondary[f];
      if (secondary.provenance[f]) out.provenance[f] = secondary.provenance[f];
    }
  }
  if (out.charges.length === 0 && secondary.charges.length) out.charges = secondary.charges;
  return out;
}
