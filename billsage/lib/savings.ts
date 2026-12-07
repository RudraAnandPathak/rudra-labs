import type { Bill, Tariff } from "./schema";
import type { Point } from "./analytics";
import { monthLabel } from "./dates";
import { formatMoney, r2, sum } from "./money";
import { computeTariff } from "./tariff";

export interface Insight {
  id: string;
  kind: "high_consumption" | "sharp_increase" | "peak_months";
  title: string;
  message: string;
  pointIds: string[];
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Finds unusual consumption in the user's own history. These are observations, not accusations or promises. */
export function findInsights(points: Point[]): Insight[] {
  const out: Insight[] = [];
  if (points.length < 4) return out;
  const useDaily = points.every((p) => p.daily !== null);
  const v = (p: Point) => (useDaily ? (p.daily as number) : p.units);
  const unit = useDaily ? "units per day" : "units per bill";
  const label = (p: Point) => monthLabel(p.key);

  for (const p of points) {
    const others = points.filter((q) => q.id !== p.id).map(v);
    const base = median(others);
    if (base <= 0) continue;
    const mad = median(others.map((x) => Math.abs(x - base))) * 1.4826;
    const above = (v(p) - base) / base;
    const z = mad > 0 ? (v(p) - base) / mad : Infinity;
    if (above >= 0.25 && (z >= 2 || mad === 0) && above >= 0.3) {
      out.push({ id: `high:${p.id}`, kind: "high_consumption", title: `Unusually high consumption: ${label(p)}`, message: `${label(p)} used ${r2(v(p))} ${unit}, which is ${Math.round(above * 100)}% above your typical ${r2(base)}. Check for new appliances, guests, seasonal cooling or heating, or an estimated reading.`, pointIds: [p.id] });
    }
  }
  for (let i = 1; i < points.length; i++) {
    const prev = v(points[i - 1]);
    const cur = v(points[i]);
    if (prev > 0 && (cur - prev) / prev >= 0.25) {
      const already = out.some((o) => o.kind === "high_consumption" && o.pointIds[0] === points[i].id);
      if (!already) out.push({ id: `jump:${points[i].id}`, kind: "sharp_increase", title: `Sharp increase: ${label(points[i])}`, message: `Consumption rose ${Math.round(((cur - prev) / prev) * 100)}% from ${label(points[i - 1])} (${r2(prev)} ${unit}) to ${label(points[i])} (${r2(cur)} ${unit}).`, pointIds: [points[i - 1].id, points[i].id] });
    }
  }
  if (points.length >= 6) {
    const top = [...points].sort((a, b) => v(b) - v(a)).slice(0, 2);
    const typical = median(points.map(v));
    // Only worth mentioning when the peaks stand out from a typical period.
    if (typical > 0 && v(top[0]) >= typical * 1.15) out.push({ id: "peaks", kind: "peak_months", title: "Highest-consumption periods", message: `Your highest periods were ${top.map((p) => `${label(p)} (${r2(v(p))} ${unit})`).join(" and ")}. If these repeat each year, that is where reducing usage would matter most.`, pointIds: top.map((p) => p.id) });
  }
  return out;
}

export interface Simulation {
  basisUnits: number;
  newUnits: number;
  reductionPct: number;
  costBefore: number | null;
  costAfter: number | null;
  saving: number | null;
  method: "tariff" | "average_rate" | "unavailable";
  notes: string[];
}

/** What-if: the same billing period with a percentage less consumption. */
export function simulateReduction(opts: { units: number; reductionPct: number; tariff?: Tariff | null; sanctionedLoadKw?: number | null; bill?: Bill | null; amount?: number | null }): Simulation {
  const r = Math.min(100, Math.max(0, opts.reductionPct));
  const newUnits = r2(opts.units * (1 - r / 100));
  const notes = ["This is an estimate for one billing period, assuming the reduction happens and nothing else changes. It is not a guaranteed saving."];
  if (opts.tariff) {
    const before = computeTariff(opts.tariff, { units: opts.units, sanctionedLoadKw: opts.sanctionedLoadKw });
    const after = computeTariff(opts.tariff, { units: newUnits, sanctionedLoadKw: opts.sanctionedLoadKw });
    notes.push(`Both costs use the tariff "${opts.tariff.name}" (${opts.tariff.source.kind === "official" ? "official source" : "configured by you"}), so slabs and percentage taxes are applied correctly.`, ...before.warnings);
    return { basisUnits: opts.units, newUnits, reductionPct: r, costBefore: before.total, costAfter: after.total, saving: r2(before.total - after.total), method: "tariff", notes };
  }
  const amount = opts.amount ?? (opts.bill ? sum(opts.bill.charges.filter((c) => c.category !== "previous_dues").map((c) => c.amount)) : null);
  if (amount != null && opts.units > 0) {
    const fixed = opts.bill ? sum(opts.bill.charges.filter((c) => c.category === "fixed").map((c) => c.amount)) : 0;
    const variableRate = (amount - fixed) / opts.units;
    const saving = r2(variableRate * (opts.units - newUnits));
    notes.push(`No tariff is configured. This uses your bill's average cost per unit${fixed ? " after setting aside the fixed charge" : ""} (${formatMoney(variableRate)} per unit). Slab rates mean the real saving is usually larger for the highest slab and smaller for the lowest.`);
    return { basisUnits: opts.units, newUnits, reductionPct: r, costBefore: r2(amount), costAfter: r2(amount - saving), saving, method: "average_rate", notes };
  }
  notes.push("No tariff or bill amount is available, so a cost estimate cannot be made.");
  return { basisUnits: opts.units, newUnits, reductionPct: r, costBefore: null, costAfter: null, saving: null, method: "unavailable", notes };
}
