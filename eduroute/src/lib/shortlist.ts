import type { DataIndex } from "./dataset";
import { csvTable } from "./csv";
import type { Application } from "./planner";

export interface ShortlistRow {
  id: string; name: string; location: string; website: string | null; programmes: number; english: string[]; indiaFacts: { title: string; text: string; year: string | null }[];
  deadlines: { label: string; dateText: string; dateIso: string | null }[]; scholarships: { id: string; name: string }[];
  prep: { status: string; done: number; total: number } | null;
}
export function buildShortlist(ix: DataIndex, ids: string[], apps: Application[]): ShortlistRow[] {
  return ids.map((id) => ix.universityById.get(id)).filter((u): u is NonNullable<typeof u> => !!u).map((u) => {
    const app = apps.find((a) => a.universityId === u.id);
    return {
      id: u.id, name: u.name, location: [u.city, u.country].filter(Boolean).join(", "), website: u.website, programmes: (ix.programsByUni.get(u.id) ?? []).length,
      english: (ix.requirementsByUni.get(u.id) ?? []).filter((r) => r.kind === "english_test").map((r) => `${r.test} ${r.minOverall ?? ""}`.trim()),
      indiaFacts: (ix.factsByUni.get(u.id) ?? []).filter((f) => f.category === "india").map((f) => ({ title: f.title, text: f.description, year: f.academicYear })),
      deadlines: (ix.deadlinesByUni.get(u.id) ?? []).filter((d) => d.kind === "application").map((d) => ({ label: d.label, dateText: d.dateText, dateIso: d.dateIso })).sort((a, b) => (a.dateIso ?? "9").localeCompare(b.dateIso ?? "9")),
      scholarships: (ix.scholarshipsByUni.get(u.id) ?? []).map((s) => ({ id: s.id, name: s.name })),
      prep: app ? { status: app.status, done: app.checklist.filter((c) => c.done).length, total: app.checklist.length } : null,
    };
  });
}
export function shortlistCsv(rows: ShortlistRow[], today: string): string {
  const U = "Information unavailable";
  return csvTable([
    ["EduRoute shortlist export", today, "Dates are as recorded; confirm on each university's site."],
    ["University", "Location", "Website", "Programmes recorded", "English tests", "Indian qualification facts", "Application dates", "Scholarships", "Preparation"],
    ...rows.map((r) => [r.name, r.location, r.website ?? U, r.programmes || U, r.english.join("; ") || U, r.indiaFacts.map((f) => `${f.title}${f.year ? ` (${f.year})` : ""}`).join("; ") || U,
      r.deadlines.map((d) => `${d.label}: ${d.dateText}`).join("; ") || U, r.scholarships.map((s) => s.name).join("; ") || U, r.prep ? `${r.prep.status}, ${r.prep.done}/${r.prep.total} checklist items done` : "Not started"]),
  ]);
}
