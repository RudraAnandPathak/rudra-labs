import type { Bi } from "./i18n";
import { InputError } from "./errors";
import { b } from "./i18n";
import { areaToM2, M2_PER_ACRE, round, type Area } from "./units";

export const COST_KEYS = ["seed", "fertilizer", "labour", "irrigation", "machinery", "transport", "other"] as const;
export type CostKey = (typeof COST_KEYS)[number];
export const COST_LABEL: Record<CostKey, Bi> = {
  seed: b("Seed", "बीज"), fertilizer: b("Fertiliser and manure", "खाद और उर्वरक"), labour: b("Labour", "मज़दूरी"), irrigation: b("Irrigation", "सिंचाई"),
  machinery: b("Machinery", "मशीनरी"), transport: b("Transport", "ढुलाई"), other: b("Other", "अन्य"),
};

export interface EconomicsInput {
  name: string;
  area: Area;
  costs: Partial<Record<CostKey, number>>;
  /** Total expected yield for the whole area, in quintals. */
  expectedYieldQuintal: number;
  /** Expected selling price in rupees per quintal. */
  pricePerQuintal: number;
}
export class EconomicsInputError extends InputError {
  constructor(field: string, message: string) {
    super(message, field);
  }
}
export interface EconomicsResult {
  name: string;
  areaAcre: number;
  costBreakdown: { key: CostKey; amount: number; share: number }[];
  totalCost: number;
  costPerAcre: number;
  grossRevenue: number;
  netRevenue: number;
  breakEvenPricePerQuintal: number;
  breakEvenYieldQuintal: number;
  profitMarginPct: number | null;
  yieldPerAcreQuintal: number;
  label: Bi;
}

export function calculateEconomics(input: EconomicsInput): EconomicsResult {
  let m2: number;
  try { m2 = areaToM2(input.area); } catch (e) { throw new EconomicsInputError("area", (e as Error).message); }
  const acre = m2 / M2_PER_ACRE;
  let total = 0;
  const entries: { key: CostKey; amount: number }[] = [];
  for (const k of COST_KEYS) {
    const v = input.costs[k] ?? 0;
    if (!Number.isFinite(v) || v < 0 || v > 1e9) throw new EconomicsInputError(k, `${COST_LABEL[k].en} cost must be zero or more.`);
    entries.push({ key: k, amount: v });
    total += v;
  }
  if (!(input.expectedYieldQuintal >= 0 && input.expectedYieldQuintal <= 1e7)) throw new EconomicsInputError("expectedYieldQuintal", "Expected yield must be zero or more.");
  if (!(input.pricePerQuintal >= 0 && input.pricePerQuintal <= 1e7)) throw new EconomicsInputError("pricePerQuintal", "Expected price must be zero or more.");
  const gross = input.expectedYieldQuintal * input.pricePerQuintal;
  const net = gross - total;
  return {
    name: input.name, areaAcre: round(acre, 3),
    costBreakdown: entries.map((e) => ({ ...e, share: total > 0 ? round((e.amount / total) * 100, 1) : 0 })),
    totalCost: round(total, 2), costPerAcre: round(total / acre, 2), grossRevenue: round(gross, 2), netRevenue: round(net, 2),
    breakEvenPricePerQuintal: input.expectedYieldQuintal > 0 ? round(total / input.expectedYieldQuintal, 2) : NaN,
    breakEvenYieldQuintal: input.pricePerQuintal > 0 ? round(total / input.pricePerQuintal, 2) : NaN,
    profitMarginPct: gross > 0 ? round((net / gross) * 100, 1) : null, yieldPerAcreQuintal: round(input.expectedYieldQuintal / acre, 2),
    label: b("Estimate based only on the costs, yield and price you entered. It is not a forecast or a guaranteed outcome.", "केवल आपके दर्ज किए खर्च, उपज और भाव पर आधारित अनुमान। यह भविष्यवाणी या गारंटीशुदा परिणाम नहीं है।"),
  };
}
