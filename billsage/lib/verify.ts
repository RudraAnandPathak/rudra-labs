import type { Bill, Charge, Finding, FindingStatus, Tariff, VerificationResult } from "./schema";
import { FINDING_STATUSES, UNIT_LABEL } from "./schema";
import { DEFAULT_TOLERANCE, formatMoney, r2, sum } from "./money";
import { daysInclusive, isValidIsoDate, toDate } from "./dates";
import { computeTariff, tariffCategoryTotal } from "./tariff";

export interface VerifyOptions {
  tolerance?: number; // rupees; differences up to this are treated as rounding
  tariff?: Tariff | null;
}

const money = (n: number) => formatMoney(n);
const CURRENT_CATEGORIES = ["energy", "fixed", "tax", "duty", "subsidy", "late_fee", "adjustment", "other"] as const;

function finding(partial: Omit<Finding, "id"> & { id?: string }): Finding {
  return { id: partial.id ?? partial.check, isUnits: partial.check === "meter_consumption" || partial.check === "slab_quantities", ...partial };
}

export function currentChargesSum(charges: Charge[]): number {
  return sum(charges.filter((c) => c.category !== "previous_dues").map((c) => c.amount));
}
export function previousDuesSum(charges: Charge[]): number {
  return sum(charges.filter((c) => c.category === "previous_dues").map((c) => c.amount));
}

export function unitsFromReadings(bill: Bill): { units: number | null; rolledOver: boolean } {
  if (bill.previousReading === null || bill.previousReading === undefined || bill.currentReading === null || bill.currentReading === undefined) {
    return { units: null, rolledOver: false };
  }
  const mf = bill.multiplier ?? 1;
  if (bill.currentReading >= bill.previousReading) return { units: r2((bill.currentReading - bill.previousReading) * mf), rolledOver: false };
  const digits = bill.meterDigits ?? String(Math.trunc(bill.previousReading)).length;
  const wrapped = Math.pow(10, digits) - bill.previousReading + bill.currentReading;
  return { units: r2(wrapped * mf), rolledOver: true };
}

