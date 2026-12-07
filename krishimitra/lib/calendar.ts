import type { Bi } from "./i18n";
import { InputError } from "./errors";
import { b } from "./i18n";
import { cropById } from "./data/crops";

export interface CalendarTask {
  id: string;
  date: string; // YYYY-MM-DD
  title: Bi;
  kind: "sowing" | "stage" | "irrigation" | "check" | "harvest";
  note?: Bi;
}
export interface CalendarPlan {
  cropId: string;
  cropName: Bi;
  sowingDate: string;
  durationDays: number;
  durationAssumed: boolean;
  harvestDate: string;
  tasks: CalendarTask[];
  label: Bi;
}
export class CalendarInputError extends InputError {}

const DAY = 86400000;
export function parseDate(s: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new CalendarInputError("Date must be in YYYY-MM-DD format.");
  const d = new Date(`${s}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s) throw new CalendarInputError("Not a valid calendar date.");
  return d;
}
export const fmtDate = (d: Date) => d.toISOString().slice(0, 10);
export const addDays = (d: Date, n: number) => new Date(d.getTime() + n * DAY);

export function generateCalendar(cropId: string, sowingDate: string, durationDays?: number | null): CalendarPlan {
  const crop = cropById(cropId);
  if (!crop) throw new CalendarInputError("Unknown crop.");
  const sow = parseDate(sowingDate);
  const assumed = durationDays == null;
  const dur = durationDays ?? Math.round((crop.durationDays[0] + crop.durationDays[1]) / 2);
  if (!Number.isInteger(dur) || dur < 20 || dur > 500) throw new CalendarInputError("Duration must be a whole number between 20 and 500 days.");
  const tasks: CalendarTask[] = [{ id: "sow", date: sowingDate, title: b(`Sow ${crop.name.en}`, `${crop.name.hi} की बुवाई`), kind: "sowing" }];
  crop.stages.forEach((s, i) => {
    if (s.from === 0) return;
    tasks.push({ id: `stage-${i}`, date: fmtDate(addDays(sow, Math.round(s.from * dur))), title: b(`Stage begins: ${s.name.en}`, `अवस्था शुरू: ${s.name.hi}`), kind: "stage", note: b("Approximate. Varieties and weather shift stage timing.", "अनुमानित। किस्म और मौसम से अवस्था का समय बदलता है।") });
  });
  crop.criticalIrrigation.forEach((c, i) => {
    tasks.push({ id: `irr-${i}`, date: fmtDate(addDays(sow, Math.round(c.at * dur))), title: b(`Check soil moisture: ${c.name.en}`, `मिट्टी की नमी जाँचें: ${c.name.hi}`), kind: "irrigation", note: b("Water shortage at this stage is known to hurt most. Use the Irrigation planner.", "इस अवस्था में पानी की कमी सबसे ज़्यादा नुकसान करती है। सिंचाई योजनाकार देखें।") });
  });
  for (let w = 7; w < dur - 7; w += 14) tasks.push({ id: `scout-${w}`, date: fmtDate(addDays(sow, w)), title: b("Walk the field and look for pests and disease", "खेत में घूमकर कीट और रोग देखें"), kind: "check" });
  const harvest = fmtDate(addDays(sow, dur));
  tasks.push({ id: "harvest", date: harvest, title: b(`Expected harvest: ${crop.name.en}`, `अनुमानित कटाई: ${crop.name.hi}`), kind: "harvest", note: b("Harvest when the crop is mature, not by the calendar alone.", "कटाई फसल पकने पर करें, केवल तारीख़ देखकर नहीं।") });
  tasks.sort((a, c) => a.date.localeCompare(c.date) || a.id.localeCompare(c.id));
  return {
    cropId, cropName: crop.name, sowingDate, durationDays: dur, durationAssumed: assumed, harvestDate: harvest, tasks,
    label: b(assumed ? `Dates assume a ${dur}-day crop (the middle of the general range ${crop.durationDays[0]} to ${crop.durationDays[1]} days). Your variety may be shorter or longer, so enter its duration for better dates.` : `Dates assume a ${dur}-day crop, as you entered.`, assumed ? `तारीख़ें ${dur} दिन की फसल मानकर हैं (सामान्य सीमा ${crop.durationDays[0]} से ${crop.durationDays[1]} दिन का मध्य)। आपकी किस्म कम या ज़्यादा हो सकती है, बेहतर तारीख़ों के लिए अवधि दर्ज करें।` : `तारीख़ें ${dur} दिन की फसल मानकर हैं, जैसा आपने दर्ज किया।`),
  };
}

export function weekKey(date: string): string {
  const d = parseDate(date);
  const day = (d.getUTCDay() + 6) % 7; // Monday = 0
  return fmtDate(addDays(d, -day));
}
export function groupByMonth(tasks: CalendarTask[]): Record<string, CalendarTask[]> {
  const out: Record<string, CalendarTask[]> = {};
  for (const t of tasks) (out[t.date.slice(0, 7)] ||= []).push(t);
  return out;
}
export function groupByWeek(tasks: CalendarTask[]): Record<string, CalendarTask[]> {
  const out: Record<string, CalendarTask[]> = {};
  for (const t of tasks) (out[weekKey(t.date)] ||= []).push(t);
  return out;
}

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
export function toIcs(plan: CalendarPlan, lang: "en" | "hi", done: Set<string> = new Set()): string {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//KrishiMitra//Farming Calendar//EN", "CALSCALE:GREGORIAN"];
  for (const t of plan.tasks) {
    const start = t.date.replace(/-/g, "");
    const end = fmtDate(addDays(parseDate(t.date), 1)).replace(/-/g, "");
    lines.push("BEGIN:VEVENT", `UID:${plan.cropId}-${plan.sowingDate}-${t.id}@krishimitra`, `DTSTAMP:${start}T000000Z`, `DTSTART;VALUE=DATE:${start}`, `DTEND;VALUE=DATE:${end}`, `SUMMARY:${esc((done.has(t.id) ? "[Done] " : "") + (t.title[lang] || t.title.en))}`);
    if (t.note) lines.push(`DESCRIPTION:${esc(t.note[lang] || t.note.en)}`);
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n") + "\r\n";
}
const csvCell = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
export function toCsv(plan: CalendarPlan, lang: "en" | "hi", done: Set<string> = new Set()): string {
  const rows = [["date", "task", "type", "note", "done"].join(",")];
  for (const t of plan.tasks) rows.push([t.date, t.title[lang] || t.title.en, t.kind, t.note ? t.note[lang] || t.note.en : "", done.has(t.id) ? "yes" : "no"].map(csvCell).join(","));
  return rows.join("\n") + "\n";
}
