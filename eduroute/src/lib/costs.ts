import { csvTable } from "./csv";
export interface CostInput {
  currency: string; tuitionPerYear: number; years: number; livingPerMonth: number; monthsPerYear: number;
  insurancePerYear: number; travelPerYear: number; otherPerYear: number; scholarshipPerYear: number;
}
export interface CostResult { perYear: { tuition: number; living: number; insurance: number; travel: number; other: number; gross: number; scholarship: number; net: number }; total: { gross: number; net: number }; years: number; currency: string; }
const n = (v: number) => (Number.isFinite(v) && v > 0 ? v : 0);
/** Straight arithmetic on figures the user enters. EduRoute applies no exchange rates and invents no living-cost defaults. */
export function estimateCost(i: CostInput): CostResult {
  const years = Math.max(0, Math.min(10, Math.round(n(i.years))));
  const tuition = n(i.tuitionPerYear), living = n(i.livingPerMonth) * Math.min(12, n(i.monthsPerYear));
  const insurance = n(i.insurancePerYear), travel = n(i.travelPerYear), other = n(i.otherPerYear);
  const gross = tuition + living + insurance + travel + other;
  const scholarship = Math.min(gross, n(i.scholarshipPerYear));
  const net = gross - scholarship;
  return { perYear: { tuition, living, insurance, travel, other, gross, scholarship, net }, total: { gross: gross * years, net: net * years }, years, currency: i.currency };
}

// ---------------------------------------------------------------------------------------------
// Cost plan (1.1). Itemised, multi-currency, never converts currencies.
// ---------------------------------------------------------------------------------------------
export type CostCategory = "tuition" | "accommodation" | "food" | "transport" | "insurance" | "visa" | "application_fees" | "other";
export const COST_CATEGORIES: CostCategory[] = ["tuition", "accommodation", "food", "transport", "insurance", "visa", "application_fees", "other"];
export const COST_CATEGORY_LABEL: Record<CostCategory, string> = { tuition: "Tuition", accommodation: "Accommodation", food: "Food", transport: "Transport", insurance: "Insurance", visa: "Visa", application_fees: "Application fees", other: "Other" };
export type CostSource = "official" | "government_estimate" | "third_party" | "user_entered";
export const COST_SOURCE_LABEL: Record<CostSource, string> = { official: "Official", government_estimate: "Government estimate", third_party: "Third-party", user_entered: "User-entered" };
/** per_month is multiplied by the months abroad per year; one_time is counted once for the whole degree. */
export type CostPeriod = "per_month" | "per_year" | "one_time";
export const COST_PERIOD_LABEL: Record<CostPeriod, string> = { per_month: "per month", per_year: "per year", one_time: "one time" };
export interface CostItem { id: string; category: CostCategory; label: string; amount: number; currency: string; period: CostPeriod; source: CostSource; note?: string }
export interface CostFunding { id: string; label: string; amount: number; currency: string; period: "per_year" | "one_time" }
export interface CurrencyPlan {
  currency: string;
  /** Recurring cost for one year, by category. */
  perYear: Record<CostCategory, number>; oneTime: Record<CostCategory, number>;
  perYearGross: number; oneTimeGross: number; totalGross: number;
  fundingPerYear: number; fundingOneTime: number; fundingTotal: number;
  /** Unfunded = totalGross. Funded = totalGross − funding (never below zero). */
  netPerYear: number; netTotal: number;
  /** Cost per source label, so the page can show how much of an estimate is official versus entered by the user. */
  bySource: Record<CostSource, number>;
}
export interface CostPlan { years: number; monthsPerYear: number; currencies: CurrencyPlan[]; warnings: string[]; ignored: string[] }
const zero = <T extends string>(keys: T[]) => Object.fromEntries(keys.map((k) => [k, 0])) as Record<T, number>;
const cur = (c: string) => c.trim().toUpperCase();
export const isCurrencyCode = (c: string) => /^[A-Z]{3}$/.test(cur(c));
export const COST_CAUTION = "These are estimates built from the figures listed, not quotes and not guarantees. Fees and living costs change, and EduRoute applies no exchange rates, so each currency is totalled separately.";

