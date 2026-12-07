import { z } from "zod";
import type { DataIndex } from "./dataset";
import { daysBetween, parseIso, todayIso } from "./format";
import type { Level, LevelOrAll, Scholarship } from "./types";

export const STATUSES = ["interested", "researching", "preparing", "ready", "submitted", "under_review", "accepted", "rejected", "waitlisted"] as const;
export type AppStatus = (typeof STATUSES)[number];
export const STATUS_LABEL: Record<AppStatus, string> = {
  interested: "Interested", researching: "Researching", preparing: "Preparing", ready: "Ready to apply", submitted: "Submitted",
  under_review: "Under review", accepted: "Accepted", rejected: "Rejected", waitlisted: "Waitlisted",
};
/** Position in the pipeline for progress bars. Outcomes share the final position. */
export const STATUS_STEP: Record<AppStatus, number> = { interested: 0, researching: 1, preparing: 2, ready: 3, submitted: 4, under_review: 5, accepted: 6, rejected: 6, waitlisted: 6 };
export const ACTIVE_STATUSES: AppStatus[] = ["interested", "researching", "preparing", "ready"];

const checklistItem = z.object({ id: z.string(), label: z.string(), done: z.boolean(), sourceId: z.string().nullable(), kind: z.enum(["recorded", "typical", "custom"]) });
const testItem = z.object({ id: z.string(), name: z.string(), date: z.string().nullable(), done: z.boolean() });
const recommender = z.object({ id: z.string(), name: z.string(), status: z.enum(["not_asked", "asked", "received"]) });
const feeItem = z.object({ id: z.string(), label: z.string(), amount: z.number().nullable(), currency: z.string(), paid: z.boolean() });
export const applicationSchema = z.object({
  id: z.string(), universityId: z.string(), programName: z.string(), level: z.enum(["bachelors", "masters", "doctoral"]).nullable(),
  status: z.enum(STATUSES), deadline: z.string().nullable(), deadlineSourceId: z.string().nullable(), notes: z.string(),
  checklist: z.array(checklistItem), tests: z.array(testItem), recommenders: z.array(recommender), fees: z.array(feeItem),
  createdAt: z.string(), updatedAt: z.string(),
});
export type Application = z.infer<typeof applicationSchema>;
export type ChecklistItem = z.infer<typeof checklistItem>;

export const uid = (p = "id") => `${p}-${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-3)}`;

const TYPICAL: Record<Level, string[]> = {
  bachelors: ["Passport or national ID", "Secondary school transcripts", "Predicted or final grades", "Personal statement or essays", "Reference or recommendation letters", "Proof of English proficiency (if required)", "Application fee payment"],
  masters: ["Passport or national ID", "Bachelor's degree transcripts", "Degree certificate or proof of expected graduation", "CV or résumé", "Statement of purpose", "Recommendation letters", "Proof of English proficiency (if required)", "Application fee payment"],
  doctoral: ["Passport or national ID", "Previous degree transcripts and certificates", "CV or résumé", "Research proposal or statement", "Recommendation letters", "Proof of English proficiency (if required)", "Application fee payment"],
};
/** Checklist = items sourced from records (tagged with the source) plus a typical list the user must confirm. */
export function generateChecklist(ix: DataIndex, universityId: string, level: Level | null): ChecklistItem[] {
  const out: ChecklistItem[] = [];
  const lvl: Level = level ?? "bachelors";
  const matches = (l: LevelOrAll) => l === "all" || !level || l === level;
  for (const r of ix.requirementsByUni.get(universityId) ?? []) {
    if (!matches(r.level)) continue;
    if (r.kind === "other" && r.requiredTests?.length) out.push({ id: uid("c"), label: `Admission test: ${r.requiredTests.join(" or ")} score report`, done: false, sourceId: r.sourceId, kind: "recorded" });
  }
  const eng = (ix.requirementsByUni.get(universityId) ?? []).filter((r) => r.kind === "english_test" && matches(r.level));
  if (eng.length) out.push({ id: uid("c"), label: `English test report (accepted here: ${[...new Set(eng.map((e) => e.test))].join(", ")})`, done: false, sourceId: eng[0].sourceId, kind: "recorded" });
  for (const d of ix.deadlinesByUni.get(universityId) ?? []) if (matches(d.level) && d.kind === "document") out.push({ id: uid("c"), label: `${d.label} (${d.dateText})`, done: false, sourceId: d.sourceId, kind: "recorded" });
  for (const label of TYPICAL[lvl]) if (!/English proficiency/.test(label) || !eng.length) out.push({ id: uid("c"), label, done: false, sourceId: null, kind: "typical" });
  return out;
}
export function newApplication(ix: DataIndex, universityId: string, level: Level | null = null, now = new Date().toISOString()): Application {
  const dl = pickDeadline(ix, universityId, level);
  return { id: uid("app"), universityId, programName: "", level, status: "interested", deadline: dl?.iso ?? null, deadlineSourceId: dl?.sourceId ?? null, notes: "",
    checklist: generateChecklist(ix, universityId, level), tests: [], recommenders: [], fees: [], createdAt: now, updatedAt: now };
}
/** The earliest upcoming dated application deadline from the records. */
export function pickDeadline(ix: DataIndex, universityId: string, level: Level | null, today = todayIso()): { iso: string; sourceId: string } | null {
  const list = (ix.deadlinesByUni.get(universityId) ?? []).filter((d) => d.kind === "application" && d.dateIso && (d.level === "all" || !level || d.level === level));
  const upcoming = list.filter((d) => d.dateIso! >= today).sort((a, b) => a.dateIso!.localeCompare(b.dateIso!));
  const d = upcoming[0];
  return d ? { iso: d.dateIso!, sourceId: d.sourceId } : null;
}
export function progress(a: Application): { done: number; total: number } {
  const items = [...a.checklist.map((c) => c.done), ...a.tests.map((t) => t.done), ...a.recommenders.map((r) => r.status === "received"), ...a.fees.map((f) => f.paid)];
  return { done: items.filter(Boolean).length, total: items.length };
}

