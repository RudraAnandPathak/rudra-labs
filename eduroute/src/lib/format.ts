import { UNAVAILABLE, type Tuition } from "./types";

export const unavailable = (v: unknown) => v === null || v === undefined || v === "";
export const orUnavailable = (v: string | number | null | undefined) => (unavailable(v) ? UNAVAILABLE : String(v));

export function money(amount: number, currency: string): string {
  try { return new Intl.NumberFormat("en", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount); }
  catch { return `${currency} ${amount.toLocaleString("en")}`; }
}
const PERIOD: Record<Tuition["period"], string> = { year: "year", semester: "semester", programme: "programme" };
export function tuitionRange(t: Pick<Tuition, "amountMin" | "amountMax" | "currency" | "period">): string {
  if (t.amountMin === null && t.amountMax === null) return UNAVAILABLE;
  const lo = t.amountMin ?? t.amountMax!, hi = t.amountMax ?? t.amountMin!;
  const body = lo === hi ? money(lo, t.currency) : `${money(lo, t.currency)} – ${money(hi, t.currency)}`;
  return `${body} per ${PERIOD[t.period]}`;
}
/** Annual amount for comparison. A semester is counted as half a year (stated in the UI). */
export function annualAmounts(t: Tuition): [number, number] | null {
  if (t.amountMin === null && t.amountMax === null) return null;
  const f = t.period === "year" ? 1 : t.period === "semester" ? 2 : null;
  if (f === null) return null;
  const lo = (t.amountMin ?? t.amountMax!) * f, hi = (t.amountMax ?? t.amountMin!) * f;
  return [lo, hi];
}
export function parseIso(d: string): Date { const [y, m, day] = d.split("-").map(Number); return new Date(Date.UTC(y, m - 1, day)); }
export function longDate(iso: string): string {
  return parseIso(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}
export function shortDate(iso: string): string {
  return parseIso(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}
export function todayIso(now: Date = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}
export function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((parseIso(toIso).getTime() - parseIso(fromIso).getTime()) / 86400000);
}
export function relativeDays(n: number): string {
  if (n === 0) return "today";
  if (n === 1) return "tomorrow";
  if (n === -1) return "yesterday";
  return n > 0 ? `in ${n} days` : `${-n} days ago`;
}
/** Age of a verification date, for the freshness indicator. */
export function freshness(verifiedOn: string, today: string = todayIso()): { days: number; label: string; level: "fresh" | "aging" | "stale" } {
  const days = Math.max(0, daysBetween(verifiedOn, today));
  const level = days <= 90 ? "fresh" : days <= 180 ? "aging" : "stale";
  const label = days === 0 ? "verified today" : days < 60 ? `verified ${days} days ago` : `verified ${Math.round(days / 30)} months ago`;
  return { days, label, level };
}
export function plural(n: number, one: string, many = one + "s") { return `${n} ${n === 1 ? one : many}`; }
export function normalize(s: string): string {
  return s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
}
