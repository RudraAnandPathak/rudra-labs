import { z } from "zod";
import { isValidIsoDate } from "./dates";

export const UTILITIES = ["electricity", "water", "gas"] as const;
export type Utility = (typeof UTILITIES)[number];

export const UNIT_LABEL: Record<Utility, string> = { electricity: "kWh", water: "kL", gas: "SCM" };

export const CHARGE_CATEGORIES = [
  "energy", // usage / energy charges
  "fixed", // fixed, demand or meter charges
  "tax",
  "duty",
  "subsidy", // discounts and subsidies, entered as negative amounts
  "late_fee",
  "adjustment",
  "other",
  "previous_dues", // arrears and carried-over balance, not part of this period's charges
] as const;
export type ChargeCategory = (typeof CHARGE_CATEGORIES)[number];

const isoDate = z.string().refine(isValidIsoDate, "Use a real date in YYYY-MM-DD format");
const money = z.number().finite().min(-10_000_000).max(10_000_000);
const text = (max = 200) => z.string().trim().min(1).max(max);

export const ChargeSchema = z.object({
  id: text(60),
  label: text(120),
  category: z.enum(CHARGE_CATEGORIES),
  amount: money,
  quantity: z.number().finite().min(0).max(10_000_000).nullish(), // units this line was charged on
  rate: z.number().finite().min(0).max(100000).nullish(), // rate per unit, or percentage when rateUnit is "%"
  rateUnit: z.enum(["per_unit", "%"]).nullish(),
  evidence: z.string().max(300).nullish(), // text copied from the document that supports this line
});
export type Charge = z.infer<typeof ChargeSchema>;

export const FieldProvenanceSchema = z.object({
  source: z.enum(["document", "heuristic", "ai", "user"]),
  confidence: z.number().min(0).max(1),
  evidence: z.string().max(300).nullish(),
  groundedInText: z.boolean().nullish(), // true when the value was found in the document's own text
});
export type FieldProvenance = z.infer<typeof FieldProvenanceSchema>;

export const BillSchema = z.object({
  id: text(60),
  utility: z.enum(UTILITIES),
  currency: z.literal("INR").default("INR"),
  consumerName: z.string().trim().max(120).nullish(),
  accountNumber: z.string().trim().max(60).nullish(),
  provider: z.string().trim().max(120).nullish(),
  state: z.string().trim().max(60).nullish(),
  consumerCategory: z.string().trim().max(80).nullish(),
  sanctionedLoadKw: z.number().finite().min(0).max(100000).nullish(),
  periodStart: isoDate.nullish(),
  periodEnd: isoDate.nullish(),
  issueDate: isoDate.nullish(),
  dueDate: isoDate.nullish(),
  previousReading: z.number().finite().min(0).nullish(),
  currentReading: z.number().finite().min(0).nullish(),
  multiplier: z.number().finite().min(0).max(100000).nullish(), // meter multiplying factor
  meterDigits: z.number().int().min(3).max(9).nullish(), // used to recognise meter roll-over
  unitsConsumed: z.number().finite().min(0).max(10_000_000).nullish(), // as billed
  previousBillAmount: money.nullish(),
  statedCurrentCharges: money.nullish(), // "current bill amount" printed on the bill
  statedTotalPayable: money.nullish(), // final amount to pay
  charges: z.array(ChargeSchema).max(80),
  provenance: z.record(z.string(), FieldProvenanceSchema).default({}),
  notes: z.string().max(1000).nullish(),
  createdAt: z.string().max(40).nullish(),
});
export type Bill = z.infer<typeof BillSchema>;

/* ----------------------------- tariffs ----------------------------- */

export const TariffSlabSchema = z.object({
  fromUnit: z.number().finite().min(0),
  toUnit: z.number().finite().min(0).nullable(), // null = no upper limit
  rate: z.number().finite().min(0).max(10000),
});

export const SurchargeSchema = z.object({
  id: text(60),
  name: text(80),
  basis: z.enum(["per_unit", "percent_of_energy", "percent_of_energy_fixed", "percent_of_subtotal", "flat"]),
  value: z.number().finite().min(-100000).max(100000),
  category: z.enum(["tax", "duty", "subsidy", "other"]).default("other"),
});

export const TariffSchema = z
  .object({
    id: text(60),
    name: text(120),
    utility: z.enum(UTILITIES),
    state: z.string().trim().max(60).nullish(),
    provider: z.string().trim().max(120).nullish(),
    consumerCategory: z.string().trim().max(80).nullish(),
    source: z.object({
      kind: z.enum(["official", "document", "user"]),
      title: z.string().trim().max(200).nullish(),
      url: z.string().url().max(500).nullish(),
      effectiveFrom: isoDate.nullish(),
      note: z.string().max(400).nullish(),
    }),
    slabMode: z.enum(["telescopic", "whole_consumption"]).default("telescopic"),
    slabs: z.array(TariffSlabSchema).min(1).max(20),
    fixedCharge: z
      .object({ basis: z.enum(["flat", "per_kw", "per_connection"]), amount: z.number().finite().min(0).max(1_000_000) })
      .nullish(),
    minimumCharge: z.number().finite().min(0).max(1_000_000).nullish(),
    surcharges: z.array(SurchargeSchema).max(20).default([]),
  })
  .superRefine((t, ctx) => {
    const s = t.slabs;
    if (s[0].fromUnit !== 0) ctx.addIssue({ code: "custom", message: "The first slab must start at 0 units", path: ["slabs", 0, "fromUnit"] });
    for (let i = 0; i < s.length; i++) {
      const last = i === s.length - 1;
      if (last && s[i].toUnit !== null) ctx.addIssue({ code: "custom", message: "The last slab must have no upper limit", path: ["slabs", i, "toUnit"] });
      if (!last) {
        const to = s[i].toUnit;
        if (to === null || to <= s[i].fromUnit) ctx.addIssue({ code: "custom", message: "Each slab needs an upper limit above its start", path: ["slabs", i, "toUnit"] });
        else if (s[i + 1].fromUnit !== to) ctx.addIssue({ code: "custom", message: "Slabs must be continuous: the next slab starts where this one ends", path: ["slabs", i + 1, "fromUnit"] });
      }
    }
  });
export type Tariff = z.infer<typeof TariffSchema>;

/* --------------------------- history points -------------------------- */

export const HistoryPointSchema = z.object({
  id: text(60),
  utility: z.enum(UTILITIES),
  periodStart: isoDate.nullish(),
  periodEnd: isoDate,
  units: z.number().finite().min(0).max(10_000_000),
  amount: money.nullish(),
  source: z.enum(["bill", "csv", "manual"]),
  billId: z.string().max(60).nullish(),
});
export type HistoryPoint = z.infer<typeof HistoryPointSchema>;

/* --------------------------- verification --------------------------- */

export const FINDING_STATUSES = [
  "verified_discrepancy",
  "potential_anomaly",
  "missing_information",
  "unverified_tariff_discrepancy",
  "no_discrepancy",
] as const;
export type FindingStatus = (typeof FINDING_STATUSES)[number];

export interface Finding {
  id: string;
  check: string;
  status: FindingStatus;
  title: string;
  message: string;
  steps: string[]; // the calculation, one line per step
  expected?: number | null;
  stated?: number | null;
  difference?: number | null;
  isUnits?: boolean; // expected/stated/difference are consumption units, not rupees
  fields: string[];
}

export interface VerificationResult {
  findings: Finding[];
  counts: Record<FindingStatus, number>;
  headline: string;
  computed: { currentChargesSum: number | null; payableSum: number | null; unitsFromReadings: number | null };
}