export interface TimelineEvent { id: string; date: string; title: string; subtitle: string; kind: "deadline" | "test" | "record" | "scholarship"; applicationId?: string; universityId?: string; overdue: boolean; days: number; sourceId?: string | null; }
export function buildTimeline(ix: DataIndex, apps: Application[], today = todayIso(), tracked: Scholarship[] = []): TimelineEvent[] {
  const ev: TimelineEvent[] = [];
  const name = (id: string) => ix.universityById.get(id)?.name ?? id;
  const push = (e: Omit<TimelineEvent, "overdue" | "days">) => ev.push({ ...e, days: daysBetween(today, e.date), overdue: e.date < today });
  for (const a of apps) {
    const closed = a.status === "submitted" || a.status === "under_review" || a.status === "accepted" || a.status === "rejected" || a.status === "waitlisted";
    if (a.deadline && !closed) push({ id: `${a.id}-dl`, date: a.deadline, title: `${name(a.universityId)} application deadline`, subtitle: a.programName || "Application", kind: "deadline", applicationId: a.id, universityId: a.universityId, sourceId: a.deadlineSourceId });
    for (const t of a.tests) if (t.date && !t.done) push({ id: `${t.id}`, date: t.date, title: t.name, subtitle: `For ${name(a.universityId)}`, kind: "test", applicationId: a.id, universityId: a.universityId });
  }
  for (const s of tracked) if (s.deadlineIso) push({ id: `sch-${s.id}`, date: s.deadlineIso, title: `${s.name} deadline`, subtitle: s.provider, kind: "scholarship", sourceId: s.sourceId });
  const trackedUnis = new Set(apps.map((a) => a.universityId));
  for (const id of trackedUnis) for (const d of ix.deadlinesByUni.get(id) ?? []) {
    if (!d.dateIso || d.kind === "application" && apps.some((a) => a.universityId === id && a.deadline === d.dateIso)) continue;
    push({ id: `rec-${d.id}`, date: d.dateIso, title: d.label, subtitle: name(id), kind: "record", universityId: id, sourceId: d.sourceId });
  }
  return ev.sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
}
export interface MonthCell { date: string; inMonth: boolean; events: TimelineEvent[]; today: boolean; }
export function monthGrid(year: number, month0: number, events: TimelineEvent[], today = todayIso()): MonthCell[] {
  const first = new Date(Date.UTC(year, month0, 1)); const offset = (first.getUTCDay() + 6) % 7; // Monday first
  const start = new Date(Date.UTC(year, month0, 1 - offset)); const cells: MonthCell[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(start.getTime() + i * 86400000);
    const iso = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
    cells.push({ date: iso, inMonth: d.getUTCMonth() === month0, events: events.filter((e) => e.date === iso), today: iso === today });
  }
  return cells;
}
export function nextSteps(ix: DataIndex, apps: Application[], today = todayIso()): { text: string; href: string }[] {
  const steps: { text: string; href: string }[] = [];
  if (!apps.length) return [{ text: "Add a university to your planner to start tracking deadlines.", href: "/universities" }];
  for (const a of apps) {
    const n = ix.universityById.get(a.universityId)?.name ?? a.universityId;
    if (["submitted", "under_review", "accepted", "rejected", "waitlisted"].includes(a.status)) continue;
    const open = a.checklist.filter((c) => !c.done).length;
    if (a.deadline && a.deadline < today) steps.push({ text: `${n}: the recorded deadline (${parseIso(a.deadline).toISOString().slice(0, 10)}) has passed. Check the university's site for the next intake.`, href: "/planner" });
    else if (a.deadline && daysBetween(today, a.deadline) <= 30) steps.push({ text: `${n}: deadline in ${daysBetween(today, a.deadline)} days with ${open} checklist item${open === 1 ? "" : "s"} open.`, href: "/planner" });
    else if (open) steps.push({ text: `${n}: ${open} checklist item${open === 1 ? "" : "s"} still open.`, href: "/planner" });
    else if (a.status !== "ready") steps.push({ text: `${n}: checklist complete. Mark it as ready to apply when you are.`, href: "/planner" });
  }
  return steps.slice(0, 5);
}

