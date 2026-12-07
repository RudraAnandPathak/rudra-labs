import type { ReferenceRate, Tuition } from "./types";
import { daysBetween, todayIso } from "./format";

export interface CostInput {
  tuitionPerYear: number; hallPerMonth: number; hallMonths: number; includeHousing: boolean; years: number;
  foodPerYear: number; transportPerYear: number; insurancePerYear: number; otherPerYear: number; livingPerYear?: number; studentPassOnce: number;
  scholarship?: { tuitionCovered: boolean; allowancePerYear: number; oneOff: number } | null;
}
export interface CostResult { annualSgd: number; totalSgd: number; annualInr: number | null; totalInr: number | null; grossAnnualSgd: number; scholarshipOffsetAnnual: number }

/** Planning arithmetic only. Every figure except tuition is the person's own assumption; NTU publishes no living-cost figure. Scholarship scenarios assume an award that is not guaranteed. */
export function estimate(i: CostInput, inrPerSgd: number | null): CostResult {
  const pos = (v: number | undefined) => Math.max(0, Number.isFinite(v as number) ? (v as number) : 0);
  const years = Math.max(1, Math.floor(i.years));
  const housing = i.includeHousing ? pos(i.hallPerMonth) * pos(i.hallMonths) : 0;
  const gross = pos(i.tuitionPerYear) + housing + pos(i.foodPerYear) + pos(i.transportPerYear) + pos(i.insurancePerYear) + pos(i.otherPerYear) + pos(i.livingPerYear);
  const sch = i.scholarship;
  const offset = sch ? Math.min(gross, (sch.tuitionCovered ? pos(i.tuitionPerYear) : 0) + pos(sch.allowancePerYear)) : 0;
  const annualSgd = gross - offset;
  const totalSgd = Math.max(0, annualSgd * years + pos(i.studentPassOnce) - (sch ? pos(sch.oneOff) : 0));
  const conv = (v: number) => (inrPerSgd && inrPerSgd > 0 ? Math.round(v * inrPerSgd) : null);
  return { annualSgd, totalSgd, annualInr: conv(annualSgd), totalInr: conv(totalSgd), grossAnnualSgd: gross, scholarshipOffsetAnnual: offset };
}
export function rateStaleness(r: Pick<ReferenceRate, "asOf">, today: string = todayIso()): { days: number; stale: boolean } {
  const days = daysBetween(r.asOf, today); return { days, stale: days > 14 };
}
export const ntuTuitionRows = (rows: Tuition[]) => rows.filter((t) => t.universityId === "ntu" && t.level === "bachelors");
