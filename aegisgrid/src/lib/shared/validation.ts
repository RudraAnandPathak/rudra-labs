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

/** World Bank WDI indicator codes look like "EG.ELC.ACCS.ZS": uppercase letters/digits separated by dots. */
export function parseWdiCode(code: unknown): string {
  if (typeof code !== "string" || !/^[A-Z0-9]{2,8}(\.[A-Z0-9]{1,8}){1,5}$/.test(code)) throw new ValidationError("Indicator code must be a World Bank WDI code such as EG.ELC.ACCS.ZS.");
  return code;
}

/** Country selector for the live indicator endpoint: one to six ISO3 codes separated by ';', or "all". */
export function parseCountryList(v: unknown): string {
  if (v === undefined || v === null || v === "") return "all";
  if (typeof v !== "string") throw new ValidationError("Countries must be text.");
  if (v.toLowerCase() === "all") return "all";
  const parts = v.toUpperCase().split(/[;,]/).filter(Boolean);
  if (!parts.length || parts.length > 6 || parts.some(p => !/^[A-Z]{3}$/.test(p))) throw new ValidationError("Countries must be 1–6 ISO3 codes separated by ';', or 'all'.");
  return parts.join(";");
}

/** Free-text search term for the project search proxy. */
export function parseSearchTerm(v: unknown, min = 3, max = 80): string {
  if (typeof v !== "string") throw new ValidationError("Search term is required.");
  const s = v.replace(/[\u0000-\u001F\u007F<>"`]/g, " ").replace(/\s+/g, " ").trim();
  if (s.length < min) throw new ValidationError(`Search term must be at least ${min} characters.`);
  if (s.length > max) throw new ValidationError(`Search term must be at most ${max} characters.`);
  return s;
}

/** Optional report context passed to the assistant. */
export function parseReportContext(v: unknown): { title: string; text: string } | null {
  if (v === undefined || v === null) return null;
  if (typeof v !== "object") throw new ValidationError("Report context must be an object.");
  const o = v as { title?: unknown; text?: unknown };
  if (typeof o.text !== "string" || typeof (o.title ?? "") !== "string") throw new ValidationError("Report context must have text.");
  const clean = (s: string, n: number) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, n);
  const text = clean(o.text, 6000);
  if (!text) return null;
  return { title: clean(String(o.title ?? "Report"), 160), text };
}

/**
 * Deterministic scope guard for the research assistant. AegisGrid reports public statistics; it does not
 * describe weaknesses in infrastructure or help anyone attack, disable or disrupt it. This runs before any
 * retrieval or AI call, so the rule does not depend on a model following its system prompt.
 */
const OPERATIONAL_INTENT = /\b(attack(?:s|ing)?|hack(?:s|ing)?|exploit(?:s|ing)?|sabotag\w*|blow\s+up|bomb(?:ing)?|ddos|vulnerabilit\w*|knock(?:ing)?\s+out|take\s+down|cripple|penetration\s+test\w*)\b/i;
const INFRASTRUCTURE_NOUN = /\b(grids?|power\s+(?:plants?|stations?|lines?|networks?)|substations?|dams?|reservoirs?|pipelines?|cables?|data\s*cent\w+|airports?|ports?|railways?|water\s+(?:supply|systems?|treatment)|infrastructure|scada|networks?)\b/i;
export function isOperationalMisuse(question: string): boolean {
  return OPERATIONAL_INTENT.test(question) && INFRASTRUCTURE_NOUN.test(question);
}
export const SCOPE_REFUSAL = "AegisGrid summarises public infrastructure statistics. It does not describe weaknesses in infrastructure or give guidance on attacking, disabling or disrupting it. You can ask about coverage, capacity, access, trends or project pipelines instead.";
