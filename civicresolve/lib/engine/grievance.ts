import { z } from "zod";
import type { Bi } from "../i18n";
import { GRIEVANCE_BY_ID, GRIEVANCE_CATEGORIES, DEPT_BY_ID } from "../data";
import type { GrievanceCategory } from "../data/types";
import { InputError } from "../errors";
import { compact, termMatch, tokens } from "./text";

export interface Classification { category: GrievanceCategory; confidence: "high" | "medium" | "low"; alternatives: GrievanceCategory[]; matched: string[] }

export function classifyGrievance(text: string): Classification {
  const qt = tokens(text);
  const cq = compact(text);
  const scored = GRIEVANCE_CATEGORIES.filter((c) => c.id !== "other").map((c) => {
    const kws = c.keywords.map((k) => ({ k, t: tokens(k), c: compact(k) }));
    const matched = new Set<string>();
    let score = 0;
    for (const q of qt) {
      let m = 0;
      for (const k of kws) for (const t of k.t) m = Math.max(m, termMatch(q, t));
      if (m > 0) { score += m; matched.add(q); }
    }
    for (const k of kws) if (k.c.length >= 5 && cq.includes(k.c)) score += 1.5;
    return { c, score, matched: [...matched] };
  }).sort((a, b) => b.score - a.score);
  const top = scored[0];
  const other = GRIEVANCE_BY_ID["other"];
  if (!top || top.score < 1) return { category: other, confidence: "low", alternatives: scored.slice(0, 2).map((s) => s.c), matched: [] };
  const second = scored[1]?.score ?? 0;
  const confidence = top.score >= 2.5 && top.score >= second * 1.5 ? "high" : top.score >= 1.5 ? "medium" : "low";
  return { category: top.c, confidence, alternatives: scored.slice(1).filter((s) => s.score >= 1).slice(0, 2).map((s) => s.c), matched: top.matched };
}

export const ComplaintInput = z.object({
  categoryId: z.string().min(1).max(40),
  lang: z.enum(["en", "hi"]).default("en"),
  name: z.string().trim().max(120).optional(),
  address: z.string().trim().max(300).optional(),
  district: z.string().trim().max(80).optional(),
  accountOrRef: z.string().trim().max(60).optional(),
  dateOfIssue: z.string().trim().max(40).optional(),
  description: z.string().trim().min(10, "Describe the problem in at least a few words").max(2000),
  previousComplaint: z.string().trim().max(200).optional(),
  desiredResolution: z.string().trim().max(400).optional(),
});
export type ComplaintInputT = z.infer<typeof ComplaintInput>;
export interface Complaint {
  categoryId: string; subject: string; body: string; text: string; missing: string[];
  checklist: Bi[]; authority: Bi; channels: GrievanceCategory["channels"]; escalation?: Bi; caveat?: Bi; verification: GrievanceCategory["verification"];
  contacts: { value: string; label: Bi }[];
}

/** A template-built complaint. The text is exactly what the person typed plus fixed wording, so nothing is invented. */
export function generateComplaint(input: ComplaintInputT): Complaint {
  const cat = GRIEVANCE_BY_ID[input.categoryId];
  if (!cat) throw new InputError("categoryId: unknown category", "categoryId");
  const hi = input.lang === "hi";
  const ph = (en: string, h: string) => `[${hi ? h : en}]`;
  const missing: string[] = [];
  const name = input.name || (missing.push("name"), ph("your name", "आपका नाम"));
  const addr = input.address || (missing.push("address"), ph("your address", "आपका पता"));
  const authority = hi ? cat.authority.hi : cat.authority.en;
  const subject = hi ? `शिकायत: ${cat.name.hi}${input.district ? ` (${input.district})` : ""}` : `Complaint: ${cat.name.en}${input.district ? ` (${input.district})` : ""}`;
  const lines: string[] = [];
  lines.push(hi ? `सेवा में,\n${authority}` : `To,\n${authority}`, "");
  lines.push(`${hi ? "विषय" : "Subject"}: ${subject}`, "");
  lines.push(hi ? "महोदय/महोदया," : "Sir/Madam,", "");
  lines.push(hi ? `मैं, ${name}, ${addr} का निवासी/निवासिनी, यह शिकायत दर्ज कराना चाहता/चाहती हूँ।` : `I, ${name}, resident of ${addr}, wish to register the following complaint.`, "");
  if (input.accountOrRef) lines.push(`${hi ? "खाता / संदर्भ संख्या" : "Account / reference number"}: ${input.accountOrRef}`);
  if (input.dateOfIssue) lines.push(`${hi ? "समस्या की तिथि" : "Date the problem began"}: ${input.dateOfIssue}`);
  if (input.accountOrRef || input.dateOfIssue) lines.push("");
  lines.push(input.description, "");
  if (input.previousComplaint) lines.push(hi ? `इससे पहले मैंने शिकायत दर्ज कराई थी। संदर्भ: ${input.previousComplaint}। अब तक समाधान नहीं हुआ।` : `I had already complained earlier. Reference: ${input.previousComplaint}. The problem has not been resolved.`, "");
  lines.push(input.desiredResolution ? (hi ? `अनुरोध: ${input.desiredResolution}` : `Request: ${input.desiredResolution}`) : hi ? "अनुरोध है कि कृपया इस मामले की जाँच कर शीघ्र उचित कार्रवाई करें और मुझे सूचित करें।" : "I request you to look into this matter, take appropriate action at the earliest and inform me of the outcome.", "");
  lines.push(hi ? "धन्यवाद।" : "Thank you.", "", name);
  const body = lines.join("\n");
  const checklist: Bi[] = [
    { en: "Your full name, address and mobile number", hi: "आपका पूरा नाम, पता और मोबाइल नंबर" },
    { en: "Account, consumer, ration card or reference number related to the problem", hi: "समस्या से जुड़ा खाता, उपभोक्ता, राशन कार्ड या संदर्भ संख्या" },
    { en: "Dates and any earlier complaint numbers", hi: "तिथियाँ और पहले की शिकायतों के नंबर" },
    { en: "Photos, bills or receipts that support your complaint", hi: "आपकी शिकायत का समर्थन करने वाले फोटो, बिल या रसीदें" },
  ];
  const contacts = (DEPT_BY_ID[cat.departmentId]?.contacts ?? []).map((c) => ({ value: c.value, label: c.label }));
  return { categoryId: cat.id, subject, body, text: body, missing, checklist, authority: cat.authority, channels: cat.channels, escalation: cat.escalation, caveat: cat.caveat, verification: cat.verification, contacts };
}
