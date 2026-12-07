import type { Tariff, ChargeCategory } from "./schema";
import { r2, sum } from "./money";

export interface TariffLine {
  label: string;
  category: ChargeCategory;
  quantity?: number;
  rate?: number;
  amount: number;
  formula: string;
}

export interface TariffResult {
  lines: TariffLine[];
  energy: number;
  fixed: number;
  total: number; // everything computed from the tariff, including taxes, duties and subsidies
  warnings: string[];
}

export interface TariffInput {
  units: number;
  sanctionedLoadKw?: number | null;
}

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : String(r2(n)));

/** Deterministic tariff calculation. The result lists every line and the arithmetic behind it. */
export function computeTariff(tariff: Tariff, input: TariffInput): TariffResult {
  const units = Math.max(0, input.units);
  const lines: TariffLine[] = [];
  const warnings: string[] = [];

  // Energy charges
  if (tariff.slabMode === "telescopic") {
    for (const slab of tariff.slabs) {
      const upper = slab.toUnit === null ? Infinity : slab.toUnit;
      const qty = Math.max(0, Math.min(units, upper) - slab.fromUnit);
      if (qty <= 0) continue;
      const amount = r2(qty * slab.rate);
      const range = slab.toUnit === null ? `above ${fmt(slab.fromUnit)}` : `${fmt(slab.fromUnit)} to ${fmt(slab.toUnit)}`;
      lines.push({ label: `Energy charge (${range} units)`, category: "energy", quantity: r2(qty), rate: slab.rate, amount, formula: `${fmt(qty)} units × ${fmt(slab.rate)} = ${fmt(amount)}` });
    }
  } else {
    const slab = tariff.slabs.find((s) => s.toUnit === null || units <= s.toUnit) ?? tariff.slabs[tariff.slabs.length - 1];
    const amount = r2(units * slab.rate);
    lines.push({ label: "Energy charge (rate of the slab your total falls in)", category: "energy", quantity: units, rate: slab.rate, amount, formula: `${fmt(units)} units × ${fmt(slab.rate)} = ${fmt(amount)}` });
  }
  const energy = sum(lines.filter((l) => l.category === "energy").map((l) => l.amount));

  // Fixed charge
  let fixed = 0;
  const fc = tariff.fixedCharge;
  if (fc) {
    if (fc.basis === "per_kw") {
      if (input.sanctionedLoadKw === null || input.sanctionedLoadKw === undefined) {
        warnings.push("The fixed charge depends on sanctioned load, which was not provided, so it was left out.");
      } else {
        fixed = r2(fc.amount * input.sanctionedLoadKw);
        lines.push({ label: "Fixed charge", category: "fixed", quantity: input.sanctionedLoadKw, rate: fc.amount, amount: fixed, formula: `${fmt(input.sanctionedLoadKw)} kW × ${fmt(fc.amount)} = ${fmt(fixed)}` });
      }
    } else {
      fixed = r2(fc.amount);
      lines.push({ label: "Fixed charge", category: "fixed", amount: fixed, formula: `Fixed charge ${fmt(fixed)}` });
    }
  }

  // Minimum charge
  const base = r2(energy + fixed);
  if (tariff.minimumCharge && base < tariff.minimumCharge) {
    const top = r2(tariff.minimumCharge - base);
    lines.push({ label: "Minimum charge top-up", category: "adjustment", amount: top, formula: `Minimum ${fmt(tariff.minimumCharge)} − energy and fixed ${fmt(base)} = ${fmt(top)}` });
  }

  // Surcharges, taxes, duties, subsidies in the order configured
  for (const s of tariff.surcharges) {
    const runningSubtotal = sum(lines.map((l) => l.amount));
    let amount = 0;
    let formula = "";
    switch (s.basis) {
      case "per_unit":
        amount = r2(units * s.value);
        formula = `${fmt(units)} units × ${fmt(s.value)} = ${fmt(amount)}`;
        break;
      case "percent_of_energy":
        amount = r2((energy * s.value) / 100);
        formula = `${fmt(s.value)}% of energy ${fmt(energy)} = ${fmt(amount)}`;
        break;
      case "percent_of_energy_fixed":
        amount = r2(((energy + fixed) * s.value) / 100);
        formula = `${fmt(s.value)}% of (energy ${fmt(energy)} + fixed ${fmt(fixed)}) = ${fmt(amount)}`;
        break;
      case "percent_of_subtotal":
        amount = r2((runningSubtotal * s.value) / 100);
        formula = `${fmt(s.value)}% of subtotal ${fmt(runningSubtotal)} = ${fmt(amount)}`;
        break;
      case "flat":
        amount = r2(s.value);
        formula = `Flat ${fmt(amount)}`;
        break;
    }
    const category: ChargeCategory = s.category === "subsidy" ? "subsidy" : s.category;
    lines.push({ label: s.name, category, amount, formula });
  }

  const total = sum(lines.map((l) => l.amount));
  return { lines, energy, fixed, total, warnings };
}

/** Total of tariff lines in one category. */
export function tariffCategoryTotal(result: TariffResult, ...categories: ChargeCategory[]): number {
  return sum(result.lines.filter((l) => categories.includes(l.category)).map((l) => l.amount));
}
