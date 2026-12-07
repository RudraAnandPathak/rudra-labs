/** Builds a CSV that is safe to open in a spreadsheet: cells that start with a formula character are neutralised (CSV injection). */
export function csvCell(v: string | number | null | undefined): string {
  let s = v === null || v === undefined ? "" : String(v);
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
export function buildCsv(columns: string[], rows: (string | number | null)[][]): string {
  const lines = [columns.map(csvCell).join(",")];
  for (const r of rows) lines.push(columns.map((_, i) => csvCell(r[i])).join(","));
  return "﻿" + lines.join("\r\n") + "\r\n"; // BOM so Excel shows Hindi correctly
}
