/** Input validation shared by the UI and the Pages Functions. Every function either returns a
 * clean value or throws a ValidationError with a message safe to show users. */
export class ValidationError extends Error {
  constructor(message: string) { super(message); this.name = "ValidationError"; }
}

export function parseLatLon(lat: unknown, lon: unknown): { lat: number; lon: number } {
  const la = Number(lat), lo = Number(lon);
  if (lat === null || lat === undefined || lat === "" || !Number.isFinite(la)) throw new ValidationError("Latitude is missing or not a number.");
  if (lon === null || lon === undefined || lon === "" || !Number.isFinite(lo)) throw new ValidationError("Longitude is missing or not a number.");
  if (la < -90 || la > 90) throw new ValidationError("Latitude must be between -90 and 90.");
  if (lo < -180 || lo > 180) throw new ValidationError("Longitude must be between -180 and 180.");
  return { lat: Math.round(la * 1000) / 1000, lon: Math.round(lo * 1000) / 1000 };
}

/** Validates an ISO date (YYYY-MM-DD) and optional bounds. */
export function parseIsoDate(s: unknown, opts: { min?: string; max?: string; field?: string } = {}): string {
  const field = opts.field ?? "Date";
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new ValidationError(`${field} must use the format YYYY-MM-DD.`);
  const d = new Date(s + "T00:00:00Z");
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s) throw new ValidationError(`${field} is not a real calendar date.`);
  if (opts.min && s < opts.min) throw new ValidationError(`${field} is before the earliest available date (${opts.min}).`);
  if (opts.max && s > opts.max) throw new ValidationError(`${field} is after the latest available date (${opts.max}).`);
  return s;
}

export function parseYearRange(start: unknown, end: unknown, bounds: [number, number]): [number, number] {
  const s = Number(start), e = Number(end);
  if (!Number.isInteger(s) || !Number.isInteger(e)) throw new ValidationError("Years must be whole numbers.");
  if (s > e) throw new ValidationError("The start year must not be after the end year.");
  if (s < bounds[0] || e > bounds[1]) throw new ValidationError(`Available years are ${bounds[0]}–${bounds[1]}.`);
  return [s, e];
}

export function parseIso3(code: unknown): string {
  if (typeof code !== "string" || !/^[A-Z]{3}$/.test(code)) throw new ValidationError("Country code must be a 3-letter ISO code.");
  return code;
}

export function parseDays(v: unknown, max: number): number {
  const n = Number(v ?? 1);
  if (!Number.isInteger(n) || n < 1 || n > max) throw new ValidationError(`Day range must be a whole number between 1 and ${max}.`);
  return n;
}

export function cleanQuestion(q: unknown, maxLen = 600): string {
  if (typeof q !== "string") throw new ValidationError("Question must be text.");
  const s = q.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim();
  if (s.length < 3) throw new ValidationError("Please ask a longer question.");
  if (s.length > maxLen) throw new ValidationError(`Questions are limited to ${maxLen} characters.`);
  return s;
}

/** Today in UTC as YYYY-MM-DD. */
export function todayUtc(): string { return new Date().toISOString().slice(0, 10); }

export function addDays(iso: string, days: number): string {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
