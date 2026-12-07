import type { Bi } from "../i18n";
import type { DocReq, Service } from "../data/types";

export interface Checklist {
  serviceId: string;
  verified: boolean; // false when no official page we read lists documents
  required: DocReq[]; conditional: DocReq[]; optional: DocReq[];
  have: string[]; missing: DocReq[]; readyPercent: number | null;
  notVerifiedNote?: Bi;
}
/** Builds the document checklist. `have` holds the ids of documents the person marked as available. */
export function buildChecklist(service: Service, have: string[] = []): Checklist {
  const valid = new Set(service.documents.map((d) => d.id));
  const h = have.filter((x) => valid.has(x));
  const required = service.documents.filter((d) => d.need === "required");
  const conditional = service.documents.filter((d) => d.need === "conditional");
  const optional = service.documents.filter((d) => d.need === "optional");
  const missing = required.filter((d) => !h.includes(d.id));
  const verified = service.documents.length > 0;
  return {
    serviceId: service.id, verified, required, conditional, optional, have: h, missing,
    readyPercent: required.length ? Math.round(((required.length - missing.length) / required.length) * 100) : null,
    notVerifiedNote: verified ? undefined : { en: "The official pages we read do not list required documents for this service, so we do not guess. Check the official portal or office before you go.", hi: "हमारे पढ़े आधिकारिक पृष्ठ इस सेवा के आवश्यक दस्तावेज़ सूचीबद्ध नहीं करते, इसलिए हम अनुमान नहीं लगाते। जाने से पहले आधिकारिक पोर्टल या कार्यालय से पूछें।" },
  };
}
/** Plain-text version for printing or copying. */
export function checklistText(service: Service, c: Checklist, lang: "en" | "hi"): string {
  const L = (v: Bi) => (lang === "hi" ? v.hi : v.en);
  const mark = (d: DocReq) => `[${c.have.includes(d.id) ? "x" : " "}] ${L(d.name)}${d.condition ? ` (${L(d.condition)})` : ""}${d.format ? ` - ${L(d.format)}` : ""}`;
  const lines = [`${L(service.name)}`, lang === "hi" ? "दस्तावेज़ चेकलिस्ट" : "Document checklist", ""];
  if (!c.verified && c.notVerifiedNote) lines.push(L(c.notVerifiedNote));
  if (c.required.length) lines.push(lang === "hi" ? "आवश्यक:" : "Required:", ...c.required.map(mark), "");
  if (c.conditional.length) lines.push(lang === "hi" ? "शर्त के साथ आवश्यक:" : "Required in some cases:", ...c.conditional.map(mark), "");
  if (c.optional.length) lines.push(lang === "hi" ? "वैकल्पिक:" : "Optional:", ...c.optional.map(mark), "");
  return lines.join("\n").trim();
}
