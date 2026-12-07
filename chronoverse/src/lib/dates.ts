import type { DateRange } from '../content/types';

/** Historical years: negative = BCE, positive = CE, no year 0. */
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const num = (n: number) => (n >= 100000 ? n.toLocaleString('en-GB') : String(n));

/** `ceSuffix=false` drops " CE" (for compact axis labels); BCE is always marked. */
export function fmtYear(y: number, ceSuffix = true): string {
  if (y <= -100000) {
    const a = Math.abs(y);
    return a >= 1e6 ? `${+(a / 1e6).toFixed(1)} million years ago` : `${num(a)} years ago`;
  }
  return y < 0 ? `${num(Math.abs(y))} BCE` : ceSuffix ? `${y} CE` : String(y);
}

const bare = (y: number) => (y <= -100000 ? fmtYear(y) : num(Math.abs(y)));
const era = (y: number) => (y <= -100000 ? '' : y < 0 ? ' BCE' : ' CE');

function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'], v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
}

export function mdLabel(md: string): string {
  const [m, d] = md.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]}`;
}

/** Today's month-day in the user's local time zone (MM-DD). */
export function todayMd(now = new Date()): string {
  return `${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function bound(y: number, md: string | undefined, approx: boolean, precision: DateRange['precision']): string {
  if (md) return `${mdLabel(md)} ${fmtYear(y)}`;
  if (precision === 'century') return `${approx ? 'c. ' : ''}${ordinal(Math.ceil(Math.abs(y) / 100))} century${era(y)}`;
  if (precision === 'millennium') return `${approx ? 'c. ' : ''}${ordinal(Math.ceil(Math.abs(y) / 1000))} millennium${era(y)}`;
  if (precision === 'decade') return `${approx ? 'c. ' : ''}${y}s${era(y)}`;
  return `${approx ? 'c. ' : ''}${fmtYear(y)}`;
}

export function fmtRange(r: DateRange): string {
  const aS = r.approx === true || r.approx === 'start';
  const aE = r.approx === true || r.approx === 'end';
  if (r.end === undefined || r.end === r.start) {
    const s = bound(r.start, r.md, aS, r.precision);
    return r.ongoing ? `${s} – present` : s;
  }
  const sameEra = (r.start < 0) === (r.end < 0) && r.start > -100000;
  if (sameEra && !r.md && !r.endMd && (r.precision ?? 'year') === 'year') {
    if (r.approx === true) return `c. ${bare(r.start)}–${bare(r.end)}${era(r.end)}`;
    if (!r.approx) return `${bare(r.start)}–${bare(r.end)}${era(r.end)}`;
  }
  return `${bound(r.start, r.md, aS, r.precision)} – ${bound(r.end, r.endMd, aE, r.precision)}`;
}

export function fmtLife(d?: { y: number; md?: string; approx?: boolean }): string {
  if (!d) return 'unknown';
  return d.md ? `${mdLabel(d.md)} ${fmtYear(d.y)}` : `${d.approx ? 'c. ' : ''}${fmtYear(d.y)}`;
}

export const isApprox = (r: DateRange) => !!r.approx || r.precision === 'century' || r.precision === 'millennium' || r.precision === 'decade';

/** Signed number of years from a to b, skipping the non-existent year 0. */
export function yearsBetween(a: number, b: number): number {
  const d = b - a;
  if (a < 0 && b > 0) return d - 1;
  if (a > 0 && b < 0) return d + 1;
  return d;
}

const CURRENT = () => new Date().getFullYear();
const endOf = (r: DateRange) => (r.ongoing ? CURRENT() : r.end ?? r.start);

export function overlap(a: DateRange, b: DateRange): [number, number] | null {
  const s = Math.max(a.start, b.start), e = Math.min(endOf(a), endOf(b));
  return s <= e ? [s, e] : null;
}

export const activeAt = (r: DateRange, year: number) => r.start <= year && year <= endOf(r);
