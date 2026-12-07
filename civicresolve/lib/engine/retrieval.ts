import { DEPT_BY_ID, GRIEVANCE_BY_ID, SERVICE_BY_ID, serviceSources } from "../data";
import type { Service, Source } from "../data/types";
import { classifyGrievance } from "./grievance";
import { searchServices } from "./search";
import { normalize, tokens } from "./text";

export interface Retrieved { services: Service[]; context: string; sources: Source[]; grievanceCategoryId?: string; empty: boolean }

/** Compact, fact-only text for one service. Everything in it comes from the dataset. */
export function serviceFacts(s: Service): string {
  const dept = DEPT_BY_ID[s.departmentId];
  const L = (v: { en: string }) => v.en;
  const lines = [`SERVICE ${s.id}: ${L(s.name)} (verification: ${s.verification}, last verified ${s.lastVerified})`, `Summary: ${L(s.summary)}`];
  if (dept) lines.push(`Department: ${L(dept.name)}${dept.contacts.length ? `; contacts: ${dept.contacts.map((c) => `${c.value} (${L(c.label)})`).join(", ")}` : ""}`);
  if (s.portalUrl) lines.push(`Official portal: ${s.portalUrl}`);
  if (s.channels.length) lines.push(`Where to apply: ${s.channels.map((c) => `${L(c.label)}${c.url ? ` <${c.url}>` : ""}`).join(" | ")}`);
  lines.push(s.eligibilityText.length ? `Stated eligibility: ${s.eligibilityText.map((e) => L(e.text)).join(" ")}` : "Stated eligibility: not stated on pages we read");
  lines.push(s.documents.length ? `Documents: ${s.documents.map((d) => `${L(d.name)} [${d.need}${d.condition ? `: ${L(d.condition)}` : ""}${d.format ? `; ${L(d.format)}` : ""}]`).join("; ")}` : "Documents: not stated on pages we read");
  if (s.steps.length) lines.push(`Steps: ${s.steps.map((x, i) => `${i + 1}. ${L(x.title)}: ${L(x.detail)}`).join(" ")}`);
  lines.push(s.fee ? `Fee: ${L(s.fee.text)}` : "Fee: not stated on pages we read");
  lines.push(s.timeline ? `Official timeline: ${L(s.timeline.text)}` : "Official timeline: not stated on pages we read");
  if (s.notes.length) lines.push(`Notes: ${s.notes.map((n) => L(n.text)).join(" ")}`);
  return lines.join("\n");
}

const ANAPHORA = /\b(it|its|this|that|these|those|same|also|too|then)\b|इसके|इसका|इसकी|इसमें|उसके|उसका|यह|वह|इसे|उसे/i;

export function retrieve(question: string, history: string[] = []): Retrieved {
  const own = searchServices(question, { limit: 3 });
  // Earlier turns are used only for a genuine follow-up ("what documents?", "and the fee for it?"). An unrelated new
  // question must not inherit the previous topic, or the assistant would answer about something the person did not ask.
  const followUp = tokens(question).length <= 2 || ANAPHORA.test(question);
  const hits = own.hits.length ? own.hits : followUp ? searchServices([question, ...history.slice(-2)].join(" "), { limit: 3 }).hits : [];
  const picked: Service[] = hits.filter((h) => h.confidence !== "low" || hits.length === 1).map((h) => h.service).slice(0, 3);
  let grievanceCategoryId: string | undefined;
  const wantsComplaint = own.intent === "complaint";
  const g = classifyGrievance(question);
  if (g.category.id !== "other" && g.confidence !== "low" && (wantsComplaint || !picked.length)) {
    grievanceCategoryId = g.category.id;
    for (const id of g.category.serviceIds.slice(0, 2)) { const sv = SERVICE_BY_ID[id]; if (sv && !picked.includes(sv)) picked.push(sv); }
  }
  const parts = picked.slice(0, 4).map(serviceFacts);
  if (grievanceCategoryId) {
    const c = GRIEVANCE_BY_ID[grievanceCategoryId];
    parts.push(`GRIEVANCE ROUTE ${c.id}: ${c.name.en}. Authority: ${c.authority.en}. Channels: ${c.channels.map((ch) => `${ch.label.en}${ch.url ? ` <${ch.url}>` : ""}`).join(" | ")}.${c.escalation ? ` Escalation: ${c.escalation.en}` : ""}${c.caveat ? ` Caveat: ${c.caveat.en}` : ""}`);
  }
  const sources = [...new Map(picked.flatMap(serviceSources).map((x) => [x.id, x])).values()];
  return { services: picked, context: parts.join("\n\n"), sources, grievanceCategoryId, empty: parts.length === 0 };
}

const NUM = /\d[\d\s-]{3,}\d/g;
const URLISH = /\b(?:https?:\/\/)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:gov\.in|nic\.in|gov|in|com|org)\b[^\s,;)]*/gi;
/**
 * Post-check for the model's answer. Any phone number, long number or web address in the answer must appear in the
 * retrieved context, otherwise the answer is rejected. This is the guard against invented contacts and portals.
 */
export function unsupportedFacts(answer: string, context: string): string[] {
  const ctxDigits = context.replace(/[\s-]/g, "");
  const ctxNorm = normalize(context).replace(/ /g, "");
  const bad: string[] = [];
  for (const m of answer.match(NUM) ?? []) { const d = m.replace(/[\s-]/g, ""); if (d.length >= 4 && !ctxDigits.includes(d)) bad.push(m.trim()); }
  for (const m of answer.match(URLISH) ?? []) { const host = m.replace(/^https?:\/\//i, "").replace(/\/+$/, "").toLowerCase(); if (!ctxNorm.includes(normalize(host).replace(/ /g, ""))) bad.push(m); }
  return bad;
}

/** Deterministic answer built only from the dataset. Used when the AI is unavailable, declined consent, or failed the guard. */
export function factAnswer(r: Retrieved, lang: "en" | "hi"): string {
  const L = (v: { en: string; hi: string }) => (lang === "hi" ? v.hi : v.en);
  const out: string[] = [];
  for (const s of r.services.slice(0, 2)) {
    out.push(`${L(s.name)}: ${L(s.summary)}`);
    if (s.portalUrl) out.push(`${lang === "hi" ? "आधिकारिक पोर्टल" : "Official portal"}: ${s.portalUrl}`);
    const dept = DEPT_BY_ID[s.departmentId];
    if (dept?.contacts.length) out.push(`${lang === "hi" ? "संपर्क" : "Contact"}: ${dept.contacts.map((c) => `${c.value} (${L(c.label)})`).join(", ")}`);
  }
  return out.join("\n");
}
