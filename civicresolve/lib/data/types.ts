import { z } from "zod";
import type { Bi } from "../i18n";

/**
 * Data-integrity model. Every fact that a citizen could act on (a document, a fee, a timeline,
 * a helpline) carries the ids of the official sources that state it. Anything a source does not
 * state is simply absent. The UI then says "not verified, check the official portal".
 */
export type Verification = "verified" | "partially_verified" | "needs_verification";
export type Level = "central" | "state" | "district" | "local";
export type CategoryId = "education" | "healthcare" | "agriculture" | "employment" | "certificates" | "municipal" | "grievances" | "transport";

export interface Source {
  id: string;
  url: string;
  title: string;
  publisher: string;
  /** ISO date this page was actually opened and read. */
  retrieved: string;
  /** What the page was used for, and any known weakness (old page, partial text, etc.). */
  note?: string;
}
export interface Contact { kind: "toll_free" | "helpline" | "phone" | "whatsapp" | "email"; value: string; label: Bi; src: string[] }
export interface Department { id: string; name: Bi; level: Level; state: string; district?: string; website?: string; contacts: Contact[]; about?: Bi; sources: string[]; verification: Verification }

export interface DocReq {
  id: string;
  name: Bi;
  /** "conditional" means required only in the situation described in `condition`. */
  need: "required" | "optional" | "conditional";
  condition?: Bi;
  /** Format, size or validity rule, only when an official source states it. */
  format?: Bi;
  alternatives?: Bi;
  src: string[];
}
export interface Step { id: string; title: Bi; detail: Bi; where?: Bi; url?: string; outcome?: Bi; warning?: Bi; src: string[] }
export interface Channel { kind: "online" | "csc" | "office" | "helpline" | "app"; label: Bi; url?: string; src: string[] }
export interface Stated { text: Bi; src: string[] }

export type RuleField =
  | "residentOfUP" | "ageYears" | "landholdingFamily" | "landHectares" | "inLandRecords2019" | "institutionalLandholder"
  | "constitutionalPostHolder" | "govtServiceOrPensioner" | "coveredOtherSocialSecurity" | "learnerLicenceDays";
export interface Rule {
  id: string;
  field: RuleField;
  op: "eq" | "gte" | "lte" | "lt" | "gt" | "truthy" | "falsy";
  value?: number | boolean;
  label: Bi;
  /** True when the source says exceptions exist, so a failed check cannot be treated as a firm exclusion. */
  exceptions?: boolean;
  src: string[];
}

export interface Service {
  id: string;
  name: Bi;
  category: CategoryId;
  state: string; // "IN" for central, otherwise a state code such as "UP"
  summary: Bi;
  departmentId: string;
  issuedBy?: Bi;
  keywords: string[]; // English, Hindi and common misspellings; used only for search ranking
  channels: Channel[];
  portalUrl?: string;
  eligibilityText: Stated[];
  rules: Rule[];
  /** True only when `rules` captures every stated criterion, so a pass can be called "potentially eligible". */
  rulesComplete: boolean;
  documents: DocReq[];
  steps: Step[];
  fee?: Stated;
  timeline?: Stated;
  notes: Stated[];
  related: string[];
  sources: string[];
  verification: Verification;
  lastVerified: string;
}

export interface Scheme {
  id: string;
  name: Bi;
  level: "central" | "state";
  state: string;
  category: CategoryId;
  overview: Bi;
  eligibility: Stated[];
  benefits: Stated[];
  documents: Stated[];
  process: Stated[];
  officialUrl: string;
  deadline?: Stated;
  serviceId?: string;
  sources: string[];
  verification: Verification;
  lastVerified: string;
}

export interface GrievanceCategory {
  id: string;
  name: Bi;
  serviceIds: string[];
  keywords: string[];
  authority: Bi;
  departmentId: string;
  channels: Channel[];
  escalation?: Bi;
  caveat?: Bi;
  sources: string[];
  verification: Verification;
}

const bi = z.object({ en: z.string().min(1), hi: z.string().min(1) });
const iso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const src = z.array(z.string()).min(1);
const ver = z.enum(["verified", "partially_verified", "needs_verification"]);
const stated = z.object({ text: bi, src });
const channel = z.object({ kind: z.enum(["online", "csc", "office", "helpline", "app"]), label: bi, url: z.string().url().optional(), src });
export const schemas = {
  source: z.object({ id: z.string().min(2), url: z.string().url(), title: z.string().min(2), publisher: z.string().min(2), retrieved: iso, note: z.string().optional() }),
  contact: z.object({ kind: z.enum(["toll_free", "helpline", "phone", "whatsapp", "email"]), value: z.string().min(3), label: bi, src }),
  department: z.object({ id: z.string(), name: bi, level: z.enum(["central", "state", "district", "local"]), state: z.string(), district: z.string().optional(), website: z.string().url().optional(), contacts: z.array(z.object({ kind: z.enum(["toll_free", "helpline", "phone", "whatsapp", "email"]), value: z.string().min(3), label: bi, src })), about: bi.optional(), sources: src, verification: ver }),
  docReq: z.object({ id: z.string(), name: bi, need: z.enum(["required", "optional", "conditional"]), condition: bi.optional(), format: bi.optional(), alternatives: bi.optional(), src }),
  step: z.object({ id: z.string(), title: bi, detail: bi, where: bi.optional(), url: z.string().url().optional(), outcome: bi.optional(), warning: bi.optional(), src }),
  channel, stated,
  rule: z.object({ id: z.string(), exceptions: z.boolean().optional(), field: z.string(), op: z.enum(["eq", "gte", "lte", "lt", "gt", "truthy", "falsy"]), value: z.union([z.number(), z.boolean()]).optional(), label: bi, src }),
  ver, iso,
};
