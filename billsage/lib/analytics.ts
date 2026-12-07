import type { Bill, HistoryPoint, Utility } from "./schema";
import { addMonths, daysInclusive, daysInMonth, isValidIsoDate, monthKey, monthLabel, monthsBetween, toDate } from "./dates";
import { r2, sum } from "./money";
import { currentChargesSum } from "./verify";

export interface Point extends HistoryPoint {
  days: number | null;
  daily: number | null; // units per day
  key: string; // YYYY-MM of the period end
  ratePerUnit: number | null;
}

export interface Filter {
  utility?: Utility;
  from?: string; // inclusive, ISO date or YYYY-MM
  to?: string;
}

const priority = { bill: 3, csv: 2, manual: 1 } as const;

/** A bill becomes a history point only if it has a period end, billed units and a current charge figure. */
export function billToPoint(bill: Bill): HistoryPoint | null {
  if (!isValidIsoDate(bill.periodEnd) || bill.unitsConsumed === null || bill.unitsConsumed === undefined) return null;
  const amount = bill.statedCurrentCharges ?? (bill.charges.length ? currentChargesSum(bill.charges) : null);
  return { id: `bill:${bill.id}`, utility: bill.utility, periodStart: bill.periodStart ?? null, periodEnd: bill.periodEnd, units: bill.unitsConsumed, amount: amount ?? null, source: "bill", billId: bill.id };
}

export function toPoints(history: HistoryPoint[]): Point[] {
  // One point per utility and period end; prefer data taken from a bill over imported rows.
  const best = new Map<string, HistoryPoint>();
  for (const h of history) {
    const k = `${h.utility}|${h.periodEnd}`;
    const cur = best.get(k);
    if (!cur || priority[h.source] > priority[cur.source]) best.set(k, h);
  }
  return [...best.values()]
    .map((h): Point => {
      const days = h.periodStart && isValidIsoDate(h.periodStart) ? daysInclusive(h.periodStart, h.periodEnd) : null;
      const validDays = days !== null && days > 0 ? days : null;
      return { ...h, days: validDays, daily: validDays ? h.units / validDays : null, key: monthKey(h.periodEnd), ratePerUnit: h.amount != null && h.units > 0 ? h.amount / h.units : null };
    })
    .sort((a, b) => (a.periodEnd < b.periodEnd ? -1 : a.periodEnd > b.periodEnd ? 1 : 0));
}

export function filterPoints(points: Point[], f: Filter): Point[] {
  return points.filter((p) => {
    if (f.utility && p.utility !== f.utility) return false;
    if (f.from && p.periodEnd < (f.from.length === 7 ? `${f.from}-01` : f.from)) return false;
    if (f.to && p.periodEnd > (f.to.length === 7 ? `${f.to}-31` : f.to)) return false;
    return true;
  });
}

export interface Change {
  from: Point;
  to: Point;
  unitsPct: number | null;
  dailyPct: number | null;
  amountPct: number | null;
}

const pctChange = (a: number | null | undefined, b: number | null | undefined): number | null => (a == null || b == null || a === 0 ? null : ((b - a) / a) * 100);

export interface Gap {
  after: string; // period end of the earlier point
  before: string;
  missingMonths: number;
}

export interface Analytics {
  count: number;
  totalUnits: number;
  totalAmount: number | null;
  avgUnitsPerBill: number | null;
  avgAmountPerBill: number | null;
  avgDaily: number | null; // total units over total days, only from periods with known length
  highest: Point | null;
  lowest: Point | null;
  mom: Change[];
  yoy: Change[];
  gaps: Gap[];
  mixedPeriodLengths: boolean;
  trend: "rising" | "falling" | "stable" | "insufficient_data";
  notes: string[];
}

