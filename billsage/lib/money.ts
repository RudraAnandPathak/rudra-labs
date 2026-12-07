/** Money helpers. Amounts are rupees (or the bill's currency) with two decimals. */

export const DEFAULT_TOLERANCE = 1.0; // Indian bills are routinely rounded to the nearest rupee.

export function r2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function sum(values: number[]): number {
  // Sum in integer paise to avoid floating point drift.
  let paise = 0;
  for (const v of values) paise += Math.round(v * 100);
  return paise / 100;
}

export function formatMoney(n: number | null | undefined, currency = "INR"): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "Not available";
  const formatted = new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
  return formatted;
}

export function formatNumber(n: number | null | undefined, digits = 1): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "Not available";
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: digits }).format(n);
}

export function pct(n: number, digits = 1): string {
  return `${n >= 0 ? "+" : ""}${n.toFixed(digits)}%`;
}

/** Parse an amount printed on a bill: "₹1,234.50", "Rs. 1234", "(120.00)", "1,234.50 CR". Returns null if not a number. */
export function parseAmount(raw: string | number | null | undefined): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : null;
  let s = raw.trim();
  if (!s) return null;
  let negative = false;
  if (/^\(.*\)$/.test(s)) {
    negative = true;
    s = s.slice(1, -1);
  }
  if (/\bCR\b\.?$/i.test(s)) negative = !negative; // credit balances reduce the amount due
  s = s.replace(/(?:₹|rs\.?|inr)/gi, "").replace(/\b(?:CR|DR)\b\.?/gi, "").replace(/[,\s]/g, "");
  if (s.startsWith("-")) {
    negative = !negative;
    s = s.slice(1);
  }
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  const n = parseFloat(s);
  return negative ? -n : n;
}
