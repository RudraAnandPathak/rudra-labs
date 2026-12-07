/**
 * Shared data model. Pure TypeScript with no DOM or Workers dependency, so the same code runs in the browser,
 * in Cloudflare Pages Functions and in unit tests.
 */
export type DocKind = "pdf" | "docx" | "txt";

/** One page of a PDF, or one "part" of a DOCX/TXT document (those formats have no fixed pages). */
export interface Page { n: number; text: string }
export interface DocText { kind: DocKind; pages: Page[] }

export interface Evidence {
  page: number;
  /** Nearest preceding heading, when one was detected. */
  section?: string;
  /** Verbatim text from the document. Checked against the document text before anything is shown as extracted. */
  quote: string;
}

export const FIELD_KEYS = [
  "title", "referenceNo", "authority", "department", "estimatedValue", "emd", "performanceSecurity",
  "importantDates", "submissionDeadline", "technicalQualification", "financialQualification", "experience",
  "certifications", "requiredDocuments", "scopeOfWork", "evaluationCriteria", "contractDuration", "paymentTerms",
  "penalties", "contact",
] as const;
export type FieldKey = (typeof FIELD_KEYS)[number];

export const FIELD_LABELS: Record<FieldKey, string> = {
  title: "Tender title", referenceNo: "Tender reference number", authority: "Issuing authority", department: "Department",
  estimatedValue: "Estimated tender value", emd: "Earnest Money Deposit (EMD)", performanceSecurity: "Performance security",
  importantDates: "Important dates", submissionDeadline: "Submission deadline", technicalQualification: "Technical qualification",
  financialQualification: "Financial qualification", experience: "Experience requirements", certifications: "Required certifications",
  requiredDocuments: "Required documents", scopeOfWork: "Scope of work", evaluationCriteria: "Evaluation criteria",
  contractDuration: "Contract duration", paymentTerms: "Payment terms", penalties: "Penalties and important conditions", contact: "Contact information",
};

export type DateKind = "submission" | "prebid" | "documents" | "opening" | "clarification" | "site_visit" | "published" | "other";
export const DATE_KIND_LABELS: Record<DateKind, string> = {
  submission: "Bid submission deadline", prebid: "Pre-bid meeting", documents: "Document availability / submission", opening: "Bid opening",
  clarification: "Clarification deadline", site_visit: "Site visit", published: "Publication date", other: "Other date",
};

/**
 * Where a value came from.
 *  - document: the text is verbatim from the tender (or a number/date read deterministically from a verbatim passage).
 *  - ai: the text was written by the AI service. It is an interpretation; its supporting quote was verified to exist in the document.
 */
export type Origin = "document" | "ai";

export interface Entry {
  text: string;
  origin: Origin;
  confidence?: "high" | "medium";
  /** Rupees, read from the quoted passage. */
  amount?: number;
  /** A percentage stated in the passage (for example EMD "2% of estimated cost"). */
  pct?: number;
  /** ISO local date-time in IST, only when a date was read from the passage. */
  iso?: string;
  hasTime?: boolean;
  dateKind?: DateKind;
  evidence: Evidence[];
}

export interface Field { key: FieldKey; label: string; entries: Entry[] }

export type RequirementKind = "turnover" | "net_worth" | "experience_years" | "similar_work" | "certification" | "registration" | "declaration" | "other";
export interface SimilarOption { count: number; pct?: number; amount?: number }
export interface Requirement {
  id: string;
  kind: RequirementKind;
  /** Short label such as "ISO 9001" or "GST registration". */
  label: string;
  text: string;
  amount?: number;
  years?: number;
  /** Look-back window in years (for example "in the last 7 years"). */
  lookback?: number;
  basis?: "average" | "each_year" | "any_year" | "unspecified";
  options?: SimilarOption[];
  strength: "mandatory" | "preferred" | "unclear";
  origin: Origin;
  evidence: Evidence[];
}

export type Severity = "high" | "medium" | "low";
export interface Risk {
  id: string;
  title: string;
  severity: Severity;
  /** What the document says (verbatim evidence) is separate from the interpretation. */
  interpretation: string;
  evidence: Evidence[];
}

export interface Analysis {
  version: 1;
  mode: "rules" | "rules+gemini";
  engine: string;
  analysedAt: string;
  doc: { name: string; kind: DocKind; pages: number; chars: number };
  fields: Record<FieldKey, Field>;
  requirements: Requirement[];
  risks: Risk[];
  warnings: string[];
  aiSummary?: { text: string; generatedAt: string; model?: string };
}

export type EligibilityStatus = "satisfied" | "potentially" | "not_satisfied" | "verify";
export interface EligibilityResult {
  requirementId: string;
  status: EligibilityStatus;
  reason: string;
  /** What the user entered that was compared. Always a user-provided claim. */
  userValue?: string;
}

export interface Project { id: string; title: string; client: string; value?: number; year?: number; similar: boolean }
export interface CompanyProfile {
  companyName: string;
  businessType: string;
  yearsInBusiness?: number;
  turnoverLatest?: number;
  turnoverAvg?: number;
  netWorth?: number;
  projects: Project[];
  certifications: string[];
  registrations: string[];
  isMsme: boolean;
  isStartup: boolean;
  notBlacklisted?: boolean;
  other: string;
}
export const EMPTY_PROFILE: CompanyProfile = { companyName: "", businessType: "", projects: [], certifications: [], registrations: [], isMsme: false, isStartup: false, other: "" };

export type TenderStatus = "new" | "reviewing" | "preparing" | "submitted" | "won" | "lost" | "no_bid" | "archived";
export const TENDER_STATUS_LABELS: Record<TenderStatus, string> = {
  new: "New", reviewing: "Reviewing", preparing: "Preparing bid", submitted: "Submitted", won: "Won", lost: "Lost", no_bid: "No bid", archived: "Archived",
};

export interface ChecklistItem { id: string; category: ChecklistCategory; text: string; sourceRef?: string; done: boolean; custom: boolean; position: number }
export const CHECKLIST_CATEGORIES = ["Company documents", "Financial documents", "Technical documents", "Experience certificates", "Certifications", "EMD and security", "Submission requirements"] as const;
export type ChecklistCategory = (typeof CHECKLIST_CATEGORIES)[number];
