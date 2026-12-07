import type { Bi } from "../i18n";
import { SERVICE_BY_ID, sourcesFor } from "../data";
import type { Service } from "../data/types";
import type { ApplicationRecord } from "./types";
import { STATUS_LABEL } from "./types";
import { buildChecklist } from "./checklist";
import { buildGuide } from "./guide";
import { compareServices } from "./compare";
import type { Complaint } from "./grievance";

/** A format-neutral document. The browser renders it to PDF, the server can render it as text. */
export type Block =
  | { t: "h2"; text: string } | { t: "p"; text: string } | { t: "bullets"; items: string[] } | { t: "kv"; rows: [string, string][] }
  | { t: "notice"; title?: string; text: string } | { t: "table"; head: string[]; rows: string[][]; widths?: number[] } | { t: "checks"; items: { text: string; checked: boolean }[] };
export interface ReportDoc { title: string; subtitle: string; meta: string; blocks: Block[]; sources: string[]; footer: string }

const T = (lang: "en" | "hi") => (v: Bi) => (lang === "hi" ? v.hi : v.en);
const NOTICE = (lang: "en" | "hi") => lang === "hi"
  ? "यह दस्तावेज़ सिविकरिज़ॉल्व ने आधिकारिक पृष्ठों में पढ़ी जानकारी से बनाया है। यह सरकारी दस्तावेज़ नहीं है। आवेदन से पहले आधिकारिक पोर्टल या कार्यालय से पुष्टि करें।"
  : "CivicResolve prepared this from information read on official pages. It is not a government document. Confirm with the official portal or office before you apply.";
const sourceLines = (s: Service, lang: "en" | "hi") => sourcesFor(s.sources).map((x) => `${x.title}, ${x.publisher}: ${x.url} (${lang === "hi" ? "पढ़ा गया" : "read on"} ${x.retrieved})`);
const footer = (lang: "en" | "hi") => (lang === "hi" ? "सिविकरिज़ॉल्व · रुद्र लैब्स · सरकारी सेवाएँ, सरल बनाई गईं" : "CivicResolve · Rudra Labs · Government Services, Made Simpler");

export function checklistReport(service: Service, have: string[], lang: "en" | "hi", date: string): ReportDoc {
  const L = T(lang); const c = buildChecklist(service, have);
  const item = (d: (typeof c.required)[number]) => ({ text: `${L(d.name)}${d.condition ? ` (${L(d.condition)})` : ""}${d.format ? ` - ${L(d.format)}` : ""}${d.alternatives ? ` - ${L(d.alternatives)}` : ""}`, checked: c.have.includes(d.id) });
  const blocks: Block[] = [{ t: "notice", text: NOTICE(lang) }];
  if (!c.verified && c.notVerifiedNote) blocks.push({ t: "notice", title: lang === "hi" ? "सत्यापित नहीं" : "Not verified", text: L(c.notVerifiedNote) });
  if (c.required.length) blocks.push({ t: "h2", text: lang === "hi" ? "आवश्यक दस्तावेज़" : "Required documents" }, { t: "checks", items: c.required.map(item) });
  if (c.conditional.length) blocks.push({ t: "h2", text: lang === "hi" ? "कुछ स्थितियों में आवश्यक" : "Required in some cases" }, { t: "checks", items: c.conditional.map(item) });
  if (c.optional.length) blocks.push({ t: "h2", text: lang === "hi" ? "वैकल्पिक" : "Optional" }, { t: "checks", items: c.optional.map(item) });
  if (c.readyPercent !== null) blocks.push({ t: "p", text: lang === "hi" ? `तैयारी: ${c.required.length - c.missing.length} / ${c.required.length} आवश्यक दस्तावेज़ उपलब्ध।` : `Ready: ${c.required.length - c.missing.length} of ${c.required.length} required documents available.` });
  if (c.missing.length) blocks.push({ t: "h2", text: lang === "hi" ? "अभी बाकी" : "Still missing" }, { t: "bullets", items: c.missing.map((d) => L(d.name)) });
  return { title: L(service.name), subtitle: lang === "hi" ? "दस्तावेज़ चेकलिस्ट" : "Document checklist", meta: `${date} · ${lang === "hi" ? "अंतिम सत्यापन" : "Last verified"} ${service.lastVerified}`, blocks, sources: sourceLines(service, lang), footer: footer(lang) };
}

