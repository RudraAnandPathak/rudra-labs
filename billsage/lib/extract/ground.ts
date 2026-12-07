/** Deterministic checks that a value the AI returned really appears in the document text. */
import { isValidIsoDate, toDate } from "../dates";

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

export const squash = (s: string) => s.replace(/\s+/g, " ").toLowerCase().trim();

export function numberGrounded(text: string, n: number): boolean {
  const body = text.replace(/(?<=\d),(?=\d)/g, "");
  const abs = Math.abs(n);
  // Only forms that represent the same value exactly: 120, 120.0 and 120.00 for 120; 12.5 and 12.50 for 12.5.
  const forms = new Set<string>([abs.toFixed(2), String(abs)]);
  if (Math.abs(abs - Number(abs.toFixed(1))) < 1e-9) forms.add(abs.toFixed(1));
  if (Math.abs(abs - Math.round(abs)) < 1e-9) forms.add(abs.toFixed(0));
  for (const f of forms) {
    const re = new RegExp(`(?<![\\d.])${f.replace(".", "\\.")}(?!\\d|\\.\\d)`);
    if (re.test(body)) return true;
  }
  return false;
}

export function dateGrounded(text: string, iso: string): boolean {
  if (!isValidIsoDate(iso)) return false;
  const d = toDate(iso);
  const dd = d.getUTCDate();
  const mm = d.getUTCMonth() + 1;
  const yyyy = d.getUTCFullYear();
  const p2 = (n: number) => String(n).padStart(2, "0");
  const mon = MONTHS[mm - 1];
  const t = text.toLowerCase();
  const variants = [
    `${yyyy}-${p2(mm)}-${p2(dd)}`,
    ...["/", "-", ".", " "].flatMap((s) => [`${p2(dd)}${s}${p2(mm)}${s}${yyyy}`, `${dd}${s}${mm}${s}${yyyy}`, `${p2(dd)}${s}${p2(mm)}${s}${String(yyyy).slice(2)}`]),
  ];
  if (variants.some((v) => t.includes(v))) return true;
  const named = new RegExp(`(?<!\\d)0?${dd}(?:st|nd|rd|th)?[\\s\\-/,]*${mon}[a-z]*[\\s\\-/,]*(?:${yyyy}|${String(yyyy).slice(2)})(?!\\d)|${mon}[a-z]*[\\s\\-/,.]*0?${dd}(?:st|nd|rd|th)?[\\s,\\-/]*${yyyy}`);
  return named.test(t);
}

export function evidenceGrounded(text: string, evidence: string | null | undefined): boolean {
  if (!evidence) return false;
  const e = squash(evidence).replace(/[^\p{L}\p{N}. ]/gu, "");
  const t = squash(text).replace(/[^\p{L}\p{N}. ]/gu, "");
  return e.length >= 4 && t.includes(e);
}