export interface Reminder { id: string; level: "overdue" | "urgent" | "soon" | "info"; text: string; date?: string; href: string }
/** In-app reminders only. Nothing is sent anywhere and no notification permission is requested. */
export function buildReminders(ix: DataIndex, apps: Application[], tracked: Scholarship[], today = todayIso()): Reminder[] {
  const out: Reminder[] = []; const name = (id: string) => ix.universityById.get(id)?.name ?? id;
  const closed = (a: Application) => ["submitted", "under_review", "accepted", "rejected", "waitlisted"].includes(a.status);
  const when = (iso: string, text: string, id: string, href: string) => {
    const d = daysBetween(today, iso);
    if (d < 0) out.push({ id, level: "overdue", text: `${text} passed ${-d} day${d === -1 ? "" : "s"} ago. Check the official site for the next date.`, date: iso, href });
    else if (d <= 7) out.push({ id, level: "urgent", text: `${text} is ${d === 0 ? "today" : `in ${d} day${d === 1 ? "" : "s"}`}.`, date: iso, href });
    else if (d <= 30) out.push({ id, level: "soon", text: `${text} is in ${d} days.`, date: iso, href });
  };
  for (const a of apps) {
    if (closed(a)) continue;
    if (a.deadline) when(a.deadline, `${name(a.universityId)} application deadline`, `${a.id}-dl`, "/planner");
    for (const t of a.tests) if (t.date && !t.done) when(t.date, `${t.name} for ${name(a.universityId)}`, `${t.id}-r`, "/planner");
    const soon = a.deadline && daysBetween(today, a.deadline) >= 0 && daysBetween(today, a.deadline) <= 60;
    const waiting = a.recommenders.filter((r) => r.status === "not_asked");
    if (soon && waiting.length) out.push({ id: `${a.id}-rec`, level: "soon", text: `${name(a.universityId)}: ${waiting.length} recommender${waiting.length === 1 ? " has" : "s have"} not been asked yet.`, href: "/planner" });
    const unpaid = a.fees.filter((f) => !f.paid).length;
    if (soon && unpaid) out.push({ id: `${a.id}-fee`, level: "info", text: `${name(a.universityId)}: ${unpaid} fee${unpaid === 1 ? "" : "s"} not marked as paid.`, href: "/planner" });
  }
  for (const s of tracked) if (s.deadlineIso) when(s.deadlineIso, `${s.name} scholarship deadline`, `sch-${s.id}-r`, `/scholarships/${s.id}`);
  const rank = { overdue: 0, urgent: 1, soon: 2, info: 3 } as const;
  return out.sort((a, b) => rank[a.level] - rank[b.level] || (a.date ?? "9").localeCompare(b.date ?? "9"));
}
export interface PlannerSummary { total: number; byStage: { stage: "planning" | "submitted" | "decided"; count: number }[]; itemsDone: number; itemsTotal: number; percent: number | null; nextDeadline: { date: string; label: string } | null }
export function summarize(ix: DataIndex, apps: Application[], today = todayIso()): PlannerSummary {
  const stage = (s: AppStatus) => (["accepted", "rejected", "waitlisted"].includes(s) ? "decided" : ["submitted", "under_review"].includes(s) ? "submitted" : "planning") as "planning" | "submitted" | "decided";
  const counts = { planning: 0, submitted: 0, decided: 0 }; let done = 0, total = 0;
  for (const a of apps) { counts[stage(a.status)]++; const p = progress(a); done += p.done; total += p.total; }
  const next = apps.filter((a) => a.deadline && a.deadline >= today && stage(a.status) === "planning").sort((a, b) => a.deadline!.localeCompare(b.deadline!))[0];
  return { total: apps.length, byStage: [{ stage: "planning", count: counts.planning }, { stage: "submitted", count: counts.submitted }, { stage: "decided", count: counts.decided }], itemsDone: done, itemsTotal: total, percent: total ? Math.round((done / total) * 100) : null, nextDeadline: next ? { date: next.deadline!, label: ix.universityById.get(next.universityId)?.name ?? next.universityId } : null };
}
