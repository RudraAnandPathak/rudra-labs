import type { Bi } from "../i18n";
import { DEPT_BY_ID } from "../data";
import type { Service } from "../data/types";

export interface CompareRow { key: string; label: Bi; cells: { text: Bi | null; note?: Bi }[] }
const NV: Bi = { en: "Not verified", hi: "सत्यापित नहीं" };
const V_LABEL = { verified: { en: "Verified", hi: "सत्यापित" }, partially_verified: { en: "Partly verified", hi: "आंशिक सत्यापित" }, needs_verification: { en: "Needs verification", hi: "सत्यापन आवश्यक" } } as const;
const join = (xs: Bi[]): Bi => ({ en: xs.map((x) => x.en).join("; "), hi: xs.map((x) => x.hi).join("; ") });

export function compareServices(services: Service[]): CompareRow[] {
  const row = (key: string, en: string, hi: string, f: (s: Service) => Bi | null): CompareRow => ({ key, label: { en, hi }, cells: services.map((s) => { const v = f(s); return v ? { text: v } : { text: null, note: NV }; }) });
  return [
    row("department", "Department", "विभाग", (s) => DEPT_BY_ID[s.departmentId]?.name ?? null),
    row("issuer", "Issued or decided by", "जारी / निर्णय करने वाला", (s) => s.issuedBy ?? null),
    row("channels", "Where to apply", "कहाँ आवेदन करें", (s) => (s.channels.length ? join(s.channels.map((c) => c.label)) : null)),
    row("documents", "Required documents", "आवश्यक दस्तावेज़", (s) => { const r = s.documents.filter((d) => d.need === "required"); return r.length ? join(r.map((d) => d.name)) : null; }),
    row("fee", "Fee", "शुल्क", (s) => s.fee?.text ?? null),
    row("timeline", "Official processing time", "आधिकारिक समय-सीमा", (s) => s.timeline?.text ?? null),
    row("eligibility", "Stated eligibility", "बताई गई पात्रता", (s) => (s.eligibilityText.length ? join(s.eligibilityText.map((e) => e.text)) : null)),
    row("steps", "Steps on official pages", "आधिकारिक पृष्ठों पर चरण", (s) => (s.steps.length ? { en: `${s.steps.length} steps`, hi: `${s.steps.length} चरण` } : null)),
    row("verification", "Verification status", "सत्यापन स्थिति", (s) => V_LABEL[s.verification]),
    row("last", "Last verified", "अंतिम सत्यापन", (s) => ({ en: s.lastVerified, hi: s.lastVerified })),
  ];
}
