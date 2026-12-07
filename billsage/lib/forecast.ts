import type { Tariff } from "./schema";
import type { Point } from "./analytics";
import { addDays, addMonths, daysInclusive, daysInMonth, monthKey } from "./dates";
import { r2 } from "./money";
import { computeTariff } from "./tariff";

export type MethodName = "moving_average" | "trend" | "seasonal";
export const METHOD_LABEL: Record<MethodName, string> = { moving_average: "Moving average of recent bills", trend: "Linear trend", seasonal: "Seasonal pattern" };

export interface ForecastResult {
  status: "ok" | "insufficient_data";
  message: string;
  method?: MethodName;
  basis?: "daily" | "per_bill";
  periodDays?: number | null;
  targetPeriod?: { start: string | null; end: string | null; monthKey: string };
  units?: { low: number; mid: number; high: number };
  cost?: { low: number; mid: number; high: number; basis: "tariff" | "derived_from_bills" } | null;
  confidence?: "low" | "medium" | "high";
  backtest?: { method: MethodName; mae: number; mape: number | null; points: number }[];
  assumptions: string[];
}

interface Obs {
  y: number; // daily units, or units per bill
  month: number; // 1..12 of the period end
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const std = (xs: number[]) => {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1));
};
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

function predictMa(h: Obs[]): number {
  return mean(h.slice(-3).map((o) => o.y));
}
function predictTrend(h: Obs[]): number {
  const w = h.slice(-12);
  const n = w.length;
  const xm = (n - 1) / 2;
  const ym = mean(w.map((o) => o.y));
  const den = w.reduce((s, _, i) => s + (i - xm) ** 2, 0);
  const slope = den === 0 ? 0 : w.reduce((s, o, i) => s + (i - xm) * (o.y - ym), 0) / den;
  return Math.max(0, ym + slope * (n - xm)); // value at index n
}
/** Seasonal index per calendar month; needs at least one observation in all twelve months. */
function seasonalIndices(h: Obs[]): Map<number, number> | null {
  if (h.length < 12) return null;
  const byMonth = new Map<number, number[]>();
  for (const o of h) byMonth.set(o.month, [...(byMonth.get(o.month) ?? []), o.y]);
  if (byMonth.size < 12) return null;
  const overall = mean(h.map((o) => o.y));
  if (overall <= 0) return null;
  return new Map([...byMonth.entries()].map(([m, ys]) => [m, mean(ys) / overall]));
}
function predictSeasonal(h: Obs[], targetMonth: number): number | null {
  const idx = seasonalIndices(h);
  if (!idx) return null;
  const level = mean(h.slice(-3).map((o) => o.y / (idx.get(o.month) || 1)));
  return Math.max(0, level * (idx.get(targetMonth) ?? 1));
}

export interface ForecastOptions {
  tariff?: Tariff | null;
  sanctionedLoadKw?: number | null;
}