export function guideReport(service: Service, done: string[], lang: "en" | "hi", date: string): ReportDoc {
  const L = T(lang); const g = buildGuide(service, done);
  const blocks: Block[] = [{ t: "notice", text: L(g.notice) }, { t: "notice", text: NOTICE(lang) }];
  for (const s of g.steps) {
    blocks.push({ t: "h2", text: `${s.n}. ${L(s.title)}${s.done ? (lang === "hi" ? " (पूर्ण)" : " (done)") : ""}` }, { t: "p", text: L(s.description) });
    const rows: [string, string][] = [];
    if (s.where) rows.push([lang === "hi" ? "कहाँ" : "Where", L(s.where)]);
    if (s.url) rows.push([lang === "hi" ? "लिंक" : "Link", s.url]);
    if (s.outcome) rows.push([lang === "hi" ? "परिणाम" : "Outcome", L(s.outcome)]);
    if (rows.length) blocks.push({ t: "kv", rows });
    if (s.documents.length) blocks.push({ t: "bullets", items: s.documents.map(L) });
    for (const w of s.warnings) blocks.push({ t: "notice", text: L(w) });
    if (s.kind === "general") blocks.push({ t: "p", text: lang === "hi" ? "सामान्य सलाह, किसी आधिकारिक पृष्ठ से नहीं।" : "General advice, not from an official page." });
  }
  return { title: L(service.name), subtitle: lang === "hi" ? "चरण-दर-चरण आवेदन गाइड" : "Step-by-step application guide", meta: `${date} · ${g.progress.done}/${g.progress.total}`, blocks, sources: sourceLines(service, lang), footer: footer(lang) };
}

export function complaintReport(c: Complaint, lang: "en" | "hi", date: string): ReportDoc {
  const L = T(lang);
  const blocks: Block[] = [
    { t: "notice", text: lang === "hi" ? "यह मसौदा आपके द्वारा दी गई जानकारी से बना है। इसे भेजने से पहले जाँचें और स्वयं जमा करें। सिविकरिज़ॉल्व शिकायत जमा नहीं करता।" : "This draft is built from what you entered. Review it and submit it yourself. CivicResolve does not submit complaints." },
    { t: "h2", text: lang === "hi" ? "शिकायत पत्र" : "Complaint letter" }, ...c.body.split("\n\n").map((p) => ({ t: "p" as const, text: p })),
    { t: "h2", text: lang === "hi" ? "कहाँ दर्ज करें" : "Where to file" }, { t: "bullets", items: c.channels.map((ch) => `${L(ch.label)}${ch.url ? ` - ${ch.url}` : ""}`) },
  ];
  if (c.escalation) blocks.push({ t: "p", text: `${lang === "hi" ? "आगे बढ़ाने के लिए" : "If unresolved"}: ${L(c.escalation)}` });
  if (c.caveat) blocks.push({ t: "notice", text: L(c.caveat) });
  blocks.push({ t: "h2", text: lang === "hi" ? "साथ में तैयार रखें" : "Have ready" }, { t: "bullets", items: c.checklist.map(L) });
  return { title: c.subject, subtitle: lang === "hi" ? "शिकायत मसौदा" : "Grievance draft", meta: date, blocks, sources: [], footer: footer(lang) };
}

