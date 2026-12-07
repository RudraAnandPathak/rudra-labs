import { z } from "zod";
import { BillSchema, CHARGE_CATEGORIES, UTILITIES, type Bill, type Charge, type FieldProvenance } from "../schema";
import { isValidIsoDate, parseDateLoose } from "../dates";
import { dateGrounded, evidenceGrounded, numberGrounded } from "./ground";

const n = z.preprocess((v) => (v === "" || v === undefined ? null : typeof v === "string" ? Number(v.replace(/[,₹\s]|rs\.?/gi, "")) : v), z.number().finite().nullable().catch(null));
const s = z.preprocess((v) => (typeof v === "string" && v.trim() ? v.trim() : null), z.string().max(200).nullable().catch(null));
const d = z.preprocess((v) => {
  if (typeof v !== "string" || !v.trim()) return null;
  if (isValidIsoDate(v.trim())) return v.trim();
  return parseDateLoose(v.trim());
}, z.string().nullable().catch(null));

const RawCharge = z.object({
  label: s,
  category: z.preprocess((v) => (typeof v === "string" ? v.toLowerCase().trim() : v), z.enum(CHARGE_CATEGORIES).catch("other")),
  amount: n,
  quantity: n.optional(),
  rate: n.optional(),
  rateUnit: z.preprocess((v) => (v === "%" ? "%" : v === "per_unit" ? "per_unit" : null), z.enum(["per_unit", "%"]).nullable()).optional(),
  evidence: s.optional(),
});

export const RawBill = z.object({
  utility: z.preprocess((v) => (typeof v === "string" ? v.toLowerCase().trim() : null), z.enum(UTILITIES).nullable().catch(null)),
  provider: s.optional(),
  state: s.optional(),
  consumerName: s.optional(),
  accountNumber: s.optional(),
  consumerCategory: s.optional(),
  sanctionedLoadKw: n.optional(),
  periodStart: d.optional(),
  periodEnd: d.optional(),
  issueDate: d.optional(),
  dueDate: d.optional(),
  previousReading: n.optional(),
  currentReading: n.optional(),
  multiplier: n.optional(),
  unitsConsumed: n.optional(),
  statedCurrentCharges: n.optional(),
  statedTotalPayable: n.optional(),
  previousBillAmount: n.optional(),
  charges: z.array(z.unknown()).catch([]).optional(),
});

const NUMERIC = ["sanctionedLoadKw", "previousReading", "currentReading", "multiplier", "unitsConsumed", "statedCurrentCharges", "statedTotalPayable", "previousBillAmount"] as const;
const DATES = ["periodStart", "periodEnd", "issueDate", "dueDate"] as const;
const TEXTS = ["provider", "state", "consumerName", "accountNumber", "consumerCategory"] as const;

let k = 0;
const cid = () => `a${Date.now().toString(36)}${(k++).toString(36)}`;

export interface NormalizeResult {
  bill: Bill;
  warnings: string[];
  ungrounded: string[];
}

/**
 * Turns an AI reply into a validated Bill. When the document text is available every number and date
 * is checked against it; values that do not appear in the text are removed rather than kept, because an
 * unreadable-but-plausible number is worse than an explicit blank.
 */
export function normalizeAiBill(rawJson: unknown, opts: { sourceText?: string | null; utilityHint?: string | null }): NormalizeResult {
  const parsed = RawBill.safeParse(rawJson);
  if (!parsed.success) throw new Error("The extraction did not match the expected structure");
  const raw = parsed.data;
  const text = opts.sourceText ?? null;
  const warnings: string[] = [];
  const ungrounded: string[] = [];
  const prov: Record<string, FieldProvenance> = {};
  const out: Record<string, unknown> = {};

  for (const f of NUMERIC) {
    let v = (raw[f] ?? null) as number | null;
    if (v !== null) {
      const g = text ? numberGrounded(text, v) : null;
      if (g === false) {
        ungrounded.push(f);
        warnings.push(`${f} (${v}) was not found in the document text, so it was left blank for you to fill in.`);
        v = null;
      } else prov[f] = { source: "ai", confidence: g ? 0.9 : 0.7, groundedInText: g };
    }
    out[f] = v;
  }
  for (const f of DATES) {
    let v = (raw[f] ?? null) as string | null;
    if (v !== null) {
      const g = text ? dateGrounded(text, v) : null;
      if (g === false) {
        ungrounded.push(f);
        warnings.push(`${f} (${v}) was not found in the document text, so it was left blank for you to fill in.`);
        v = null;
      } else prov[f] = { source: "ai", confidence: g ? 0.9 : 0.7, groundedInText: g };
    }
    out[f] = v;
  }
  for (const f of TEXTS) out[f] = (raw[f] ?? null) as string | null;

  const charges: Charge[] = [];
  for (const c of raw.charges ?? []) {
    const p = RawCharge.safeParse(c);
    if (!p.success || p.data.label === null || p.data.amount === null) continue;
    const g = text ? numberGrounded(text, p.data.amount) && (evidenceGrounded(text, p.data.evidence) || !p.data.evidence) : null;
    if (g === false) {
      warnings.push(`Charge "${p.data.label}" (${p.data.amount}) could not be matched to the document text and was dropped. Add it manually if it is on the bill.`);
      continue;
    }
    charges.push({ id: cid(), label: p.data.label.slice(0, 120), category: p.data.category, amount: p.data.amount, quantity: p.data.quantity ?? null, rate: p.data.rate ?? null, rateUnit: p.data.rateUnit ?? null, evidence: p.data.evidence?.slice(0, 300) ?? null });
  }

  const utility = raw.utility ?? ((opts.utilityHint as (typeof UTILITIES)[number]) || "electricity");
  if (!raw.utility && !opts.utilityHint) warnings.push("The utility type was not clear, so electricity was assumed. Change it if that is wrong.");

  const candidate = { id: `bill-${cid()}`, utility, currency: "INR", ...out, charges: charges.slice(0, 80), provenance: prov, meterDigits: null, notes: null, createdAt: null };
  const bill = BillSchema.parse(candidate);
  return { bill, warnings, ungrounded };
}

/** Fields the user should look at: missing, or taken from a lower-confidence source. */
export function missingFields(bill: Bill): string[] {
  const m: string[] = [];
  if (!bill.periodEnd) m.push("Billing period end date");
  if (!bill.periodStart) m.push("Billing period start date");
  if (bill.unitsConsumed == null) m.push("Units consumed");
  if (bill.statedTotalPayable == null) m.push("Total amount payable");
  if (bill.statedCurrentCharges == null) m.push("Current charges total");
  if (bill.charges.length === 0) m.push("Itemised charges");
  if (bill.previousReading == null || bill.currentReading == null) m.push("Meter readings");
  return m;
}
