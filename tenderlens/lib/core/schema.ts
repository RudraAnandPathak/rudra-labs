import { z } from "zod";
import { CHECKLIST_CATEGORIES, FIELD_KEYS } from "./types";

const Evidence = z.object({ page: z.number().int().min(1).max(100000), section: z.string().max(200).optional(), quote: z.string().max(800) });
const Entry = z.object({
  text: z.string().max(800), origin: z.enum(["document", "ai"]), confidence: z.enum(["high", "medium"]).optional(),
  amount: z.number().optional(), pct: z.number().optional(), iso: z.string().max(20).optional(), hasTime: z.boolean().optional(),
  dateKind: z.enum(["submission", "prebid", "documents", "opening", "clarification", "site_visit", "published", "other"]).optional(),
  evidence: z.array(Evidence).max(6),
});
const Field = z.object({ key: z.enum(FIELD_KEYS), label: z.string().max(100), entries: z.array(Entry).max(40) });
const Requirement = z.object({
  id: z.string().max(80), kind: z.enum(["turnover", "net_worth", "experience_years", "similar_work", "certification", "registration", "declaration", "other"]), label: z.string().max(120), text: z.string().max(1000),
  amount: z.number().optional(), years: z.number().optional(), lookback: z.number().optional(), basis: z.enum(["average", "each_year", "any_year", "unspecified"]).optional(),
  options: z.array(z.object({ count: z.number(), pct: z.number().optional(), amount: z.number().optional() })).max(10).optional(),
  strength: z.enum(["mandatory", "preferred", "unclear"]), origin: z.enum(["document", "ai"]), evidence: z.array(Evidence).max(6),
});
const Risk = z.object({ id: z.string().max(80), title: z.string().max(160), severity: z.enum(["high", "medium", "low"]), interpretation: z.string().max(1000), evidence: z.array(Evidence).max(6) });

export const AnalysisSchema = z.object({
  version: z.literal(1), mode: z.enum(["rules", "rules+gemini"]), engine: z.string().max(60), analysedAt: z.string().max(40),
  doc: z.object({ name: z.string().max(260), kind: z.enum(["pdf", "docx", "txt"]), pages: z.number().int(), chars: z.number().int() }),
  fields: z.object(Object.fromEntries(FIELD_KEYS.map((k) => [k, Field])) as Record<(typeof FIELD_KEYS)[number], typeof Field>),
  requirements: z.array(Requirement).max(120), risks: z.array(Risk).max(60), warnings: z.array(z.string().max(900)).max(20),
  aiSummary: z.object({ text: z.string().max(3000), generatedAt: z.string().max(40), model: z.string().max(80).optional() }).optional(),
});

const money = z.number().min(0).max(1e13).optional();
export const ProfileSchema = z.object({
  companyName: z.string().max(160), businessType: z.string().max(80), yearsInBusiness: z.number().min(0).max(300).optional(),
  turnoverLatest: money, turnoverAvg: money, netWorth: z.number().min(-1e13).max(1e13).optional(),
  projects: z.array(z.object({ id: z.string().max(40), title: z.string().max(200), client: z.string().max(200), value: money, year: z.number().int().min(1950).max(2100).optional(), similar: z.boolean() })).max(60),
  certifications: z.array(z.string().max(100)).max(40), registrations: z.array(z.string().max(100)).max(40),
  isMsme: z.boolean(), isStartup: z.boolean(), notBlacklisted: z.boolean().optional(), other: z.string().max(2000),
});

export const ChecklistSchema = z.array(z.object({
  id: z.string().min(1).max(64), category: z.enum(CHECKLIST_CATEGORIES), text: z.string().min(1).max(600), sourceRef: z.string().max(260).optional(),
  done: z.boolean(), custom: z.boolean(), position: z.number().int().min(0).max(100000),
})).max(400);

export const PagesSchema = z.array(z.object({ n: z.number().int().min(1).max(100000), text: z.string().max(400_000) })).min(1).max(500);