export function planCosts(items: CostItem[], funding: CostFunding[], opts: { years: number; monthsPerYear: number }): CostPlan {
  const years = Math.max(1, Math.min(10, Math.round(Number.isFinite(opts.years) ? opts.years : 1)));
  const monthsPerYear = Math.max(1, Math.min(12, Math.round(Number.isFinite(opts.monthsPerYear) ? opts.monthsPerYear : 12)));
  const map = new Map<string, CurrencyPlan>(); const ignored: string[] = []; const warnings: string[] = [];
  const get = (c: string) => { let p = map.get(c); if (!p) { p = { currency: c, perYear: zero(COST_CATEGORIES), oneTime: zero(COST_CATEGORIES), perYearGross: 0, oneTimeGross: 0, totalGross: 0, fundingPerYear: 0, fundingOneTime: 0, fundingTotal: 0, netPerYear: 0, netTotal: 0, bySource: zero(Object.keys(COST_SOURCE_LABEL) as CostSource[]) }; map.set(c, p); } return p; };
  for (const it of items) {
    const c = cur(it.currency);
    if (!(Number.isFinite(it.amount) && it.amount > 0)) continue; // blank rows are simply not part of the estimate
    if (!isCurrencyCode(c)) { ignored.push(`${it.label || COST_CATEGORY_LABEL[it.category]}: "${it.currency}" is not a three-letter currency code, so it was left out.`); continue; }
    const p = get(c);
    if (it.period === "one_time") { p.oneTime[it.category] += it.amount; p.bySource[it.source] += it.amount; }
    else { const annual = it.period === "per_month" ? it.amount * monthsPerYear : it.amount; p.perYear[it.category] += annual; p.bySource[it.source] += annual * years; }
  }
  for (const f of funding) {
    const c = cur(f.currency);
    if (!(Number.isFinite(f.amount) && f.amount > 0)) continue;
    if (!isCurrencyCode(c)) { ignored.push(`${f.label || "Funding"}: "${f.currency}" is not a three-letter currency code, so it was left out.`); continue; }
    if (!map.has(c)) { ignored.push(`${f.label || "Funding"} (${c}) was not applied: no costs are listed in ${c}, and EduRoute does not convert currencies.`); continue; }
    const p = map.get(c)!;
    if (f.period === "per_year") p.fundingPerYear += f.amount; else p.fundingOneTime += f.amount;
  }
  for (const p of map.values()) {
    p.perYearGross = COST_CATEGORIES.reduce((s, k) => s + p.perYear[k], 0);
    p.oneTimeGross = COST_CATEGORIES.reduce((s, k) => s + p.oneTime[k], 0);
    p.totalGross = p.perYearGross * years + p.oneTimeGross;
    p.fundingTotal = Math.min(p.totalGross, p.fundingPerYear * years + p.fundingOneTime);
    p.netTotal = p.totalGross - p.fundingTotal;
    p.netPerYear = Math.max(0, p.perYearGross - Math.min(p.perYearGross, p.fundingPerYear));
  }
  const currencies = [...map.values()].sort((a, b) => b.totalGross - a.totalGross);
  if (currencies.length > 1) warnings.push(`Costs are listed in ${currencies.length} currencies (${currencies.map((c) => c.currency).join(", ")}). They are totalled separately and never added together.`);
  return { years, monthsPerYear, currencies, warnings, ignored };
}
/** The same plan over several durations (one year, the full degree, a longer stay). */
export function planScenarios(items: CostItem[], funding: CostFunding[], monthsPerYear: number, durations: number[]): { years: number; plan: CostPlan }[] {
  return [...new Set(durations.map((d) => Math.max(1, Math.round(d))))].sort((a, b) => a - b).map((y) => ({ years: y, plan: planCosts(items, funding, { years: y, monthsPerYear }) }));
}
export function costPlanCsv(plan: CostPlan, items: CostItem[], funding: CostFunding[]): string {
  const rows: (string | number)[][] = [["Section", "Item", "Category", "Amount", "Currency", "Period", "Source"]];
  for (const i of items) if (i.amount > 0) rows.push(["Cost", i.label, COST_CATEGORY_LABEL[i.category], i.amount, cur(i.currency), COST_PERIOD_LABEL[i.period], COST_SOURCE_LABEL[i.source]]);
  for (const f of funding) if (f.amount > 0) rows.push(["Funding", f.label, "", f.amount, cur(f.currency), f.period === "per_year" ? "per year" : "one time", COST_SOURCE_LABEL.user_entered]);
  rows.push([]); rows.push(["Totals", `${plan.years} year(s), ${plan.monthsPerYear} months per year`, "", "", "", "", ""]);
  for (const c of plan.currencies) { rows.push(["Total", "Unfunded", "", c.totalGross, c.currency, "", ""]); rows.push(["Total", "Funded (after the funding entered)", "", c.netTotal, c.currency, "", ""]); }
  rows.push([]); rows.push(["Note", COST_CAUTION, "", "", "", "", ""]);
  return csvTable(rows);
}
