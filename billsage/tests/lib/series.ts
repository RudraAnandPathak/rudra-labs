import { toPoints } from "../../lib/analytics";
import { addMonths, toIso, toDate, daysInMonth } from "../../lib/dates";
import type { HistoryPoint } from "../../lib/schema";

/** Monthly history for tests: one point per calendar month starting at startKey (YYYY-MM). */
export function monthly(startKey: string, units: (number | null)[], opts: { rate?: number; perDay?: boolean; utility?: HistoryPoint["utility"] } = {}) {
  const hp: HistoryPoint[] = [];
  units.forEach((u0, i) => {
    if (u0 === null) return;
    let u: number = u0;
    const key = addMonths(startKey, i);
    const last = daysInMonth(key);
    if (opts.perDay) u = u * last;
    hp.push({ id: `p-${key}`, utility: opts.utility ?? "electricity", periodStart: `${key}-01`, periodEnd: `${key}-${String(last).padStart(2, "0")}`, units: u, amount: opts.rate ? Math.round(u * opts.rate * 100) / 100 : null, source: "csv" });
  });
  return toPoints(hp);
}
void toIso; void toDate;
