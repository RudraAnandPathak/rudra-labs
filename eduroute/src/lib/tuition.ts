import { annualAmounts } from "./format";
import type { Level, Tuition } from "./types";

export interface AnnualOption { record: Tuition; currency: string; min: number; max: number }
export interface TuitionPick {
  /** The record chosen as the lowest annual figure among records that share one currency. */
  chosen: AnnualOption | null;
  /** Annual figures that were comparable with each other (same currency as `chosen`). */
  comparable: AnnualOption[];
  /** Records in another currency. They are listed, never compared numerically with `chosen`. */
  otherCurrencies: AnnualOption[];
  /** Records that cannot be expressed as an annual amount (per-programme fee, no amount). */
  unusable: Tuition[];
  note: string;
}
/** Records that describe international-student tuition for a level. Statutory-fee and future-dated records are excluded. */
export function relevantTuition(records: Tuition[], level: "" | Level): Tuition[] {
  return records.filter((x) => !x.studentGroup.includes("statutory") && !x.appliesFrom && (!level || x.level === "all" || x.level === level));
}
export function annualOptions(records: Tuition[]): { options: AnnualOption[]; unusable: Tuition[] } {
  const options: AnnualOption[] = []; const unusable: Tuition[] = [];
  for (const r of records) { const a = annualAmounts(r); if (a) options.push({ record: r, currency: r.currency, min: a[0], max: a[1] }); else unusable.push(r); }
  return { options, unusable };
}
/**
 * Pick the lowest annual tuition among records in ONE currency. Amounts in different currencies are never compared.
 * When records span currencies, `preferCurrency` decides which group is used; otherwise the group with the most records (ties: first seen).
 */
export function pickLowestAnnual(records: Tuition[], preferCurrency?: string): TuitionPick {
  const { options, unusable } = annualOptions(records);
  if (!options.length) return { chosen: null, comparable: [], otherCurrencies: [], unusable, note: records.length ? "The tuition records for this selection are not annual amounts, so no annual figure was filled in." : "No tuition record for this selection." };
  const counts = new Map<string, number>(); for (const o of options) counts.set(o.currency, (counts.get(o.currency) ?? 0) + 1);
  const currency = preferCurrency && counts.has(preferCurrency) ? preferCurrency : [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
  const comparable = options.filter((o) => o.currency === currency); const otherCurrencies = options.filter((o) => o.currency !== currency);
  const chosen = comparable.reduce((m, o) => (o.min < m.min ? o : m));
  const parts = [comparable.length > 1 ? `Lowest annual figure among ${comparable.length} records in ${currency}.` : `The one annual record in ${currency}.`];
  if (otherCurrencies.length) parts.push(`${otherCurrencies.length} record${otherCurrencies.length > 1 ? "s" : ""} in ${[...new Set(otherCurrencies.map((o) => o.currency))].join(", ")} ${otherCurrencies.length > 1 ? "were" : "was"} not compared because EduRoute does not convert currencies.`);
  if (unusable.length) parts.push(`${unusable.length} record${unusable.length > 1 ? "s" : ""} without an annual amount ${unusable.length > 1 ? "were" : "was"} skipped.`);
  return { chosen, comparable, otherCurrencies, unusable, note: parts.join(" ") };
}
