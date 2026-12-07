import type { Bi } from "../i18n";
import { normalize } from "./text";

export interface FormSection { title: string; excerpt: string; lines: number }
export interface FormField { label: string; line: number }
export interface FormTerm { term: string; meaning: Bi }
export interface FormAnalysis { sections: FormSection[]; fields: FormField[]; terms: FormTerm[]; characters: number; lines: number }

/** General-knowledge meanings of common form words, written for this app. They explain words, not legal effect. */
const GLOSSARY: { keys: string[]; term: string; meaning: Bi }[] = [
  { keys: ["affidavit", "शपथ पत्र", "शपथपत्र", "हलफनामा"], term: "Affidavit / शपथ पत्र", meaning: { en: "A written statement you sign and swear is true, usually before a notary or magistrate.", hi: "आपके द्वारा हस्ताक्षरित लिखित बयान जिसे आप सच होने की शपथ के साथ देते हैं, आमतौर पर नोटरी या मजिस्ट्रेट के सामने।" } },
  { keys: ["self-declaration", "self declaration", "self-certified", "self certified", "स्वघोषणा", "स्वयं घोषणा", "स्वप्रमाणित", "स्वयं प्रमाणित"], term: "Self-declaration / स्वघोषणा", meaning: { en: "A statement made and signed by you about your own details, without another authority certifying it.", hi: "आपके द्वारा अपने विवरण के बारे में दिया और हस्ताक्षरित कथन, जिसे कोई अन्य प्राधिकारी प्रमाणित नहीं करता।" } },
  { keys: ["attested", "self-attested", "self attested", "सत्यापित प्रति", "स्वप्रमाणित प्रति", "अभिप्रमाणित"], term: "Attested copy / प्रमाणित प्रति", meaning: { en: "A photocopy signed to say it matches the original. Self-attested means you sign it yourself. Check which one the form asks for.", hi: "फोटोकॉपी जिस पर मूल से मिलान का हस्ताक्षर होता है। स्वप्रमाणित का मतलब आप स्वयं हस्ताक्षर करते हैं। देखें फॉर्म में कौन-सा माँगा है।" } },
  { keys: ["domicile", "निवास प्रमाणपत्र", "मूल निवास", "अधिवास"], term: "Domicile / निवास", meaning: { en: "Your place of permanent residence in a state.", hi: "किसी राज्य में आपका स्थायी निवास स्थान।" } },
  { keys: ["applicant", "आवेदक"], term: "Applicant / आवेदक", meaning: { en: "The person applying. Sometimes this differs from the person the certificate is for, such as a parent applying for a child.", hi: "आवेदन करने वाला व्यक्ति। कभी यह उस व्यक्ति से अलग होता है जिसका प्रमाणपत्र बनना है, जैसे बच्चे के लिए माता-पिता।" } },
  { keys: ["guardian", "संरक्षक", "अभिभावक"], term: "Guardian / अभिभावक", meaning: { en: "An adult legally responsible for a minor or a person who cannot act for themselves.", hi: "नाबालिग या स्वयं कार्य न कर सकने वाले व्यक्ति के लिए कानूनी रूप से जिम्मेदार वयस्क।" } },
  { keys: ["annual income", "वार्षिक आय"], term: "Annual income / वार्षिक आय", meaning: { en: "Total income of the family over one year, from all sources. The form says whose income counts.", hi: "सभी स्रोतों से परिवार की एक वर्ष की कुल आय। फॉर्म बताता है किसकी आय गिनी जाती है।" } },
  { keys: ["aadhaar", "आधार"], term: "Aadhaar / आधार", meaning: { en: "The 12-digit identity number issued by UIDAI. Enter it only on forms from the official department.", hi: "यूआईडीएआई द्वारा जारी 12 अंकों की पहचान संख्या। इसे केवल आधिकारिक विभाग के फॉर्म में भरें।" } },
  { keys: ["ration card", "राशन कार्ड"], term: "Ration card / राशन कार्ड", meaning: { en: "A household card for subsidised foodgrains. Many forms also accept it as proof of address or family details.", hi: "सब्सिडी वाले अनाज का परिवार कार्ड। कई फॉर्म इसे पते या परिवार के विवरण के प्रमाण के रूप में लेते हैं।" } },
  { keys: ["tehsil", "tahsil", "तहसील"], term: "Tehsil / तहसील", meaning: { en: "A sub-district revenue office. Many certificates are issued or verified there.", hi: "उप-जिला स्तर का राजस्व कार्यालय। कई प्रमाणपत्र वहीं जारी या सत्यापित होते हैं।" } },
  { keys: ["gram pradhan", "ग्राम प्रधान", "gram panchayat", "ग्राम पंचायत"], term: "Gram Pradhan / ग्राम प्रधान", meaning: { en: "The elected head of a village panchayat. Some forms need a letter from them.", hi: "ग्राम पंचायत का निर्वाचित प्रमुख। कुछ फॉर्म में उनका पत्र चाहिए होता है।" } },
  { keys: ["verification", "सत्यापन"], term: "Verification / सत्यापन", meaning: { en: "The authority checking that your details and documents are genuine.", hi: "प्राधिकारी द्वारा यह जाँच कि आपके विवरण और दस्तावेज़ सही हैं।" } },
  { keys: ["undertaking", "वचनबद्धता", "अंडरटेकिंग"], term: "Undertaking / वचनबद्धता", meaning: { en: "A written promise to do, or not do, something. Read it fully before signing.", hi: "कुछ करने या न करने का लिखित वचन। हस्ताक्षर से पहले पूरा पढ़ें।" } },
  { keys: ["notary", "नोटरी"], term: "Notary / नोटरी", meaning: { en: "A person authorised to witness and certify signatures and documents.", hi: "हस्ताक्षर और दस्तावेज़ों को देखने और प्रमाणित करने के लिए अधिकृत व्यक्ति।" } },
  { keys: ["enclosures", "enclosed", "annexure", "संलग्नक", "संलग्न", "अनुलग्नक"], term: "Enclosures / संलग्नक", meaning: { en: "Documents you attach to the form. The form usually lists which ones.", hi: "फॉर्म के साथ लगाए जाने वाले दस्तावेज़। फॉर्म में आमतौर पर बताया होता है।" } },
  { keys: ["acknowledgement", "acknowledgment", "पावती", "प्राप्ति रसीद"], term: "Acknowledgement / पावती", meaning: { en: "A receipt that shows the office received your application. Keep it.", hi: "रसीद जो दिखाती है कि कार्यालय को आपका आवेदन मिला। इसे सँभालकर रखें।" } },
  { keys: ["category", "caste", "जाति", "श्रेणी", "वर्ग"], term: "Category / श्रेणी", meaning: { en: "The social category you belong to, as recorded in your certificate. Enter exactly what your certificate says.", hi: "आपका सामाजिक वर्ग, जैसा आपके प्रमाणपत्र में दर्ज है। वही लिखें जो प्रमाणपत्र में है।" } },
  { keys: ["permanent address", "स्थायी पता"], term: "Permanent address / स्थायी पता", meaning: { en: "The address you consider your lasting home. It can differ from where you live now.", hi: "वह पता जिसे आप अपना स्थायी घर मानते हैं। यह आपके वर्तमान निवास से अलग हो सकता है।" } },
  { keys: ["date of birth", "dob", "जन्म तिथि", "जन्म की तारीख"], term: "Date of birth / जन्म तिथि", meaning: { en: "Write it exactly as on your age proof.", hi: "इसे वैसे ही लिखें जैसे आपके आयु प्रमाण में है।" } },
];

