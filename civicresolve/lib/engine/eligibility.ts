import { z } from "zod";
import type { Bi } from "../i18n";
import type { Rule, RuleField, Service, Stated } from "../data/types";
import { InputError } from "../errors";

export type EligibilityStatus = "potentially_eligible" | "ineligible" | "more_info_needed" | "needs_official_verification";
export interface EligibilityProfile {
  residentOfUP?: boolean; ageYears?: number; landholdingFamily?: boolean; landHectares?: number; inLandRecords2019?: boolean;
  institutionalLandholder?: boolean; constitutionalPostHolder?: boolean; govtServiceOrPensioner?: boolean; coveredOtherSocialSecurity?: boolean; learnerLicenceDays?: number;
}
export const ProfileSchema = z.object({
  residentOfUP: z.boolean().optional(),
  ageYears: z.number().int().min(0).max(120).optional(),
  landholdingFamily: z.boolean().optional(),
  landHectares: z.number().min(0).max(100000).optional(),
  inLandRecords2019: z.boolean().optional(),
  institutionalLandholder: z.boolean().optional(),
  constitutionalPostHolder: z.boolean().optional(),
  govtServiceOrPensioner: z.boolean().optional(),
  coveredOtherSocialSecurity: z.boolean().optional(),
  learnerLicenceDays: z.number().int().min(0).max(40000).optional(),
}).strict();

export type CheckResult = "pass" | "fail" | "unknown";
export interface RuleCheck { ruleId: string; field: RuleField; label: Bi; result: CheckResult; exceptions: boolean; src: string[] }
export interface EligibilityResult {
  serviceId: string; status: EligibilityStatus; headline: Bi; explanation: Bi[]; checks: RuleCheck[];
  missing: RuleField[]; conflicts: Bi[]; statedCriteria: Stated[]; officialCheckUrl?: string;
}

const bi = (en: string, hi: string): Bi => ({ en, hi });

/** Contradictions in what the person entered. Returned, never silently resolved. */
export function findConflicts(p: EligibilityProfile): Bi[] {
  const out: Bi[] = [];
  if (p.landholdingFamily === false && (p.landHectares ?? 0) > 0) out.push(bi("You said your family holds no land, but you also entered a land size above zero.", "आपने कहा कि परिवार के पास भूमि नहीं है, पर भूमि का आकार शून्य से अधिक दर्ज किया।"));
  if (p.landholdingFamily === true && p.landHectares === 0) out.push(bi("You said your family holds land, but the land size is zero.", "आपने कहा कि परिवार के पास भूमि है, पर भूमि का आकार शून्य है।"));
  if (p.landholdingFamily === false && p.inLandRecords2019 === true) out.push(bi("You said your name is in the 2019 land records, but also that your family holds no land.", "आपने कहा कि आपका नाम 2019 के भूमि अभिलेखों में है, पर यह भी कि परिवार के पास भूमि नहीं है।"));
  if (p.ageYears !== undefined && p.learnerLicenceDays !== undefined && p.learnerLicenceDays > p.ageYears * 366) out.push(bi("Your learner's licence is older than your age allows.", "आपका लर्निंग लाइसेंस आपकी आयु से अधिक पुराना है।"));
  return out;
}

function evalRule(r: Rule, p: EligibilityProfile): CheckResult {
  const v = p[r.field as keyof EligibilityProfile];
  if (v === undefined) return "unknown";
  switch (r.op) {
    case "truthy": return v ? "pass" : "fail";
    case "falsy": return v ? "fail" : "pass";
    case "eq": return v === r.value ? "pass" : "fail";
    case "gte": return (v as number) >= (r.value as number) ? "pass" : "fail";
    case "lte": return (v as number) <= (r.value as number) ? "pass" : "fail";
    case "gt": return (v as number) > (r.value as number) ? "pass" : "fail";
    case "lt": return (v as number) < (r.value as number) ? "pass" : "fail";
  }
}

/**
 * Rule-based check against criteria that an official source states. It never guesses. A pass is
 * called "potentially eligible" only when the dataset says the rules capture every stated criterion.
 */