export function comparisonReport(services: Service[], lang: "en" | "hi", date: string): ReportDoc {
  const L = T(lang); const rows = compareServices(services);
  const nv = lang === "hi" ? "सत्यापित नहीं" : "Not verified";
  return { title: lang === "hi" ? "सेवा तुलना" : "Service comparison", subtitle: services.map((s) => L(s.name)).join("  |  "), meta: date, blocks: [{ t: "notice", text: NOTICE(lang) }, { t: "table", head: [lang === "hi" ? "विषय" : "Item", ...services.map((s) => L(s.name))], rows: rows.map((r) => [L(r.label), ...r.cells.map((c) => (c.text ? L(c.text) : nv))]) }], sources: services.flatMap((s) => sourceLines(s, lang)), footer: footer(lang) };
}

export function applicationReport(rec: ApplicationRecord, lang: "en" | "hi", date: string): ReportDoc {
  const L = T(lang); const svc = rec.serviceId ? SERVICE_BY_ID[rec.serviceId] : undefined;
  const blocks: Block[] = [{ t: "notice", text: lang === "hi" ? "यह आपका अपना रिकॉर्ड है। यह किसी पोर्टल की लाइव स्थिति नहीं है।" : "This is your own record. It is not a live status from any portal." }, { t: "kv", rows: [[lang === "hi" ? "स्थिति (आपके द्वारा)" : "Status (set by you)", L(STATUS_LABEL[rec.status])], ...(rec.referenceNo ? [[lang === "hi" ? "संदर्भ संख्या" : "Reference number", rec.referenceNo] as [string, string]] : []), ...(rec.submittedOn ? [[lang === "hi" ? "जमा करने की तिथि" : "Submitted on", rec.submittedOn] as [string, string]] : []), ...(rec.expectedBy ? [[lang === "hi" ? "अपेक्षित तिथि" : "Expected by", rec.expectedBy] as [string, string]] : [])] }];
  if (rec.timeline.length) blocks.push({ t: "h2", text: lang === "hi" ? "समयरेखा" : "Timeline" }, { t: "table", head: [lang === "hi" ? "तिथि" : "Date", lang === "hi" ? "घटना" : "Event", lang === "hi" ? "टिप्पणी" : "Note"], rows: [...rec.timeline].sort((a, b) => a.date.localeCompare(b.date)).map((t) => [t.date, t.label, t.note ?? ""]), widths: [80, 200, 215] });
  if (rec.reminders.length) blocks.push({ t: "h2", text: lang === "hi" ? "अनुस्मारक" : "Reminders" }, { t: "checks", items: rec.reminders.map((r) => ({ text: `${r.date}: ${r.text}`, checked: r.done })) });
  if (rec.notes) blocks.push({ t: "h2", text: lang === "hi" ? "टिप्पणियाँ" : "Notes" }, { t: "p", text: rec.notes });
  return { title: rec.title, subtitle: svc ? L(svc.name) : lang === "hi" ? "आवेदन रिकॉर्ड" : "Application record", meta: date, blocks, sources: svc ? sourceLines(svc, lang) : [], footer: footer(lang) };
}

export function reportToText(d: ReportDoc): string {
  const out: string[] = [d.title, d.subtitle, d.meta, ""];
  for (const b of d.blocks) {
    if (b.t === "h2") out.push("", b.text.toUpperCase());
    else if (b.t === "p") out.push(b.text);
    else if (b.t === "bullets") out.push(...b.items.map((i) => `- ${i}`));
    else if (b.t === "kv") out.push(...b.rows.map(([k, v]) => `${k}: ${v}`));
    else if (b.t === "notice") out.push(`${b.title ? b.title + ": " : ""}${b.text}`);
    else if (b.t === "checks") out.push(...b.items.map((i) => `[${i.checked ? "x" : " "}] ${i.text}`));
    else if (b.t === "table") out.push(b.head.join(" | "), ...b.rows.map((r) => r.join(" | ")));
  }
  if (d.sources.length) out.push("", "SOURCES", ...d.sources.map((s) => `- ${s}`));
  return out.join("\n");
}
