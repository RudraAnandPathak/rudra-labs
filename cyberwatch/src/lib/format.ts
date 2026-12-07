const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export type Precision = 'day' | 'month' | 'approx' | undefined;

/** "24 Nov 2026". Dates whose source only gives a month or a year are shown with that much and no more. */
export function fmtDate(d: string | null | undefined, precision: Precision = 'day'): string {
  if (!d) return 'not stated';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d);
  if (!m) return d;
  const [, y, mo, da] = m;
  if (precision === 'month') return `${MONTHS[+mo - 1]} ${y}`;
  if (precision === 'approx') return da === '01' && mo === '01' ? `${y} (year only)` : `${MONTHS[+mo - 1]} ${y} (date approximate)`;
  return `${+da} ${MONTHS[+mo - 1]} ${y}`;
}
export function fmtMonth(m: string): string {
  const x = /^(\d{4})-(\d{2})$/.exec(m);
  return x ? `${MONTHS[+x[2] - 1]} ${x[1]}` : m;
}
export function shortMonth(m: string): string {
  const x = /^(\d{4})-(\d{2})$/.exec(m);
  return x ? `${MONTHS[+x[2] - 1]} ’${x[1].slice(2)}` : m;
}
export const fmtInt = (n: number | null | undefined): string => (n == null ? '—' : n.toLocaleString('en-IN'));
export function fmtCompact(n: number): string {
  if (n >= 1e9) return `${(n / 1e9).toFixed(n >= 1e10 ? 0 : 1)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(n >= 1e4 ? 0 : 1)}K`;
  return String(n);
}
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b.slice(0, 10)) - Date.parse(a.slice(0, 10))) / 86400000);
}
export const todayIso = (): string => new Date().toISOString().slice(0, 10);

/** Age of a snapshot in whole days, so the page can say "3 days old" instead of implying it is live. */
export function ageDays(retrieved: string, now: string = todayIso()): number {
  return Math.max(0, daysBetween(retrieved, now));
}
export function plural(n: number, one: string, many = one + 's'): string {
  return `${fmtInt(n)} ${n === 1 ? one : many}`;
}
export function hostOf(url: string): string {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; }
}
export const CVE_RE = /\bCVE-\d{4}-\d{4,7}\b/gi;
export const isCveId = (s: string): boolean => /^CVE-\d{4}-\d{4,7}$/i.test(s.trim());