export function explainTerms(text: string): FormTerm[] {
  const n = normalize(text);
  const out: FormTerm[] = [];
  for (const g of GLOSSARY) if (g.keys.some((k) => n.includes(normalize(k)))) out.push({ term: g.term, meaning: g.meaning });
  return out;
}

const HEADING = /^(?:part|section|annexure|schedule|appendix|declaration|instructions?|particulars|details|certificate|undertaking|verification|enclosures?|भाग|खंड|अनुलग्नक|घोषणा|निर्देश|विवरण|प्रमाणपत्र|वचनबद्धता|सत्यापन|संलग्न)\b/i;
const FIELD = /^(?:\(?\d+[.)]\)?\s*)?([^:_\n]{2,70}?)\s*(?::|_{3,}|\.{4,})\s*(?:_{2,}|\.{2,}|-{2,})?\s*$/;

export function analyzeFormText(text: string): FormAnalysis {
  const lines = text.split(/\r?\n/).map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean);
  const sections: FormSection[] = [];
  const fields: FormField[] = [];
  let cur: { title: string; body: string[] } | null = null;
  const flush = () => { if (cur) { sections.push({ title: cur.title, excerpt: cur.body.join(" ").slice(0, 400), lines: cur.body.length }); } };
  lines.forEach((l, i) => {
    const letters = l.replace(/[^\p{L}]/gu, "");
    const isUpper = letters.length >= 4 && l === l.toUpperCase() && l.length <= 80;
    const isHeading = l.length <= 80 && (HEADING.test(l) || isUpper || /^\d+(\.\d+)*[.)]\s+\S.{2,60}$/.test(l) && !FIELD.test(l) && !/[.;,]$/.test(l));
    const f = l.match(FIELD);
    if (f && f[1].trim().length >= 3 && !isUpper) fields.push({ label: f[1].trim(), line: i + 1 });
    if (isHeading && !f) { flush(); cur = { title: l.replace(/[:.]+$/, ""), body: [] }; }
    else if (cur) cur.body.push(l);
    else if (!sections.length) cur = { title: "", body: [l] };
  });
  flush();
  const named = sections.map((s, i) => (s.title ? s : { ...s, title: i === 0 ? "" : s.title }));
  return { sections: named.slice(0, 40), fields: fields.slice(0, 80), terms: explainTerms(text), characters: text.length, lines: lines.length };
}
