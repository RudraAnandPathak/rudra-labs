import { z } from "zod";
import { ProfileSchema } from "./engine/eligibility";

export const Lang = z.enum(["en", "hi"]).default("en");
const id = z.string().min(2).max(80).regex(/^[a-z0-9][a-z0-9-]*$/, "invalid id");

export const SearchBody = z.object({ query: z.string().trim().min(1, "Type what you are looking for").max(300), category: z.string().max(40).optional(), state: z.string().max(4).optional(), limit: z.number().int().min(1).max(20).optional() });
export const EligibilityBody = z.object({ serviceId: id, profile: ProfileSchema });
export const ChecklistBody = z.object({ serviceId: id, have: z.array(z.string().max(60)).max(40).default([]), lang: Lang });
export const GuideBody = z.object({ serviceId: id, done: z.array(z.string().max(60)).max(40).default([]) });
export const ClassifyBody = z.object({ text: z.string().trim().min(3, "Describe your problem in a few words").max(1500) });
export const ChatBody = z.object({
  messages: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().min(1).max(1500) })).min(1).max(12),
  lang: Lang,
  consent: z.boolean().default(false),
});
export const FormExplainBody = z.object({
  fileName: z.string().max(200).default("form.pdf"),
  mimeType: z.string().max(100),
  dataBase64: z.string().min(1),
  lang: Lang,
  consent: z.boolean().default(false),
  useAi: z.boolean().default(false),
});
export const ApplicationBody = z.object({
  id: z.string().max(60).optional(),
  serviceId: z.string().max(80).nullable().default(null),
  title: z.string().trim().min(2, "Give the application a title").max(120),
  referenceNo: z.string().trim().max(60).optional(),
  status: z.enum(["planning", "documents_ready", "submitted", "under_review", "approved", "rejected", "closed"]).default("planning"),
  submittedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date like 2026-12-31").optional(),
  expectedBy: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date like 2026-12-31").optional(),
  notes: z.string().max(2000).default(""),
  timeline: z.array(z.object({ id: z.string().max(60), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), label: z.string().min(1).max(120), note: z.string().max(500).optional() })).max(60).default([]),
  reminders: z.array(z.object({ id: z.string().max(60), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), text: z.string().min(1).max(200), done: z.boolean().default(false) })).max(30).default([]),
});
export const ReportBody = z.object({
  type: z.enum(["checklist", "guide", "complaint", "comparison", "application"]),
  lang: Lang,
  format: z.enum(["json", "text"]).default("json"),
  serviceId: id.optional(),
  serviceIds: z.array(id).max(3).optional(),
  have: z.array(z.string().max(60)).max(40).default([]),
  done: z.array(z.string().max(60)).max(40).default([]),
  complaint: z.object({ categoryId: z.string().max(40), name: z.string().max(120).optional(), address: z.string().max(300).optional(), district: z.string().max(80).optional(), accountOrRef: z.string().max(60).optional(), dateOfIssue: z.string().max(40).optional(), description: z.string().min(10).max(2000), previousComplaint: z.string().max(200).optional(), desiredResolution: z.string().max(400).optional() }).optional(),
  application: ApplicationBody.optional(),
});
