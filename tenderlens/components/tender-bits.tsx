"use client";
import { TENDER_STATUS_LABELS, type TenderStatus } from "@/lib/core/types";
import { deadlineStatus, formatDate, type DeadlineState } from "@/lib/core/dates";

const STATUS_TONE: Record<TenderStatus, string> = { new: "b-info", reviewing: "b-info", preparing: "b-warn", submitted: "b-ok", won: "b-ok", lost: "b-bad", no_bid: "", archived: "" };
export const StatusBadge = ({ status }: { status: TenderStatus }) => <span className={`badge ${STATUS_TONE[status]}`}>{TENDER_STATUS_LABELS[status]}</span>;

const TONE: Record<DeadlineState, string> = { passed: "b-bad", today: "b-bad", urgent: "b-bad", soon: "b-warn", upcoming: "b-ok" };
/** Countdown badge. It only renders for a date the tender actually states. */
export function DeadlineBadge({ iso, now }: { iso: string | null | undefined; now: number }) {
  if (!iso) return <span className="badge">No date stated</span>;
  const s = deadlineStatus(iso, now);
  return <span className={`badge ${TONE[s.state]}`} title={formatDate(iso)}>{s.label}</span>;
}
export const NotSpecified = () => <span className="mute italic">Not specified</span>;
