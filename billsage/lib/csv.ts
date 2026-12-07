import { HistoryPointSchema, UTILITIES, type HistoryPoint, type Utility } from "./schema";
import { isValidIsoDate, parseDateLoose } from "./dates";
import { parseAmount } from "./money";

export const MAX_CSV_ROWS = 2000;
export const MAX_CSV_BYTES = 1_000_000;

export interface CsvError {
  line: number;
  message: string;
}
export interface CsvResult {
  points: HistoryPoint[];
  errors: CsvError[];
  rowsRead: number;
}

const ALIASES: Record<string, string[]> = {
  utility: ["utility", "type", "service"],
  periodStart: ["period_start", "start", "from", "start_date", "billing_start", "period start"],
  periodEnd: ["period_end", "end", "to", "end_date", "billing_end", "date", "bill_date", "period end", "month"],
  units: ["units", "consumption", "usage", "kwh", "units_consumed"],
  amount: ["amount", "amount_inr", "bill_amount", "total", "cost", "charges", "current_charges"],
};

function detectDelimiter(headerLine: string): string {
  const counts = { ",": 0, ";": 0, "\t": 0 } as Record<string, number>;
  let inQuote = false;
  for (const ch of headerLine) {
    if (ch === '"') inQuote = !inQuote;
    else if (!inQuote && ch in counts) counts[ch]++;
  }
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
}

/** RFC 4180 style parser: quotes, escaped quotes and embedded newlines. */
export function parseCsvRows(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuote = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuote) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuote = false;
      } else field += ch;
    } else if (ch === '"') inQuote = true;
    else if (ch === delimiter) {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      rows.push(row);
      row = [];
    } else field += ch;
  }
  if (field.length || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

/** Month-only values such as 2025-03 or Mar 2025 are read as that month's last day. */
function parseCsvDate(raw: string): string | null {
  const s = raw.trim();
  const ym = /^(\d{4})-(\d{2})$/.exec(s);
  if (ym) {
    const last = new Date(Date.UTC(Number(ym[1]), Number(ym[2]), 0)).getUTCDate();
    const iso = `${ym[1]}-${ym[2]}-${String(last).padStart(2, "0")}`;
    return isValidIsoDate(iso) ? iso : null;
  }
  return parseDateLoose(s);
}

export function parseHistoryCsv(input: string, defaultUtility: Utility = "electricity"): CsvResult {
  const errors: CsvError[] = [];
  const points: HistoryPoint[] = [];
  if (input.length > MAX_CSV_BYTES) return { points, errors: [{ line: 0, message: `The file is larger than ${MAX_CSV_BYTES / 1000} KB.` }], rowsRead: 0 };
  const text = input.replace(/^﻿/, "");
  if (!text.trim()) return { points, errors: [{ line: 0, message: "The file is empty." }], rowsRead: 0 };
  const firstLine = text.split(/\r?\n/, 1)[0];
  const delimiter = detectDelimiter(firstLine);
  const rows = parseCsvRows(text, delimiter);
  const header = rows[0].map((h) => h.trim().toLowerCase().replace(/\s+/g, "_"));
  const col: Partial<Record<keyof typeof ALIASES, number>> = {};
  for (const key of Object.keys(ALIASES)) {
    const idx = header.findIndex((h) => ALIASES[key].map((a) => a.replace(/\s+/g, "_")).includes(h));
    if (idx >= 0) col[key] = idx;
  }
  if (col.periodEnd === undefined || col.units === undefined) {
    return { points, errors: [{ line: 1, message: "The header must include a period end (or date) column and a units column. Accepted names: period_end, date, units, consumption, kwh. Optional: utility, period_start, amount." }], rowsRead: 0 };
  }
  const dataRows = rows.slice(1);
  if (dataRows.length > MAX_CSV_ROWS) errors.push({ line: 0, message: `Only the first ${MAX_CSV_ROWS} rows were read.` });
  const seen = new Set<string>();
  dataRows.slice(0, MAX_CSV_ROWS).forEach((r, i) => {
    const line = i + 2;
    const get = (k: string) => (col[k as keyof typeof ALIASES] !== undefined ? (r[col[k as keyof typeof ALIASES] as number] ?? "").trim() : "");
    const utilityRaw = get("utility").toLowerCase();
    let utility: Utility = defaultUtility;
    if (utilityRaw) {
      const found = UTILITIES.find((u) => u === utilityRaw || (u === "electricity" && ["power", "electric"].includes(utilityRaw)));
      if (!found) return void errors.push({ line, message: `Unknown utility "${get("utility")}". Use electricity, water or gas.` });
      utility = found;
    }
    const periodEnd = parseCsvDate(get("periodEnd"));
    if (!periodEnd) return void errors.push({ line, message: `"${get("periodEnd")}" is not a valid date. Use YYYY-MM-DD or DD/MM/YYYY.` });
    const startRaw = get("periodStart");
    let periodStart: string | null = null;
    if (startRaw) {
      periodStart = parseDateLoose(startRaw);
      if (!periodStart) return void errors.push({ line, message: `"${startRaw}" is not a valid start date.` });
      if (periodStart > periodEnd) return void errors.push({ line, message: "The period start is after the period end." });
    }
    const units = parseAmount(get("units"));
    if (units === null || units < 0) return void errors.push({ line, message: `"${get("units")}" is not a valid number of units.` });
    const amountRaw = get("amount");
    const amount = amountRaw ? parseAmount(amountRaw) : null;
    if (amountRaw && amount === null) return void errors.push({ line, message: `"${amountRaw}" is not a valid amount.` });
    const key = `${utility}|${periodEnd}`;
    if (seen.has(key)) return void errors.push({ line, message: `A row for ${utility} ending ${periodEnd} already appeared earlier in the file.` });
    seen.add(key);
    const candidate = { id: `csv:${utility}:${periodEnd}`, utility, periodStart, periodEnd, units, amount, source: "csv" as const };
    const parsed = HistoryPointSchema.safeParse(candidate);
    if (!parsed.success) return void errors.push({ line, message: parsed.error.issues[0]?.message ?? "Invalid row." });
    points.push(parsed.data);
  });
  return { points, errors, rowsRead: Math.min(dataRows.length, MAX_CSV_ROWS) };
}

const csvCell = (v: string | number | null | undefined): string => {
  if (v === null || v === undefined) return "";
  const s = String(v);
  // Guard against spreadsheet formula injection in exported files.
  const safe = /^[=+\-@\t\r]/.test(s) && typeof v === "string" ? `'${s}` : s;
  return /[",\n\r;]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export function historyToCsv(points: HistoryPoint[]): string {
  const header = "utility,period_start,period_end,units,amount_inr,source";
  const rows = [...points].sort((a, b) => (a.periodEnd < b.periodEnd ? -1 : 1)).map((p) => [p.utility, p.periodStart ?? "", p.periodEnd, p.units, p.amount ?? "", p.source].map(csvCell).join(","));
  return [header, ...rows].join("\r\n") + "\r\n";
}

/** Header row only: BillSage never ships example consumption rows that could be mistaken for real history. */
export const CSV_TEMPLATE = "utility,period_start,period_end,units,amount\r\n";