export function checkEligibility(service: Service, raw: EligibilityProfile): EligibilityResult {
  const parsed = ProfileSchema.safeParse(raw);
  if (!parsed.success) throw new InputError(`${parsed.error.issues[0]?.path.join(".") || "profile"}: ${parsed.error.issues[0]?.message ?? "invalid"}`);
  const p = parsed.data;
  const conflicts = findConflicts(p);
  const checks: RuleCheck[] = service.rules.map((r) => ({ ruleId: r.id, field: r.field, label: r.label, result: evalRule(r, p), exceptions: Boolean(r.exceptions), src: r.src }));
  const base = { serviceId: service.id, checks, conflicts, statedCriteria: service.eligibilityText, officialCheckUrl: service.portalUrl };
  const missing = [...new Set(checks.filter((c) => c.result === "unknown").map((c) => c.field))];

  if (conflicts.length) return { ...base, status: "more_info_needed", missing, headline: bi("Your answers contradict each other", "आपके उत्तर आपस में मेल नहीं खाते"), explanation: [...conflicts, bi("Correct these answers and check again.", "इन उत्तरों को सुधारकर फिर जाँचें।")] };
  if (!service.rules.length) return { ...base, status: "needs_official_verification", missing: [], headline: bi("This needs the official authority to decide", "इसका निर्णय आधिकारिक प्राधिकारी करेगा"), explanation: [bi("We have no rules we can check automatically for this service. The criteria stated by the official sources are listed below. Confirm with the official portal or office.", "इस सेवा के लिए हमारे पास स्वचालित जाँच के नियम नहीं हैं। आधिकारिक स्रोतों में बताए मानदंड नीचे हैं। आधिकारिक पोर्टल या कार्यालय से पुष्टि करें।")] };

  const hardFail = checks.filter((c) => c.result === "fail" && !c.exceptions);
  const softFail = checks.filter((c) => c.result === "fail" && c.exceptions);
  if (hardFail.length) return { ...base, status: "ineligible", missing, headline: bi("You do not meet a stated criterion", "आप एक बताए गए मानदंड को पूरा नहीं करते"), explanation: hardFail.map((c) => bi(`Not met: ${c.label.en}.`, `पूरा नहीं: ${c.label.hi}।`)).concat([bi("This is based on the criteria published by the official sources. The authority's decision is final.", "यह आधिकारिक स्रोतों में प्रकाशित मानदंडों पर आधारित है। प्राधिकारी का निर्णय अंतिम है।")]) };
  if (softFail.length) return { ...base, status: "needs_official_verification", missing, headline: bi("An exclusion may apply, and the official rules list exceptions", "एक अपवर्जन लागू हो सकता है, और आधिकारिक नियमों में अपवाद सूचीबद्ध हैं"), explanation: softFail.map((c) => bi(`Check with the official authority: ${c.label.en}.`, `आधिकारिक प्राधिकारी से जाँचें: ${c.label.hi}।`)) };
  if (missing.length) return { ...base, status: "more_info_needed", missing, headline: bi("We need a few more answers", "कुछ और उत्तर चाहिए"), explanation: [bi(`${missing.length} criteria could not be checked because the answers are missing.`, `${missing.length} मानदंड जाँचे नहीं जा सके क्योंकि उत्तर उपलब्ध नहीं हैं।`)] };
  if (!service.rulesComplete) return { ...base, status: "needs_official_verification", missing, headline: bi("You meet the criteria we can check, but the authority decides", "आप हमारे जाँचे जा सकने वाले मानदंड पूरे करते हैं, पर निर्णय प्राधिकारी का है"), explanation: [bi("Every rule we could check passed. The official sources state further conditions that depend on records only the authority can see.", "हमारे जाँचे जा सकने वाले सभी नियम पूरे हुए। आधिकारिक स्रोत और शर्तें बताते हैं जो केवल प्राधिकारी के रिकॉर्ड पर निर्भर हैं।")] };
  return { ...base, status: "potentially_eligible", missing, headline: bi("You appear to meet the stated criteria", "आप बताए गए मानदंड पूरे करते प्रतीत होते हैं"), explanation: [bi("Every stated criterion passed. This is not an approval: the authority verifies your documents and decides.", "सभी बताए मानदंड पूरे हुए। यह स्वीकृति नहीं है: प्राधिकारी आपके दस्तावेज़ों की जाँच कर निर्णय लेता है।")] };
}
