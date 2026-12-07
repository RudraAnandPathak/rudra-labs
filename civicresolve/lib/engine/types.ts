import type { Bi } from "../i18n";

export type ApplicationStatus = "planning" | "documents_ready" | "submitted" | "under_review" | "approved" | "rejected" | "closed";
export interface TimelineEntry { id: string; date: string; label: string; note?: string }
export interface Reminder { id: string; date: string; text: string; done: boolean }
/** A record the person keeps about their own application. CivicResolve never reads a live status from any portal. */
export interface ApplicationRecord {
  id: string;
  serviceId: string | null;
  title: string;
  referenceNo?: string;
  status: ApplicationStatus;
  createdAt: string;
  submittedOn?: string;
  expectedBy?: string;
  notes: string;
  timeline: TimelineEntry[];
  reminders: Reminder[];
}
export const STATUS_LABEL: Record<ApplicationStatus, Bi> = {
  planning: { en: "Planning", hi: "योजना बना रहे हैं" },
  documents_ready: { en: "Documents ready", hi: "दस्तावेज़ तैयार" },
  submitted: { en: "Submitted", hi: "जमा किया" },
  under_review: { en: "Under review", hi: "समीक्षा में" },
  approved: { en: "Approved", hi: "स्वीकृत" },
  rejected: { en: "Rejected", hi: "अस्वीकृत" },
  closed: { en: "Closed", hi: "बंद" },
};
