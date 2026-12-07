import { deadlineStatus, toMs, type DeadlineState } from "./dates";
import { DATE_KIND_LABELS, type Analysis, type DateKind, type Evidence } from "./types";

export interface DeadlineItem {
  docId: string;
  docTitle: string;
  kind: DateKind;
  kindLabel: string;
  iso: string;
  hasTime: boolean;
  /** What the document says about this date. */
  text: string;
  evidence: Evidence[];
  state: DeadlineState;
  statusLabel: string;
  msLeft: number;
}

const WANTED: DateKind[] = ["submission", "prebid", "documents", "opening", "clarification", "site_visit"];

/** Dates exactly as the tenders state them. Nothing is estimated, shifted or filled in. */
export function collectDeadlines(docs: { id: string; title: string; analysis: Analysis | null }[], now = Date.now()): DeadlineItem[] {
  const out: DeadlineItem[] = [];
  for (const d of docs) {
    if (!d.analysis) continue;
    for (const e of d.analysis.fields.importantDates.entries) {
      if (!e.iso || !e.dateKind || !WANTED.includes(e.dateKind)) continue;
      const s = deadlineStatus(e.iso, now);
      out.push({ docId: d.id, docTitle: d.title, kind: e.dateKind, kindLabel: DATE_KIND_LABELS[e.dateKind], iso: e.iso, hasTime: !!e.hasTime, text: e.text, evidence: e.evidence, state: s.state, statusLabel: s.label, msLeft: s.msLeft });
    }
  }
  return out.sort((a, b) => toMs(a.iso) - toMs(b.iso));
}

export interface CalendarCell { date: string; inMonth: boolean; items: DeadlineItem[] }
/** A Monday-first month grid. Each cell lists the deadlines that fall on that day. */
export function monthGrid(year: number, month: number, items: DeadlineItem[]): CalendarCell[] {
  const first = new Date(Date.UTC(year, month, 1));
  const lead = (first.getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const total = Math.ceil((lead + days) / 7) * 7;
  const cells: CalendarCell[] = [];
  for (let i = 0; i < total; i++) {
    const d = new Date(Date.UTC(year, month, 1 - lead + i));
    const date = d.toISOString().slice(0, 10);
    cells.push({ date, inMonth: d.getUTCMonth() === month, items: items.filter((x) => x.iso.slice(0, 10) === date) });
  }
  return cells;
}
