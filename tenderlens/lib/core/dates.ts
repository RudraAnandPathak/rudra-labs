export interface DateHit { date: string; time?: string; iso: string; raw: string; index: number }
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MON = String.raw`(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)`;
const TIME = String.raw`(?:\s*(?:,|at|@|-|–|upto|up to|by|before)?\s*(\d{1,2})\s*[:.]\s*(\d{2})\s*(?:hrs?\.?|hours|ist)?\s*(a\.?m\.?|p\.?m\.?)?|\s*(?:,|at|@|-|–|upto|up to|by|before)?\s*(\d{1,2})\s*(a\.?m\.?|p\.?m\.?))?`;

const valid = (y: number, m: number, d: number) => {
  if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1) return false;
  return d <= new Date(Date.UTC(y, m, 0)).getUTCDate();
};
const pad = (n: number) => String(n).padStart(2, "0");
function time(h?: string, mi?: string, ap?: string, h2?: string, ap2?: string): string | undefined {
  let hh: number, mm = 0; const a = (ap ?? ap2 ?? "").toLowerCase().replace(/\./g, "");
  if (h !== undefined && mi !== undefined) { hh = Number(h); mm = Number(mi); } else if (h2 !== undefined) hh = Number(h2); else return undefined;
  if (a === "pm" && hh < 12) hh += 12; if (a === "am" && hh === 12) hh = 0;
  if (hh > 23 || mm > 59) return undefined;
  return `${pad(hh)}:${pad(mm)}`;
}
function make(y: number, m: number, d: number, t: string | undefined, raw: string, index: number): DateHit | null {
  if (!valid(y, m, d)) return null;
  const date = `${y}-${pad(m)}-${pad(d)}`;
  return { date, time: t, iso: t ? `${date}T${t}` : date, raw: raw.trim(), index };
}

/**
 * Reads calendar dates written the way Indian tenders write them. Numeric dates are read day-first (dd/mm/yyyy), which is the
 * convention in Indian procurement documents. Anything that is not a real calendar date is ignored; nothing is guessed.
 */
export function parseDates(text: string): DateHit[] {
  const hits: DateHit[] = [];
  const taken: [number, number][] = [];
  const add = (h: DateHit | null, len: number) => { if (h && !taken.some(([a, b]) => h.index < b && h.index + len > a)) { hits.push(h); taken.push([h.index, h.index + len]); } };
  // 1. dd/mm/yyyy, dd-mm-yyyy, dd.mm.yyyy (+ optional time)
  for (const m of text.matchAll(new RegExp(String.raw`(?<![\d/.-])(\d{1,2})\s*[/.\-]\s*(\d{1,2})\s*[/.\-]\s*(\d{4})(?![\d])` + TIME, "gi")))
    add(make(+m[3], +m[2], +m[1], time(m[4], m[5], m[6], m[7], m[8]), m[0], m.index ?? 0), m[0].length);
  // 2. yyyy-mm-dd
  for (const m of text.matchAll(new RegExp(String.raw`(?<![\d])(\d{4})-(\d{2})-(\d{2})(?![\d])` + TIME, "gi")))
    add(make(+m[1], +m[2], +m[3], time(m[4], m[5], m[6], m[7], m[8]), m[0], m.index ?? 0), m[0].length);
  // 3. 15 January 2026, 15th Jan, 2026
  for (const m of text.matchAll(new RegExp(String.raw`(?<![\d])(\d{1,2})(?:st|nd|rd|th)?[\s\-]+(?:of\s+)?` + MON + String.raw`[\s,.\-]+(\d{4})` + TIME, "gi")))
    add(make(+m[3], MONTHS.indexOf(m[2].slice(0, 3).toLowerCase()) + 1, +m[1], time(m[4], m[5], m[6], m[7], m[8]), m[0], m.index ?? 0), m[0].length);
  // 4. January 15, 2026
  for (const m of text.matchAll(new RegExp(String.raw`\b` + MON + String.raw`\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})` + TIME, "gi")))
    add(make(+m[3], MONTHS.indexOf(m[1].slice(0, 3).toLowerCase()) + 1, +m[2], time(m[4], m[5], m[6], m[7], m[8]), m[0], m.index ?? 0), m[0].length);
  return hits.sort((a, b) => a.index - b.index);
}

/** Tender times are Indian Standard Time. A date with no time is treated as the end of that day. */
export const toMs = (iso: string) => Date.parse(iso.includes("T") ? `${iso}:00+05:30` : `${iso}T23:59:59+05:30`);

export type DeadlineState = "passed" | "today" | "urgent" | "soon" | "upcoming";
export interface DeadlineStatus { state: DeadlineState; msLeft: number; label: string }
export function deadlineStatus(iso: string, now = Date.now()): DeadlineStatus {
  const ms = toMs(iso) - now;
  const days = ms / 86_400_000;
  if (ms < 0) return { state: "passed", msLeft: ms, label: `Passed ${plural(Math.max(1, Math.ceil(-days)), "day")} ago` };
  if (days < 1) { const h = Math.floor(ms / 3_600_000); return { state: "today", msLeft: ms, label: h >= 1 ? `${h} h left` : `${Math.max(1, Math.floor(ms / 60_000))} min left` }; }
  const d = Math.floor(days);
  return { state: d <= 3 ? "urgent" : d <= 7 ? "soon" : "upcoming", msLeft: ms, label: `${plural(d, "day")} left` };
}
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

export const formatDate = (iso: string) => {
  const [d, t] = iso.split("T");
  const [y, m, day] = d.split("-").map(Number);
  return `${pad(day)} ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1]} ${y}${t ? `, ${t} IST` : ""}`;
};
