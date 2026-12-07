import { z } from "zod";
import { TariffSchema, UTILITIES, type Tariff } from "../schema";
import { isValidIsoDate, parseDateLoose } from "../dates";
import { numberGrounded } from "./ground";

const num = z.preprocess((v) => (typeof v === "string" ? Number(v.replace(/[,₹\s]/g, "")) : v), z.number().finite());
const nullableNum = z.preprocess((v) => (v === null || v === undefined || v === "" ? null : typeof v === "string" ? Number(v.replace(/[,₹\s]/g, "")) : v), z.number().finite().nullable());

const Raw = z.object({
  name: z.string().trim().min(1).max(120).catch("Imported tariff"),
  utility: z.preprocess((v) => (typeof v === "string" ? v.toLowerCase() : v), z.enum(UTILITIES).catch("electricity")),
  state: z.string().nullish().catch(null),
  provider: z.string().nullish().catch(null),
  consumerCategory: z.string().nullish().catch(null),
  effectiveFrom: z.string().nullish().catch(null),
  title: z.string().nullish().catch(null),
  slabMode: z.enum(["telescopic", "whole_consumption"]).nullish().catch(null),
  slabs: z.array(z.object({ fromUnit: num, toUnit: nullableNum, rate: num })).max(20).catch([]),
  fixedCharge: z.object({ basis: z.enum(["flat", "per_kw", "per_connection"]), amount: num }).nullish().catch(null),
  surcharges: z.array(z.object({ name: z.string().max(80), basis: z.enum(["per_unit", "percent_of_energy", "percent_of_energy_fixed", "percent_of_subtotal", "flat"]), value: num, category: z.enum(["tax", "duty", "subsidy", "other"]).catch("other") })).max(20).catch([]),
  evidence: z.string().nullish().catch(null),
});

export interface TariffDraftResult {
  draft: Tariff | null;
  issues: string[];
  warnings: string[];
}

let k = 0;
/** Validates an imported tariff. Rates that do not appear in the document text are rejected. */
export function normalizeTariff(rawJson: unknown, sourceText: string): TariffDraftResult {
  const p = Raw.safeParse(rawJson);
  if (!p.success) return { draft: null, issues: ["The extraction did not look like a tariff."], warnings: [] };
  const r = p.data;
  const warnings: string[] = [];
  const issues: string[] = [];
  r.slabs.forEach((s, i) => {
    if (!numberGrounded(sourceText, s.rate)) issues.push(`Slab ${i + 1} rate ${s.rate} was not found in the document text.`);
  });
  if (r.fixedCharge && !numberGrounded(sourceText, r.fixedCharge.amount)) issues.push(`Fixed charge ${r.fixedCharge.amount} was not found in the document text.`);
  const eff = r.effectiveFrom ? (isValidIsoDate(r.effectiveFrom) ? r.effectiveFrom : parseDateLoose(r.effectiveFrom)) : null;
  if (!eff) warnings.push("No effective date was found. Add it so the report can show how current this tariff is.");
  const candidate = {
    id: `tariff-${Date.now().toString(36)}${(k++).toString(36)}`,
    name: r.name,
    utility: r.utility,
    state: r.state ?? null,
    provider: r.provider ?? null,
    consumerCategory: r.consumerCategory ?? null,
    source: { kind: "document" as const, title: r.title ?? null, effectiveFrom: eff, note: "Imported from a document you provided. Review every figure before relying on it." },
    slabMode: r.slabMode ?? "telescopic",
    slabs: r.slabs,
    fixedCharge: r.fixedCharge ?? null,
    surcharges: r.surcharges.map((s, i) => ({ ...s, id: `s${i}` })),
  };
  const v = TariffSchema.safeParse(candidate);
  if (!v.success) {
    for (const iss of v.error.issues.slice(0, 4)) issues.push(iss.message);
    return { draft: null, issues, warnings };
  }
  if (issues.length) return { draft: null, issues, warnings };
  return { draft: v.data, issues, warnings };
}
