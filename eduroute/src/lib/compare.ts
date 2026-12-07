import type { DataIndex } from "./dataset";
import { annualAmounts, money, tuitionRange } from "./format";
import { universityLevels } from "./search";
import { annualOptions, relevantTuition } from "./tuition";
import type { Level } from "./types";
import { LEVEL_LABEL, UNAVAILABLE } from "./types";

export const MAX_COMPARE = 4;
export interface CompareCell { text: string; missing: boolean; sourceId?: string; numeric?: number | null }
export interface CompareRow { key: string; label: string; cells: CompareCell[]; differs: boolean }
export interface CompareResult { universityIds: string[]; rows: CompareRow[]; tuitionChart: { id: string; name: string; currency: string; value: number }[]; tuitionNotCharted: { id: string; name: string; reason: string }[]; missingCount: number }

const cell = (text: string | null | undefined, sourceId?: string, numeric?: number | null): CompareCell =>
  text === null || text === undefined || text === "" ? { text: UNAVAILABLE, missing: true } : { text, missing: false, sourceId, numeric };

export function compareUniversities(ix: DataIndex, ids: string[], level: "" | Level = ""): CompareResult {
  const unis = ids.slice(0, MAX_COMPARE).map((id) => ix.universityById.get(id)).filter((u): u is NonNullable<typeof u> => !!u);
  const rows: CompareRow[] = [];
  const add = (key: string, label: string, f: (u: (typeof unis)[number]) => CompareCell) => {
    const cells = unis.map(f);
    const present = cells.filter((c) => !c.missing).map((c) => c.text);
    rows.push({ key, label, cells, differs: new Set(present).size > 1 || (present.length > 0 && present.length < cells.length) });
  };
  add("country", "Country", (u) => cell(u.country, u.baseSourceId));
  add("city", "City", (u) => cell(u.city, u.baseSourceId));
  add("type", "Public or private", (u) => cell(u.type ? (u.type === "public" ? "Public" : "Private") : null, u.baseSourceId));
  add("established", "Established", (u) => cell(u.established ? String(u.established) : null, u.baseSourceId));
  add("levels", "Levels with records", (u) => { const l = [...universityLevels(ix, u.id)]; return cell(l.length ? l.map((x) => LEVEL_LABEL[x]).join(", ") : null); });
  add("programs", "Programmes recorded", (u) => { const n = (ix.programsByUni.get(u.id) ?? []).filter((p) => !level || p.level === level).length; return cell(n ? String(n) : null, ix.programsByUni.get(u.id)?.[0]?.sourceId, n); });
  add("tuition", `Tuition for international students${level ? ` (${LEVEL_LABEL[level]})` : ""}`, (u) => {
    const t = (ix.tuitionByUni.get(u.id) ?? []).filter((x) => !x.studentGroup.includes("statutory") && !x.appliesFrom && (!level || x.level === "all" || x.level === level));
    if (!t.length) return cell(null);
    return cell(t.map((x) => `${x.level === "all" ? "" : LEVEL_LABEL[x.level] + ": "}${tuitionRange(x)}`).join("; "), t[0].sourceId);
  });
  add("english", "English-test minimums", (u) => {
    const r = (ix.requirementsByUni.get(u.id) ?? []).filter((x) => x.kind === "english_test" && (!level || x.level === "all" || x.level === level));
    return cell(r.length ? r.map((x) => `${x.test} ${x.minOverall}`).join(", ") : null, r[0]?.sourceId);
  });
  add("deadline", "Next dated deadline", (u) => {
    const d = (ix.deadlinesByUni.get(u.id) ?? []).filter((x) => x.kind === "application" && (!level || x.level === "all" || x.level === level));
    return cell(d.length ? d.map((x) => `${x.label}: ${x.dateText}`).slice(0, 2).join("; ") : null, d[0]?.sourceId);
  });
  add("scholarships", "Scholarships recorded", (u) => { const s = ix.scholarshipsByUni.get(u.id) ?? []; return cell(s.length ? s.map((x) => x.name).join("; ") : null, s[0]?.sourceId); });
  const factRow = (key: string, label: string, cats: string[]) => add(key, label, (u) => {
    const f = (ix.factsByUni.get(u.id) ?? []).filter((x) => !x.programId && cats.includes(x.category) && !x.description.startsWith("Information unavailable"));
    return cell(f.length ? f.slice(0, 2).map((x) => `${x.title}${x.academicYear ? ` (${x.academicYear})` : ""}: ${x.description}`).join(" | ") : null, f[0]?.sourceId);
  });
  add("duration", "Degree duration", (u) => { const d = (ix.programsByUni.get(u.id) ?? []).map((p) => ix.detailByProgram.get(p.id)).filter((x) => x?.duration); return cell(d.length ? [...new Set(d.map((x) => x!.duration))].join("; ") : null, d[0]?.sourceId); });
  factRow("india", "Indian qualification requirements", ["india"]);
  factRow("accommodation", "Accommodation", ["accommodation"]);
  factRow("research", "Research", ["research"]);
  add("living", "Living expenses", (u) => { const f = (ix.factsByUni.get(u.id) ?? []).find((x) => /^Living-cost estimate/.test(x.title) && !x.description.startsWith("Information unavailable")); return cell(f ? f.description : null, f?.sourceId); });
  add("website", "Website", (u) => cell(u.website, u.baseSourceId));
  // One bar per university and currency. Amounts in different currencies are never reduced to one number.
  const tuitionChart: CompareResult["tuitionChart"] = []; const tuitionNotCharted: CompareResult["tuitionNotCharted"] = [];
  for (const u of unis) {
    const { options, unusable } = annualOptions(relevantTuition(ix.tuitionByUni.get(u.id) ?? [], level));
    if (!options.length) { tuitionNotCharted.push({ id: u.id, name: u.name, reason: unusable.length ? "Tuition is recorded per programme or without an amount, so no annual figure can be charted." : "No tuition record." }); continue; }
    for (const cur of new Set(options.map((o) => o.currency))) tuitionChart.push({ id: u.id, name: u.name, currency: cur, value: Math.min(...options.filter((o) => o.currency === cur).map((o) => o.min)) });
  }
  return { universityIds: unis.map((u) => u.id), rows, tuitionChart, tuitionNotCharted, missingCount: rows.reduce((n, r) => n + r.cells.filter((c) => c.missing).length, 0) };
}
export { money };
