export interface IcsEvent { id: string; date: string; title: string; description?: string }
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const compact = (iso: string) => iso.replace(/-/g, "");
/** All-day events. Lines are folded at 75 characters as RFC 5545 requires. */
export function buildIcs(events: IcsEvent[], stamp = new Date()): string {
  const dt = stamp.toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const fold = (l: string) => (l.length <= 75 ? l : l.match(/.{1,74}/g)!.join("\r\n "));
  const out = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//EduRoute//Planner 1.1//EN", "CALSCALE:GREGORIAN"];
  for (const e of events) {
    const next = new Date(Date.UTC(+e.date.slice(0, 4), +e.date.slice(5, 7) - 1, +e.date.slice(8, 10) + 1)).toISOString().slice(0, 10);
    out.push("BEGIN:VEVENT", `UID:${e.id.replace(/[^A-Za-z0-9-]/g, "")}@eduroute.local`, `DTSTAMP:${dt}`, `DTSTART;VALUE=DATE:${compact(e.date)}`, `DTEND;VALUE=DATE:${compact(next)}`, `SUMMARY:${esc(e.title)}`);
    if (e.description) out.push(`DESCRIPTION:${esc(e.description)}`);
    out.push("END:VEVENT");
  }
  out.push("END:VCALENDAR");
  return out.map(fold).join("\r\n") + "\r\n";
}