/** Forecast the next billing period. Everything here is arithmetic on the user's own bills. */
export function forecastNext(points: Point[], opts: ForecastOptions = {}): ForecastResult {
  const assumptions: string[] = ["This is an estimate based only on the bills you added. It is not a guaranteed amount."];
  if (points.length < 3) {
    return { status: "insufficient_data", message: `Forecasting needs at least 3 bills; you have ${points.length}. Add more bills or import a CSV.`, assumptions };
  }
  const allDays = points.every((p) => p.days !== null);
  const basis: "daily" | "per_bill" = allDays ? "daily" : "per_bill";
  if (!allDays) assumptions.push("Some entries have no billing period start date, so consumption is compared per bill and the next bill is assumed to cover a similar period.");
  const obs: Obs[] = points.map((p) => ({ y: basis === "daily" ? (p.daily as number) : p.units, month: Number(p.key.slice(5, 7)) }));
  const last = points[points.length - 1];
  let periodDays = basis === "daily" ? Math.round(median(points.map((p) => p.days as number))) : null;

  let targetStart: string | null = null;
  let targetEnd: string | null = null;
  let targetKey: string;
  if (basis === "daily") {
    targetStart = addDays(last.periodEnd, 1);
    targetEnd = addDays(last.periodEnd, periodDays as number);
    // Monthly or bi-monthly billing: the next period ends a whole number of months on, and has that period's real length.
    const med = periodDays as number;
    const months = Math.round(med / 30.44);
    if (months >= 1 && Math.abs(med - months * 30.44) <= 4) {
      const lastKey = last.periodEnd.slice(0, 7);
      const lastDay = Number(last.periodEnd.slice(8, 10));
      const tk = addMonths(lastKey, months);
      const day = lastDay === daysInMonth(lastKey) ? daysInMonth(tk) : Math.min(lastDay, daysInMonth(tk));
      targetEnd = `${tk}-${String(day).padStart(2, "0")}`;
      periodDays = daysInclusive(targetStart, targetEnd);
    }
    targetKey = monthKey(targetEnd);
  } else {
    const spacing = points.length > 1 ? Math.max(1, Math.round(median(points.slice(1).map((p, i) => (Number(p.key.slice(0, 4)) - Number(points[i].key.slice(0, 4))) * 12 + Number(p.key.slice(5, 7)) - Number(points[i].key.slice(5, 7)))))) : 1;
    targetKey = addMonths(last.key, spacing);
  }
  const targetMonth = Number(targetKey.slice(5, 7));

  // Candidate methods and a rolling one-step-ahead backtest to choose between them.
  const methods: { name: MethodName; predict: (h: Obs[], m: number) => number | null }[] = [
    { name: "moving_average", predict: (h) => predictMa(h) },
    { name: "trend", predict: (h) => (h.length >= 4 ? predictTrend(h) : null) },
    { name: "seasonal", predict: (h, m) => predictSeasonal(h, m) },
  ];
  const start = Math.max(3, obs.length - 6);
  const backtest: NonNullable<ForecastResult["backtest"]> = [];
  const residualsByMethod = new Map<MethodName, number[]>();
  for (const m of methods) {
    const errs: number[] = [];
    const rel: number[] = [];
    for (let t = start; t < obs.length; t++) {
      const pred = m.predict(obs.slice(0, t), obs[t].month);
      if (pred === null) continue;
      errs.push(obs[t].y - pred);
      if (obs[t].y > 0) rel.push(Math.abs(obs[t].y - pred) / obs[t].y);
    }
    residualsByMethod.set(m.name, errs);
    if (errs.length) backtest.push({ method: m.name, mae: mean(errs.map(Math.abs)), mape: rel.length ? mean(rel) * 100 : null, points: errs.length });
  }
  const available = methods.filter((m) => m.predict(obs, targetMonth) !== null);
  let chosen: MethodName = "moving_average";
  if (backtest.length) {
    const ranked = backtest.filter((b) => available.some((a) => a.name === b.method)).sort((a, b) => a.mae - b.mae || (a.method === "moving_average" ? -1 : 1));
    if (ranked.length) chosen = ranked[0].method;
  }
  const mid = (methods.find((m) => m.name === chosen) as (typeof methods)[number]).predict(obs, targetMonth) as number;
  const resid = residualsByMethod.get(chosen) ?? [];
  const sigma = Math.max(resid.length >= 3 ? std(resid) : mean(obs.slice(-6).map((o) => o.y)) * 0.15, mid * 0.05);
  const z = 1.28; // roughly an 80% range
  const lowY = Math.max(0, mid - z * sigma);
  const highY = mid + z * sigma;
  const mult = basis === "daily" ? (periodDays as number) : 1;
  const units = { low: r2(lowY * mult), mid: r2(mid * mult), high: r2(highY * mult) };

  assumptions.push(`Method used: ${METHOD_LABEL[chosen]}, chosen because it had the lowest error when replayed on your last ${backtest.find((b) => b.method === chosen)?.points ?? 0} bills.`);
  assumptions.push("The range is an approximate 80% range based on how far past estimates missed.");
  if (chosen === "seasonal") assumptions.push("Seasonal pattern uses one reading per calendar month so far, so it is only a rough guide to seasonality.");
  if (basis === "daily") assumptions.push(`The next billing period is assumed to be ${periodDays} days, following your billing cycle.`);

  // Cost
  let cost: ForecastResult["cost"] = null;
  if (opts.tariff) {
    const c = (u: number) => computeTariff(opts.tariff as Tariff, { units: u, sanctionedLoadKw: opts.sanctionedLoadKw }).total;
    cost = { low: r2(c(units.low)), mid: r2(c(units.mid)), high: r2(c(units.high)), basis: "tariff" };
    assumptions.push(`Cost uses the tariff "${opts.tariff.name}" (${opts.tariff.source.kind === "official" ? "official source" : "configured by you"}). Rates, riders and taxes can change before the bill is issued.`);
  } else {
    const recent = points.slice(-6).filter((p) => p.amount != null && p.units > 0);
    if (recent.length >= 2) {
      const rate = recent.reduce((s, p) => s + (p.amount as number), 0) / recent.reduce((s, p) => s + p.units, 0);
      cost = { low: r2(units.low * rate), mid: r2(units.mid * rate), high: r2(units.high * rate), basis: "derived_from_bills" };
      assumptions.push(`No tariff is configured, so cost uses your recent average of ${r2(rate)} per unit (total charges divided by units). Fixed charges make this less accurate when consumption changes a lot.`);
    } else assumptions.push("No tariff is configured and there are too few bills with amounts, so a cost estimate is not available.");
  }

  // Confidence
  const sel = backtest.find((b) => b.method === chosen);
  const cv = std(obs.map((o) => o.y)) / (mean(obs.map((o) => o.y)) || 1);
  let confidence: "low" | "medium" | "high" = "low";
  if (obs.length >= 12 && sel && sel.mape !== null && sel.mape < 10) confidence = "high";
  else if (obs.length >= 6 && sel && sel.mape !== null && sel.mape < 20) confidence = "medium";
  if (cv > 0.5 && confidence === "high") confidence = "medium";
  if (obs.length < 6) assumptions.push("With fewer than 6 bills, confidence is always low.");

  return { status: "ok", message: "Estimate for the next bill.", method: chosen, basis, periodDays, targetPeriod: { start: targetStart, end: targetEnd, monthKey: targetKey }, units, cost, confidence, backtest, assumptions };
}
