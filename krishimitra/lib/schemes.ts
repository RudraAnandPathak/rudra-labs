import type { Bi } from "./i18n";
import { b } from "./i18n";
import { SCHEMES, type Scheme } from "./data/schemes";

export type Tri = "yes" | "no" | "unsure";
export interface EligibilityInput {
  ownsLand: Tri;
  tenantOrSharecropper: Tri;
  landHectares?: number | null;
  hasBankAccount: Tri;
  hasAadhaar: Tri;
  isInstitutionalOrIncomeTaxPayer: Tri; // institutional landholder, constitutional post holder, or income-tax payer
  growsNotifiedCrop: Tri;
  hasInfrastructureProject: Tri;
  interestedInMicroIrrigation: Tri;
}
export type Outcome = "likely" | "possible" | "unlikely" | "need_info";
export interface SchemeCheck {
  scheme: Scheme;
  outcome: Outcome;
  reasons: Bi[];
  missing: Bi[];
}
export const OUTCOME_LABEL: Record<Outcome, Bi> = {
  likely: b("You may qualify", "आप पात्र हो सकते हैं"),
  possible: b("You might qualify, check details", "शायद पात्र हों, विवरण जाँचें"),
  unlikely: b("You may not qualify", "शायद पात्र नहीं"),
  need_info: b("Need more information", "और जानकारी चाहिए"),
};
export const ELIGIBILITY_DISCLAIMER = b(
  "This is preliminary guidance from the answers you gave. It is not an official eligibility decision. Only the scheme authority can decide.",
  "यह आपके उत्तरों पर आधारित प्रारंभिक मार्गदर्शन है। यह आधिकारिक पात्रता निर्णय नहीं है। निर्णय केवल योजना प्राधिकरण करता है।",
);
const Q = {
  ownsLand: b("Does your family own cultivable land in your name or family record?", "क्या परिवार के नाम खेती योग्य भूमि है?"),
  bank: b("Do you have a bank account?", "क्या आपका बैंक खाता है?"),
  aadhaar: b("Do you have Aadhaar?", "क्या आपके पास आधार है?"),
  excl: b("Is the landholder an institution, a constitutional post holder, or an income-tax payer?", "क्या भूमिधारक संस्था, संवैधानिक पद धारक या आयकर दाता है?"),
  crop: b("Are you growing a crop notified for insurance in your area?", "क्या आप अपने क्षेत्र की बीमा-अधिसूचित फसल उगा रहे हैं?"),
  project: b("Do you have a bankable project for storage, processing or similar infrastructure?", "क्या आपके पास भंडारण, प्रसंस्करण जैसे ढाँचे की बैंक-योग्य परियोजना है?"),
  micro: b("Do you plan drip or sprinkler irrigation?", "क्या आप ड्रिप या फव्वारा सिंचाई की योजना बना रहे हैं?"),
};

