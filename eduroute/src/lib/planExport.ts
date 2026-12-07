import { csvTable } from "./csv";
import type { CompareResult } from "./compare";
import type { DataIndex } from "./dataset";
import { progress, STATUS_LABEL, type Application } from "./planner";
import { LEVEL_LABEL } from "./types";

export const EXPORT_NOTE = "Exported from EduRoute. Deadlines and requirements come from the sources named in the app. Check each official page before you rely on a date.";
export function applicationsCsv(ix: DataIndex, apps: Application[]): string {
  const rows: (string | number | null)[][] = [["University", "Programme", "Level", "Status", "Deadline", "Items done", "Items total", "Notes"]];
  for (const a of apps) { const p = progress(a); rows.push([ix.universityById.get(a.universityId)?.name ?? a.universityId, a.programName, a.level ? LEVEL_LABEL[a.level] : "", STATUS_LABEL[a.status], a.deadline ?? "", p.done, p.total, a.notes]); }
  rows.push([], ["Note", EXPORT_NOTE]); return csvTable(rows);
}
export function checklistCsv(ix: DataIndex, a: Application): string {
  const rows: (string | number | null)[][] = [["Section", "Item", "Done", "Basis"]];
  for (const c of a.checklist) rows.push(["Document", c.label, c.done ? "yes" : "no", c.kind === "recorded" ? `From source ${c.sourceId ?? ""}` : c.kind === "typical" ? "Typical item: confirm with the university" : "Added by you"]);
  for (const t of a.tests) rows.push(["Test", t.date ? `${t.name} (${t.date})` : t.name, t.done ? "yes" : "no", "Added by you"]);
  for (const r of a.recommenders) rows.push(["Recommendation letter", r.name, r.status === "received" ? "yes" : "no", r.status.replace("_", " ")]);
  for (const f of a.fees) rows.push(["Fee", `${f.label}${f.amount !== null ? ` (${f.currency} ${f.amount})` : ""}`, f.paid ? "yes" : "no", "Added by you"]);
  rows.push([], ["University", ix.universityById.get(a.universityId)?.name ?? a.universityId], ["Note", EXPORT_NOTE]); return csvTable(rows);
}
export function comparisonCsv(ix: DataIndex, r: CompareResult): string {
  const names = r.universityIds.map((id) => ix.universityById.get(id)?.name ?? id);
  const rows: (string | number | null)[][] = [["Measure", ...names]];
  for (const row of r.rows) rows.push([row.label, ...row.cells.map((c) => c.text)]);
  rows.push([], ["Note", `${EXPORT_NOTE} "Information unavailable" means no verified record, not zero.`]); return csvTable(rows);
}