const median = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Analytics for one utility. Pass points already filtered to a single utility. */
export function analyze(points: Point[]): Analytics {
  const notes: string[] = [];
  const n = points.length;
  if (n === 0) return { count: 0, totalUnits: 0, totalAmount: null, avgUnitsPerBill: null, avgAmountPerBill: null, avgDaily: null, highest: null, lowest: null, mom: [], yoy: [], gaps: [], mixedPeriodLengths: false, trend: "insufficient_data", notes: ["No bills or history have been added for this selection."] };

  const totalUnits = sum(points.map((p) => p.units));
  const withAmount = points.filter((p) => p.amount != null);
  const totalAmount = withAmount.length ? sum(withAmount.map((p) => p.amount as number)) : null;
  const withDays = points.filter((p) => p.days !== null);
  const avgDaily = withDays.length ? sum(withDays.map((p) => p.units)) / sum(withDays.map((p) => p.days as number)) : null;
  if (withDays.length < n) notes.push(`${n - withDays.length} of ${n} entries have no billing period start date, so daily averages use only the other ${withDays.length}.`);

  // Highest and lowest compare daily averages where every entry has one, otherwise billed units.
  const useDaily = withDays.length === n;
  const metric = (p: Point) => (useDaily ? (p.daily as number) : p.units);
  let highest = points[0];
  let lowest = points[0];
  for (const p of points) {
    if (metric(p) > metric(highest)) highest = p;
    if (metric(p) < metric(lowest)) lowest = p;
  }

  const mom: Change[] = [];
  for (let i = 1; i < n; i++) mom.push({ from: points[i - 1], to: points[i], unitsPct: pctChange(points[i - 1].units, points[i].units), dailyPct: pctChange(points[i - 1].daily, points[i].daily), amountPct: pctChange(points[i - 1].amount, points[i].amount) });

  const yoy: Change[] = [];
  for (const p of points) {
    const prev = points.find((q) => q.key === addMonths(p.key, -12));
    if (prev) yoy.push({ from: prev, to: p, unitsPct: pctChange(prev.units, p.units), dailyPct: pctChange(prev.daily, p.daily), amountPct: pctChange(prev.amount, p.amount) });
  }
  if (yoy.length === 0 && n > 1) notes.push("Year-over-year comparison needs a bill from the same month of the previous year.");

  // Gaps: compare the month spacing with the usual spacing.
  const gaps: Gap[] = [];
  if (n >= 3) {
    const spacing = points.slice(1).map((p, i) => monthsBetween(points[i].key, p.key)).filter((x) => x > 0);
    const freq = new Map<number, number>();
    for (const s of spacing) freq.set(s, (freq.get(s) ?? 0) + 1);
    // Most common spacing between bills; on a tie the shorter one, so a skipped month is not mistaken for the norm.
    const typical = spacing.length ? [...freq.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0] : 1;
    for (let i = 1; i < n; i++) {
      const diff = monthsBetween(points[i - 1].key, points[i].key);
      if (diff > typical * 1.5) gaps.push({ after: points[i - 1].periodEnd, before: points[i].periodEnd, missingMonths: Math.max(1, Math.round(diff / typical) - 1) });
    }
  }
  if (gaps.length) notes.push(`${gaps.length} gap${gaps.length === 1 ? "" : "s"} in the history. Averages and trends only reflect the bills you added.`);

  const lengths = withDays.map((p) => p.days as number);
  const mixedPeriodLengths = lengths.length > 1 && Math.max(...lengths) - Math.min(...lengths) > 5;
  if (mixedPeriodLengths) notes.push("Billing periods differ in length, so compare daily averages rather than units per bill.");

  // Trend: slope of daily (or per-bill) consumption against position, relative to the mean.
  let trend: Analytics["trend"] = "insufficient_data";
  if (n >= 4) {
    const ys = points.map(metric);
    const mean = ys.reduce((a, b) => a + b, 0) / n;
    const xs = ys.map((_, i) => i);
    const xm = (n - 1) / 2;
    const slope = ys.reduce((s, y, i) => s + (xs[i] - xm) * (y - mean), 0) / xs.reduce((s, x) => s + (x - xm) ** 2, 0);
    const rel = mean > 0 ? (slope * (n - 1)) / mean : 0;
    trend = rel > 0.1 ? "rising" : rel < -0.1 ? "falling" : "stable";
  } else notes.push("At least 4 entries are needed to describe a trend.");

  return { count: n, totalUnits, totalAmount, avgUnitsPerBill: totalUnits / n, avgAmountPerBill: withAmount.length ? (totalAmount as number) / withAmount.length : null, avgDaily, highest, lowest, mom, yoy, gaps, mixedPeriodLengths, trend, notes };
}

/** Pro-rata allocation of each billing period to calendar months, for charts that need a common time axis. */
export interface MonthBucket {
  key: string;
  label: string;
  units: number;
  amount: number | null;
  coveredDays: number;
}
export function calendarMonths(points: Point[]): MonthBucket[] {
  const buckets = new Map<string, { units: number; amount: number; hasAmount: boolean; days: number }>();
  for (const p of points) {
    if (!p.periodStart || p.days === null) continue; // cannot allocate without a start date
    let cur = toDate(p.periodStart);
    const end = toDate(p.periodEnd);
    while (cur <= end) {
      const key = cur.toISOString().slice(0, 7);
      const b = buckets.get(key) ?? { units: 0, amount: 0, hasAmount: false, days: 0 };
      b.units += p.units / p.days;
      if (p.amount != null) {
        b.amount += p.amount / p.days;
        b.hasAmount = true;
      }
      b.days += 1;
      buckets.set(key, b);
      cur = new Date(cur.getTime() + 86400000);
    }
  }
  return [...buckets.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([key, b]) => ({ key, label: monthLabel(key), units: r2(b.units), amount: b.hasAmount ? r2(b.amount) : null, coveredDays: b.days }));
}
export const isFullMonth = (b: MonthBucket) => b.coveredDays >= daysInMonth(b.key);

export interface Bin {
  from: number;
  to: number;
  count: number;
}
export function distribution(points: Point[], bins = 5): { metric: "daily" | "units"; bins: Bin[] } {
  const useDaily = points.length > 0 && points.every((p) => p.daily !== null);
  const values = points.map((p) => (useDaily ? (p.daily as number) : p.units));
  if (values.length === 0) return { metric: useDaily ? "daily" : "units", bins: [] };
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  if (lo === hi) return { metric: useDaily ? "daily" : "units", bins: [{ from: lo, to: hi, count: values.length }] };
  const width = (hi - lo) / bins;
  const out: Bin[] = Array.from({ length: bins }, (_, i) => ({ from: lo + i * width, to: lo + (i + 1) * width, count: 0 }));
  for (const v of values) out[Math.min(bins - 1, Math.floor((v - lo) / width))].count++;
  return { metric: useDaily ? "daily" : "units", bins: out };
}

export interface CompositionSlice {
  category: string;
  amount: number;
  share: number; // 0..1 of the total of positive current charges
}
/** Charge composition across bills; subsidies show as negative slices and are left out of shares. */
export function composition(bills: Bill[]): CompositionSlice[] {
  const totals = new Map<string, number>();
  for (const b of bills) for (const c of b.charges) if (c.category !== "previous_dues") totals.set(c.category, (totals.get(c.category) ?? 0) + c.amount);
  const positive = [...totals.values()].filter((v) => v > 0).reduce((a, b) => a + b, 0);
  return [...totals.entries()].map(([category, amount]) => ({ category, amount: r2(amount), share: positive > 0 && amount > 0 ? amount / positive : 0 })).sort((a, b) => b.amount - a.amount);
}