export function checkEligibility(i: EligibilityInput): SchemeCheck[] {
  if (i.landHectares != null && !(i.landHectares >= 0 && i.landHectares <= 10000)) throw new Error("Land size must be between 0 and 10000 hectares.");
  const farmer = i.ownsLand === "yes" || i.tenantOrSharecropper === "yes";
  return SCHEMES.map((scheme) => {
    const reasons: Bi[] = [];
    const missing: Bi[] = [];
    let outcome: Outcome = "possible";
    switch (scheme.id) {
      case "pm-kisan":
        if (i.ownsLand === "no") { outcome = "unlikely"; reasons.push(b("The scheme is for families that hold cultivable land. Tenants without land in the family name are generally not covered.", "योजना खेती योग्य भूमि वाले परिवारों के लिए है। परिवार के नाम भूमि न होने पर काश्तकार आमतौर पर शामिल नहीं।")); }
        else if (i.isInstitutionalOrIncomeTaxPayer === "yes") { outcome = "unlikely"; reasons.push(b("These categories are excluded under the scheme guidelines.", "ये श्रेणियाँ योजना के दिशानिर्देशों में बाहर हैं।")); }
        else if (i.ownsLand === "yes" && i.isInstitutionalOrIncomeTaxPayer === "no") { outcome = "likely"; reasons.push(b("You hold land and do not fall in an excluded category, based on your answers.", "आपके उत्तरों के अनुसार आपके पास भूमि है और आप बाहर की श्रेणी में नहीं।")); if (i.hasBankAccount !== "yes") missing.push(Q.bank); if (i.hasAadhaar !== "yes") missing.push(Q.aadhaar); }
        else { outcome = "need_info"; if (i.ownsLand === "unsure") missing.push(Q.ownsLand); if (i.isInstitutionalOrIncomeTaxPayer === "unsure") missing.push(Q.excl); }
        break;
      case "pmfby":
        if (!farmer && i.ownsLand === "no" && i.tenantOrSharecropper === "no") { outcome = "unlikely"; reasons.push(b("You need to be cultivating land, as owner, tenant or sharecropper.", "आपको भूमि पर खेती करनी होगी, मालिक, काश्तकार या बटाईदार के रूप में।")); }
        else if (i.growsNotifiedCrop === "yes") { outcome = "likely"; reasons.push(b("You grow a notified crop. Check the enrolment cut-off date for this season.", "आप अधिसूचित फसल उगा रहे हैं। इस मौसम की नामांकन अंतिम तिथि देखें।")); }
        else if (i.growsNotifiedCrop === "no") { outcome = "unlikely"; reasons.push(b("Cover is for notified crops only.", "बीमा केवल अधिसूचित फसलों के लिए है।")); }
        else { outcome = "need_info"; missing.push(Q.crop); }
        break;
      case "kcc":
        if (farmer) { outcome = "likely"; reasons.push(b("Owners, tenants and sharecroppers can apply. The bank decides the limit and approval.", "मालिक, काश्तकार और बटाईदार आवेदन कर सकते हैं। सीमा और मंज़ूरी बैंक तय करता है।")); }
        else if (i.ownsLand === "no" && i.tenantOrSharecropper === "no") { outcome = "possible"; reasons.push(b("Groups of farmers and activities such as animal husbandry and fisheries may be covered. Ask the bank.", "किसानों के समूह और पशुपालन, मत्स्य जैसी गतिविधियाँ शामिल हो सकती हैं। बैंक से पूछें।")); }
        else { outcome = "need_info"; missing.push(Q.ownsLand); }
        break;
      case "shc":
        outcome = "likely"; reasons.push(b("The scheme is open to farmers.", "योजना किसानों के लिए खुली है।"));
        break;
      case "pmksy":
        if (i.interestedInMicroIrrigation === "yes" && farmer) { outcome = "likely"; reasons.push(b("You plan micro-irrigation. Subsidy depends on your state's rules.", "आप सूक्ष्म सिंचाई की योजना बना रहे हैं। सब्सिडी आपके राज्य के नियमों पर निर्भर है।")); }
        else if (i.interestedInMicroIrrigation === "no") { outcome = "unlikely"; reasons.push(b("This component supports micro-irrigation systems.", "यह घटक सूक्ष्म सिंचाई प्रणाली के लिए है।")); }
        else { outcome = "need_info"; missing.push(Q.micro); }
        break;
      case "aif":
        if (i.hasInfrastructureProject === "yes") { outcome = "possible"; reasons.push(b("You have a project. The bank will assess whether it is bankable and eligible.", "आपके पास परियोजना है। बैंक देखेगा कि वह बैंक-योग्य और पात्र है या नहीं।")); }
        else if (i.hasInfrastructureProject === "no") { outcome = "unlikely"; reasons.push(b("The fund finances infrastructure projects, not routine cultivation costs.", "कोष बुनियादी ढाँचा परियोजनाओं के लिए है, सामान्य खेती के खर्च के लिए नहीं।")); }
        else { outcome = "need_info"; missing.push(Q.project); }
        break;
    }
    return { scheme, outcome, reasons, missing };
  });
}
export function filterSchemes(query: string, category: string | null): Scheme[] {
  const q = query.trim().toLowerCase();
  return SCHEMES.filter((s) => (!category || s.category === category) && (!q || [s.short, s.name.en, s.name.hi, s.summary.en, s.summary.hi].some((t) => t.toLowerCase().includes(q))));
}