/** Runs every deterministic check on a bill. Nothing here uses AI. */
export function verifyBill(bill: Bill, opts: VerifyOptions = {}): VerificationResult {
  const tol = opts.tolerance ?? DEFAULT_TOLERANCE;
  const findings: Finding[] = [];
  const unitName = UNIT_LABEL[bill.utility];
  const hasCharges = bill.charges.length > 0;
  const curSum = hasCharges ? currentChargesSum(bill.charges) : null;
  const dues = previousDuesSum(bill.charges);
  const payableSum = hasCharges ? sum([curSum ?? 0, dues]) : null;

  /* 1. Do the line items add up to the stated current charges? */
  if (!hasCharges || bill.statedCurrentCharges === null || bill.statedCurrentCharges === undefined) {
    findings.push(
      finding({
        check: "current_charges_sum",
        status: "missing_information",
        title: "Line items vs current bill amount",
        message: !hasCharges ? "No charge lines were entered, so the current bill amount cannot be checked." : "The current bill amount printed on the bill is missing, so the line items cannot be compared with it.",
        steps: [],
        fields: ["charges", "statedCurrentCharges"],
      }),
    );
  } else {
    const stated = bill.statedCurrentCharges;
    const diff = r2(stated - (curSum as number));
    const steps = bill.charges.filter((c) => c.category !== "previous_dues").map((c) => `${c.label}: ${money(c.amount)}`);
    steps.push(`Sum of line items = ${money(curSum as number)}`, `Current bill amount on the bill = ${money(stated)}`, `Difference = ${money(diff)} (rounding tolerance ${money(tol)})`);
    const ok = Math.abs(diff) <= tol;
    findings.push(
      finding({
        check: "current_charges_sum",
        status: ok ? "no_discrepancy" : "verified_discrepancy",
        title: "Line items vs current bill amount",
        message: ok ? `The line items add up to the current bill amount${diff !== 0 ? ` (difference of ${money(Math.abs(diff))} is within rounding)` : ""}.` : `The line items add up to ${money(curSum as number)}, but the bill states ${money(stated)}: a difference of ${money(Math.abs(diff))}.`,
        steps,
        expected: curSum,
        stated,
        difference: diff,
        fields: ["charges", "statedCurrentCharges"],
      }),
    );
  }

  /* 2. Does the total payable match current charges plus previous dues? */
  if (!hasCharges || bill.statedTotalPayable === null || bill.statedTotalPayable === undefined) {
    findings.push(
      finding({
        check: "payable_total",
        status: "missing_information",
        title: "Total payable",
        message: !hasCharges ? "No charge lines were entered, so the total payable cannot be checked." : "The final payable amount is missing, so it cannot be compared with the components.",
        steps: [],
        fields: ["statedTotalPayable"],
      }),
    );
  } else {
    // Prefer the stated current charges as the base when line items are incomplete but the stated figure exists.
    const stated = bill.statedTotalPayable;
    const expected = payableSum as number;
    const diff = r2(stated - expected);
    const ok = Math.abs(diff) <= tol;
    findings.push(
      finding({
        check: "payable_total",
        status: ok ? "no_discrepancy" : "verified_discrepancy",
        title: "Total payable",
        message: ok ? "Current charges plus previous dues match the total payable." : `Current charges (${money(curSum as number)}) plus previous dues (${money(dues)}) equal ${money(expected)}, but the bill asks for ${money(stated)}: a difference of ${money(Math.abs(diff))}.`,
        steps: [`Current charges = ${money(curSum as number)}`, `Previous dues = ${money(dues)}`, `Expected payable = ${money(expected)}`, `Total payable on the bill = ${money(stated)}`, `Difference = ${money(diff)} (rounding tolerance ${money(tol)})`],
        expected,
        stated,
        difference: diff,
        fields: ["charges", "statedTotalPayable"],
      }),
    );
  }

  /* 3. Meter readings vs billed units */
  const reading = unitsFromReadings(bill);
  if (reading.units === null || bill.unitsConsumed === null || bill.unitsConsumed === undefined) {
    findings.push(
      finding({
        check: "meter_consumption",
        status: "missing_information",
        title: "Meter readings vs units billed",
        message: reading.units === null ? "Previous or current meter reading is missing, so consumption cannot be recomputed from the meter." : "The billed units are missing, so they cannot be compared with the meter readings.",
        steps: [],
        fields: ["previousReading", "currentReading", "unitsConsumed"],
      }),
    );
  } else {
    const mf = bill.multiplier ?? 1;
    const diff = r2(bill.unitsConsumed - reading.units);
    const relTol = Math.max(0.5, reading.units * 0.005);
    const steps = reading.rolledOver
      ? [`Current reading ${bill.currentReading} is below previous reading ${bill.previousReading}, which is consistent with the meter rolling over after ${bill.meterDigits ?? String(Math.trunc(bill.previousReading as number)).length} digits.`, `Units = (10^digits − previous + current) × multiplier ${mf} = ${reading.units} ${unitName}`]
      : [`Units = (${bill.currentReading} − ${bill.previousReading}) × multiplier ${mf} = ${reading.units} ${unitName}`];
    steps.push(`Units billed = ${bill.unitsConsumed} ${unitName}`, `Difference = ${diff} ${unitName}`);
    if (Math.abs(diff) <= relTol) {
      findings.push(finding({ check: "meter_consumption", status: "no_discrepancy", title: "Meter readings vs units billed", message: reading.rolledOver ? "The billed units match the readings once a meter roll-over is allowed for." : "The billed units match the meter readings.", steps, expected: reading.units, stated: bill.unitsConsumed, difference: diff, fields: ["previousReading", "currentReading", "unitsConsumed"] }));
    } else if (reading.rolledOver) {
      findings.push(finding({ check: "meter_consumption", status: "potential_anomaly", title: "Meter readings vs units billed", message: "The current reading is lower than the previous one and the billed units do not match a meter roll-over either. This can happen after a meter replacement or a misread, so it is worth asking the provider.", steps, expected: reading.units, stated: bill.unitsConsumed, difference: diff, fields: ["previousReading", "currentReading", "unitsConsumed"] }));
    } else {
      findings.push(finding({ check: "meter_consumption", status: "verified_discrepancy", title: "Meter readings vs units billed", message: `The readings give ${reading.units} ${unitName}, but the bill charges for ${bill.unitsConsumed} ${unitName} (a difference of ${Math.abs(diff)} ${unitName}). Billed units can legitimately differ for estimated readings or adjustments, so check the bill's remarks.`, steps, expected: reading.units, stated: bill.unitsConsumed, difference: diff, fields: ["previousReading", "currentReading", "unitsConsumed"] }));
    }
  }

  /* 4. Units × rate on each line that prints both */
  const rated = bill.charges.filter((c) => c.quantity != null && c.rate != null && c.rateUnit !== "%");
  if (rated.length === 0) {
    findings.push(finding({ check: "unit_rates", status: "missing_information", title: "Units × rate on each line", message: "No charge line shows both a quantity and a rate, so rate arithmetic cannot be checked from the bill alone.", steps: [], fields: ["charges"] }));
  } else {
    const bad: Finding[] = [];
    const steps: string[] = [];
    for (const c of rated) {
      const expected = r2((c.quantity as number) * (c.rate as number));
      const diff = r2(c.amount - expected);
      steps.push(`${c.label}: ${c.quantity} × ${c.rate} = ${money(expected)}; bill shows ${money(c.amount)}`);
      if (Math.abs(diff) > tol) bad.push(finding({ id: `unit_rates:${c.id}`, check: "unit_rates", status: "verified_discrepancy", title: `Rate arithmetic: ${c.label}`, message: `${c.quantity} × ${c.rate} = ${money(expected)}, but the bill shows ${money(c.amount)} (difference ${money(Math.abs(diff))}).`, steps: [`${c.quantity} × ${c.rate} = ${money(expected)}`, `Amount on the bill = ${money(c.amount)}`], expected, stated: c.amount, difference: diff, fields: ["charges"] }));
    }
    if (bad.length) findings.push(...bad);
    else findings.push(finding({ check: "unit_rates", status: "no_discrepancy", title: "Units × rate on each line", message: `All ${rated.length} line${rated.length === 1 ? "" : "s"} with a quantity and rate multiply out correctly.`, steps, fields: ["charges"] }));
  }

  /* 4b. Slab quantities should add up to the billed units */
  const energyLines = bill.charges.filter((c) => c.category === "energy" && c.quantity != null && c.rateUnit !== "%");
  if (energyLines.length >= 2 && bill.unitsConsumed != null) {
    const q = sum(energyLines.map((c) => c.quantity as number));
    const diff = r2(q - bill.unitsConsumed);
    const ok = Math.abs(diff) <= Math.max(0.5, bill.unitsConsumed * 0.005);
    findings.push(finding({ check: "slab_quantities", status: ok ? "no_discrepancy" : "verified_discrepancy", title: "Slab units vs units billed", message: ok ? "The units charged across the energy slabs add up to the units billed." : `The energy lines charge for ${q} ${unitName} in total, but ${bill.unitsConsumed} ${unitName} were billed.`, steps: [`Slab units: ${energyLines.map((c) => c.quantity).join(" + ")} = ${q}`, `Units billed = ${bill.unitsConsumed}`, `Difference = ${diff}`], expected: bill.unitsConsumed, stated: q, difference: diff, fields: ["charges", "unitsConsumed"] }));
  }

  /* 5. Percentage lines (taxes and duties) should match their printed base */
  const pctLines = bill.charges.filter((c) => c.rateUnit === "%" && c.rate != null && (c.category === "tax" || c.category === "duty"));
  if (pctLines.length) {
    const energyAndFixed = sum(bill.charges.filter((c) => c.category === "energy" || c.category === "fixed").map((c) => c.amount));
    const energyOnly = sum(bill.charges.filter((c) => c.category === "energy").map((c) => c.amount));
    for (const c of pctLines) {
      const onBoth = r2((energyAndFixed * (c.rate as number)) / 100);
      const onEnergy = r2((energyOnly * (c.rate as number)) / 100);
      const matches = [onBoth, onEnergy].some((x) => Math.abs(x - c.amount) <= tol);
      if (matches) {
        findings.push(finding({ id: `percent:${c.id}`, check: "percent_lines", status: "no_discrepancy", title: `${c.label} at ${c.rate}%`, message: "This percentage charge matches its rate applied to the energy (or energy plus fixed) charges.", steps: [`${c.rate}% of energy and fixed ${money(energyAndFixed)} = ${money(onBoth)}`, `${c.rate}% of energy ${money(energyOnly)} = ${money(onEnergy)}`, `Amount on the bill = ${money(c.amount)}`], expected: onBoth, stated: c.amount, difference: r2(c.amount - onBoth), fields: ["charges"] }));
      } else {
        findings.push(finding({ id: `percent:${c.id}`, check: "percent_lines", status: "potential_anomaly", title: `${c.label} at ${c.rate}%`, message: `The bill shows ${money(c.amount)} at ${c.rate}%. BillSage could not reproduce it from the energy or fixed charges alone (${money(onEnergy)} or ${money(onBoth)}). The base can include other items, so check how the provider defines it.`, steps: [`${c.rate}% of energy and fixed ${money(energyAndFixed)} = ${money(onBoth)}`, `${c.rate}% of energy ${money(energyOnly)} = ${money(onEnergy)}`, `Amount on the bill = ${money(c.amount)}`], expected: onBoth, stated: c.amount, difference: r2(c.amount - onBoth), fields: ["charges"] }));
      }
    }
  }

  /* 6. Dates and billing period */
  const dateIssues: string[] = [];
  if (isValidIsoDate(bill.periodStart) && isValidIsoDate(bill.periodEnd)) {
    const days = daysInclusive(bill.periodStart, bill.periodEnd);
    if (days <= 0) dateIssues.push("The billing period ends before it starts.");
    else if (days < 20 || days > 40) dateIssues.push(`The billing period is ${days} days long, which is unusual for a monthly or bi-monthly bill.`);
  }
  if (isValidIsoDate(bill.issueDate) && isValidIsoDate(bill.dueDate) && toDate(bill.dueDate) < toDate(bill.issueDate)) dateIssues.push("The due date is before the issue date.");
  if (isValidIsoDate(bill.periodEnd) && isValidIsoDate(bill.issueDate) && toDate(bill.issueDate) < toDate(bill.periodEnd)) dateIssues.push("The bill was issued before the billing period ended, so the reading may be estimated.");
  if (dateIssues.length) findings.push(finding({ check: "dates", status: "potential_anomaly", title: "Dates and billing period", message: dateIssues.join(" "), steps: dateIssues, fields: ["periodStart", "periodEnd", "issueDate", "dueDate"] }));
  else if (!isValidIsoDate(bill.periodStart) || !isValidIsoDate(bill.periodEnd)) findings.push(finding({ check: "dates", status: "missing_information", title: "Dates and billing period", message: "The billing period start or end date is missing, so the length of the period cannot be checked and daily averages cannot be calculated.", steps: [], fields: ["periodStart", "periodEnd"] }));
  else findings.push(finding({ check: "dates", status: "no_discrepancy", title: "Dates and billing period", message: "The billing period and dates are consistent.", steps: [`Billing period: ${daysInclusive(bill.periodStart, bill.periodEnd)} days`], fields: ["periodStart", "periodEnd"] }));

  /* 7. Duplicate lines */
  const seen = new Map<string, number>();
  for (const c of bill.charges) {
    const key = `${c.label.trim().toLowerCase()}|${c.amount}`;
    seen.set(key, (seen.get(key) ?? 0) + 1);
  }
  const dup = [...seen.entries()].filter(([, n]) => n > 1);
  if (dup.length) findings.push(finding({ check: "duplicates", status: "potential_anomaly", title: "Repeated charge lines", message: `${dup.length} charge line${dup.length === 1 ? " appears" : "s appear"} more than once with the same label and amount. This can be genuine (for example one per billing slab) or a data entry or extraction repeat.`, steps: dup.map(([k, n]) => `${k.split("|")[0]} (${money(Number(k.split("|")[1]))}) × ${n}`), fields: ["charges"] }));

  /* 8. Tariff recomputation (always labelled as unverified) */
  if (opts.tariff) {
    const t = opts.tariff;
    if (bill.unitsConsumed === null || bill.unitsConsumed === undefined) {
      findings.push(finding({ check: "tariff", status: "missing_information", title: `Tariff check: ${t.name}`, message: "Units consumed are missing, so the bill cannot be recomputed from the tariff.", steps: [], fields: ["unitsConsumed"] }));
    } else {
      const calc = computeTariff(t, { units: bill.unitsConsumed, sanctionedLoadKw: bill.sanctionedLoadKw });
      const billedEnergy = sum(bill.charges.filter((c) => c.category === "energy").map((c) => c.amount));
      const billedFixed = sum(bill.charges.filter((c) => c.category === "fixed").map((c) => c.amount));
      const billedComparable = sum(bill.charges.filter((c) => (CURRENT_CATEGORIES as readonly string[]).includes(c.category) && c.category !== "late_fee" && c.category !== "adjustment").map((c) => c.amount));
      const comparableExpected = sum(calc.lines.filter((l) => l.category !== "adjustment").map((l) => l.amount));
      const provenance = t.source.kind === "official" ? `official tariff${t.source.effectiveFrom ? ` effective ${t.source.effectiveFrom}` : ""}` : "a tariff configured by you";
      const tolT = Math.max(tol, 0.005 * comparableExpected);
      const compare = (label: string, expected: number, billed: number, tolerance: number, fieldNote: string): Finding => {
        const diff = r2(billed - expected);
        const ok = Math.abs(diff) <= tolerance;
        return finding({
          id: `tariff:${label}`,
          check: "tariff",
          status: ok ? "no_discrepancy" : "unverified_tariff_discrepancy",
          title: `Tariff check: ${label}`,
          message: ok ? `${label} matches ${provenance}.` : `Using ${provenance}, ${label.toLowerCase()} would be ${money(expected)}, but the bill shows ${money(billed)} (difference ${money(Math.abs(diff))}). This is unverified: the tariff may be out of date, may not apply to your category, or may omit riders and adjustments that appear on the bill.`,
          steps: [...calc.lines.filter((l) => (label === "Energy charges" ? l.category === "energy" : label === "Fixed charges" ? l.category === "fixed" : l.category !== "adjustment")).map((l) => `${l.label}: ${l.formula}`), `Expected ${label.toLowerCase()} = ${money(expected)}`, `Billed ${label.toLowerCase()} = ${money(billed)}`, `Difference = ${money(diff)}`, fieldNote],
          expected,
          stated: billed,
          difference: diff,
          fields: ["unitsConsumed", "charges"],
        });
      };
      for (const w of calc.warnings) findings.push(finding({ id: `tariff:warn:${w.slice(0, 20)}`, check: "tariff", status: "missing_information", title: `Tariff check: ${t.name}`, message: w, steps: [], fields: ["sanctionedLoadKw"] }));
      if (billedEnergy !== 0 || bill.charges.some((c) => c.category === "energy")) findings.push(compare("Energy charges", calc.energy, billedEnergy, Math.max(tol, 0.005 * calc.energy), `Tolerance ${money(Math.max(tol, 0.005 * calc.energy))}`));
      if (t.fixedCharge && calc.fixed > 0) findings.push(compare("Fixed charges", calc.fixed, billedFixed, tol, `Tolerance ${money(tol)}`));
      findings.push(compare("Total of energy, fixed, taxes, duties and subsidies", comparableExpected, billedComparable, tolT, `Tolerance ${money(tolT)}`));
    }
  }

  const counts = Object.fromEntries(FINDING_STATUSES.map((s) => [s, 0])) as Record<FindingStatus, number>;
  for (const f of findings) counts[f.status]++;

  let headline: string;
  if (counts.verified_discrepancy > 0) headline = `${counts.verified_discrepancy} mathematical discrepanc${counts.verified_discrepancy === 1 ? "y" : "ies"} found in the bill's own figures.`;
  else if (counts.unverified_tariff_discrepancy > 0 || counts.potential_anomaly > 0) headline = "No arithmetic errors found. Some items deserve a closer look.";
  else if (counts.no_discrepancy > 0 && counts.missing_information > 0) headline = "No discrepancy found in the checks that could be run. Some checks need more information.";
  else if (counts.no_discrepancy > 0) headline = "No discrepancy identified.";
  else headline = "Not enough information to run any check.";

  return { findings, counts, headline, computed: { currentChargesSum: curSum, payableSum, unitsFromReadings: reading.units } };
}

export { tariffCategoryTotal };
