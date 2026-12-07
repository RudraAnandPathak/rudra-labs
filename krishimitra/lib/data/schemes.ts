import type { Bi, } from "../i18n";
import { b } from "../i18n";

export type SchemeLevel = "central";
export type SchemeCategory = "income" | "insurance" | "credit" | "soil" | "irrigation" | "infrastructure";
export const SCHEME_CATEGORIES: { id: SchemeCategory; label: Bi }[] = [
  { id: "income", label: b("Income support", "आय सहायता") },
  { id: "insurance", label: b("Crop insurance", "फसल बीमा") },
  { id: "credit", label: b("Credit", "ऋण") },
  { id: "soil", label: b("Soil health", "मिट्टी स्वास्थ्य") },
  { id: "irrigation", label: b("Irrigation", "सिंचाई") },
  { id: "infrastructure", label: b("Infrastructure finance", "बुनियादी ढाँचा वित्त") },
];

export interface Scheme {
  id: string;
  name: Bi;
  short: string;
  level: SchemeLevel;
  category: SchemeCategory;
  summary: Bi;
  /** Benefit facts stated only where they are widely published and stable. Otherwise the portal is the source. */
  benefit: Bi;
  eligibilityText: Bi[];
  documents: Bi[];
  howToApply: Bi[];
  officialLinks: { label: Bi; url: string }[];
  /** Date the entry was compiled from public descriptions. Not a live verification. */
  compiled: string;
}

const doc = (en: string, hi: string) => b(en, hi);
export const SCHEMES: Scheme[] = [
  {
    id: "pm-kisan", short: "PM-KISAN", level: "central", category: "income", compiled: "2026-12",
    name: b("Pradhan Mantri Kisan Samman Nidhi (PM-KISAN)", "प्रधानमंत्री किसान सम्मान निधि (पीएम-किसान)"),
    summary: b("Direct income support to landholding farmer families, paid into the bank account.", "भूमिधारक किसान परिवारों को सीधे बैंक खाते में आय सहायता।"),
    benefit: b("₹6,000 per year in three instalments, as published by the scheme. Check the portal for the current instalment status.", "योजना के अनुसार प्रति वर्ष ₹6,000, तीन किस्तों में। वर्तमान किस्त की स्थिति पोर्टल पर देखें।"),
    eligibilityText: [
      b("The family must hold cultivable land, as recorded in land records.", "परिवार के पास भू-अभिलेख में दर्ज खेती योग्य भूमि होनी चाहिए।"),
      b("Institutional landholders, serving or retired holders of high constitutional posts and income-tax payers are excluded under the scheme guidelines.", "संस्थागत भूमिधारक, उच्च संवैधानिक पदों के वर्तमान या सेवानिवृत्त धारक और आयकर दाता योजना के दिशानिर्देशों में बाहर हैं।"),
      b("A bank account (linked for direct transfer) is needed.", "सीधे हस्तांतरण के लिए जुड़ा बैंक खाता चाहिए।"),
    ],
    documents: [doc("Aadhaar", "आधार"), doc("Land ownership record", "भूमि स्वामित्व अभिलेख"), doc("Bank account details", "बैंक खाते का विवरण")],
    howToApply: [b("Register on the PM-KISAN portal (self-registration) or through the nearest Common Service Centre or local agriculture/revenue officer.", "पीएम-किसान पोर्टल पर स्वयं पंजीकरण करें या नज़दीकी कॉमन सर्विस सेंटर या स्थानीय कृषि/राजस्व अधिकारी से कराएँ।"), b("Complete eKYC as required on the portal.", "पोर्टल पर माँगे अनुसार eKYC पूरा करें।")],
    officialLinks: [{ label: b("PM-KISAN official portal", "पीएम-किसान आधिकारिक पोर्टल"), url: "https://pmkisan.gov.in" }],
  },
  {
    id: "pmfby", short: "PMFBY", level: "central", category: "insurance", compiled: "2026-12",
    name: b("Pradhan Mantri Fasal Bima Yojana (PMFBY)", "प्रधानमंत्री फसल बीमा योजना (पीएमएफबीवाई)"),
    summary: b("Insurance against crop loss from natural calamities, pests and diseases, for notified crops in notified areas.", "प्राकृतिक आपदा, कीट और रोग से फसल नुकसान का बीमा, अधिसूचित क्षेत्रों की अधिसूचित फसलों के लिए।"),
    benefit: b("The farmer pays a capped premium: 2% of the sum insured for Kharif food grain and oilseed crops, 1.5% for Rabi, and 5% for annual commercial and horticultural crops. The rest is shared by governments. Confirm current rates and cut-off dates on the portal for your season.", "किसान सीमित प्रीमियम देता है: खरीफ अनाज और तिलहन पर बीमित राशि का 2%, रबी पर 1.5%, और वार्षिक वाणिज्यिक व बागवानी फसलों पर 5%। शेष सरकारें वहन करती हैं। अपने मौसम के लिए वर्तमान दरें और अंतिम तिथियाँ पोर्टल पर देखें।"),
    eligibilityText: [
      b("Farmers growing a notified crop in a notified area for the season, including sharecroppers and tenant farmers.", "अधिसूचित क्षेत्र में मौसम की अधिसूचित फसल उगाने वाले किसान, बटाईदार और काश्तकार सहित।"),
      b("Enrolment has a cut-off date for each season. Missing it means no cover for that season.", "हर मौसम की नामांकन की अंतिम तिथि होती है। चूकने पर उस मौसम का बीमा नहीं मिलता।"),
    ],
    documents: [doc("Aadhaar", "आधार"), doc("Bank account details", "बैंक खाते का विवरण"), doc("Land record or tenancy/sharecropping proof", "भूमि अभिलेख या काश्तकारी/बटाईदारी का प्रमाण"), doc("Sowing declaration", "बुवाई की घोषणा")],
    howToApply: [b("Through your bank (loanee farmers are usually enrolled by the bank), a Common Service Centre, an insurance company agent or the national crop insurance portal.", "अपने बैंक (ऋणी किसानों का नामांकन बैंक करता है), कॉमन सर्विस सेंटर, बीमा कंपनी एजेंट या राष्ट्रीय फसल बीमा पोर्टल से।")],
    officialLinks: [{ label: b("PMFBY official portal", "पीएमएफबीवाई आधिकारिक पोर्टल"), url: "https://pmfby.gov.in" }],
  },
  {
    id: "kcc", short: "KCC", level: "central", category: "credit", compiled: "2026-12",
    name: b("Kisan Credit Card (KCC)", "किसान क्रेडिट कार्ड (केसीसी)"),
    summary: b("A revolving credit facility from banks for crop cultivation and related farm needs.", "फसल की खेती और संबंधित ज़रूरतों के लिए बैंकों की घूमती हुई ऋण सुविधा।"),
    benefit: b("Credit limit, interest rate and any interest subvention are set by the bank and by government instructions that change over time. Ask the bank for the current terms in writing.", "ऋण सीमा, ब्याज दर और ब्याज छूट बैंक और समय-समय पर बदलने वाले सरकारी निर्देशों से तय होती है। वर्तमान शर्तें बैंक से लिखित में पूछें।"),
    eligibilityText: [
      b("Farmers who own land, tenant farmers, oral lessees, sharecroppers and self-help or joint liability groups of farmers. Activities related to animal husbandry and fisheries are also covered under the scheme.", "भूमि के मालिक किसान, काश्तकार, मौखिक पट्टेदार, बटाईदार और किसानों के स्वयं सहायता या संयुक्त देयता समूह। पशुपालन और मत्स्य गतिविधियाँ भी योजना में शामिल हैं।"),
    ],
    documents: [doc("Identity and address proof (Aadhaar)", "पहचान और पते का प्रमाण (आधार)"), doc("Land record or tenancy proof", "भूमि अभिलेख या काश्तकारी का प्रमाण"), doc("Passport photograph", "पासपोर्ट फ़ोटो"), doc("Bank's application form", "बैंक का आवेदन फ़ॉर्म")],
    howToApply: [b("Apply at a commercial bank, regional rural bank or cooperative bank branch. Some banks accept applications online.", "वाणिज्यिक बैंक, क्षेत्रीय ग्रामीण बैंक या सहकारी बैंक की शाखा में आवेदन करें। कुछ बैंक ऑनलाइन आवेदन भी लेते हैं।")],
    officialLinks: [{ label: b("Farmers Portal, Government of India", "किसान पोर्टल, भारत सरकार"), url: "https://farmer.gov.in" }, { label: b("Reserve Bank of India", "भारतीय रिज़र्व बैंक"), url: "https://www.rbi.org.in" }],
  },
  {
    id: "shc", short: "SHC", level: "central", category: "soil", compiled: "2026-12",
    name: b("Soil Health Card (SHC) scheme", "मृदा स्वास्थ्य कार्ड योजना"),
    summary: b("Soil testing with a card that reports nutrient status and recommends nutrient doses for your crops.", "मिट्टी की जाँच और ऐसा कार्ड जिसमें पोषक तत्वों की स्थिति और फसल के अनुसार खाद की सिफ़ारिश होती है।"),
    benefit: b("Soil sampling and the card are provided by the government through state agriculture departments. Ask your local agriculture office about current testing arrangements and any fees.", "मिट्टी का नमूना और कार्ड सरकार राज्य कृषि विभागों के माध्यम से देती है। वर्तमान जाँच व्यवस्था और शुल्क के बारे में स्थानीय कृषि कार्यालय से पूछें।"),
    eligibilityText: [b("Open to farmers. Samples are drawn from the farmer's field by the department or its agency.", "किसानों के लिए। नमूना विभाग या उसकी एजेंसी खेत से लेती है।")],
    documents: [doc("Farmer identity (Aadhaar)", "किसान की पहचान (आधार)"), doc("Plot or survey number", "खेत या खसरा संख्या")],
    howToApply: [b("Contact the local agriculture office or KVK to have the field sampled, or register on the Soil Health Card portal.", "खेत का नमूना कराने के लिए स्थानीय कृषि कार्यालय या KVK से संपर्क करें, या मृदा स्वास्थ्य कार्ड पोर्टल पर पंजीकरण करें।")],
    officialLinks: [{ label: b("Soil Health Card portal", "मृदा स्वास्थ्य कार्ड पोर्टल"), url: "https://soilhealth.dac.gov.in" }],
  },
  {
    id: "pmksy", short: "PMKSY", level: "central", category: "irrigation", compiled: "2026-12",
    name: b("Pradhan Mantri Krishi Sinchayee Yojana (PMKSY) - Per Drop More Crop", "प्रधानमंत्री कृषि सिंचाई योजना (पीएमकेएसवाई) - पर ड्रॉप मोर क्रॉप"),
    summary: b("Support for micro-irrigation (drip and sprinkler) and water use efficiency.", "सूक्ष्म सिंचाई (ड्रिप और फव्वारा) और जल उपयोग दक्षता के लिए सहायता।"),
    benefit: b("Subsidy rates and limits are decided by each state and differ by farmer category. Check the state's micro-irrigation portal or horticulture/agriculture office.", "सब्सिडी की दर और सीमा हर राज्य तय करता है और किसान श्रेणी के अनुसार अलग है। राज्य का सूक्ष्म सिंचाई पोर्टल या उद्यान/कृषि कार्यालय देखें।"),
    eligibilityText: [b("Farmers with land who install approved micro-irrigation systems. State rules decide the details.", "भूमि वाले किसान जो मान्य सूक्ष्म सिंचाई प्रणाली लगाते हैं। विवरण राज्य के नियम तय करते हैं।")],
    documents: [doc("Aadhaar", "आधार"), doc("Land record", "भूमि अभिलेख"), doc("Bank account details", "बैंक खाते का विवरण"), doc("Quotation from an approved supplier", "मान्य आपूर्तिकर्ता का कोटेशन")],
    howToApply: [b("Apply through the state's micro-irrigation portal or the district horticulture/agriculture office.", "राज्य के सूक्ष्म सिंचाई पोर्टल या ज़िला उद्यान/कृषि कार्यालय से आवेदन करें।")],
    officialLinks: [{ label: b("PMKSY, Department of Agriculture and Farmers Welfare", "पीएमकेएसवाई, कृषि एवं किसान कल्याण विभाग"), url: "https://pmksy.gov.in" }],
  },
  {
    id: "aif", short: "AIF", level: "central", category: "infrastructure", compiled: "2026-12",
    name: b("Agriculture Infrastructure Fund (AIF)", "कृषि अवसंरचना कोष (एआईएफ)"),
    summary: b("Medium to long term loans for post-harvest and community farming infrastructure such as warehouses, cold storage and processing units, with interest support.", "कटाई के बाद और सामुदायिक कृषि ढाँचे जैसे गोदाम, कोल्ड स्टोरेज और प्रसंस्करण इकाई के लिए ब्याज सहायता के साथ मध्यम से लंबी अवधि के ऋण।"),
    benefit: b("Interest subvention and credit guarantee support are provided on eligible loans under the scheme rules. Check the portal for the current limits and period.", "योजना के नियमों के अनुसार पात्र ऋणों पर ब्याज छूट और ऋण गारंटी सहायता मिलती है। वर्तमान सीमा और अवधि पोर्टल पर देखें।"),
    eligibilityText: [b("Farmers, FPOs, cooperatives, agri-entrepreneurs and start-ups with a bankable project for eligible infrastructure.", "किसान, एफपीओ, सहकारी समितियाँ, कृषि उद्यमी और स्टार्टअप, जिनके पास पात्र ढाँचे की बैंक-योग्य परियोजना हो।")],
    documents: [doc("Detailed project report", "विस्तृत परियोजना रिपोर्ट"), doc("Identity and land or lease documents", "पहचान और भूमि या पट्टे के दस्तावेज़"), doc("Bank account details", "बैंक खाते का विवरण")],
    howToApply: [b("Register on the AIF portal and apply through a participating bank.", "एआईएफ पोर्टल पर पंजीकरण करें और भाग लेने वाले बैंक से आवेदन करें।")],
    officialLinks: [{ label: b("AIF official portal", "एआईएफ आधिकारिक पोर्टल"), url: "https://agriinfra.dac.gov.in" }],
  },
];
export const schemeById = (id: string) => SCHEMES.find((s) => s.id === id);
export const SCHEME_DATA_NOTE = b(
  "Scheme descriptions were compiled from public government descriptions in December 2026 and are not checked live. Amounts, rules and deadlines change. Always confirm on the official link before you act. State-specific schemes are not included.",
  "योजनाओं का विवरण दिसंबर 2026 में सरकार के सार्वजनिक विवरण से संकलित है और लाइव जाँचा नहीं गया है। राशि, नियम और अंतिम तिथियाँ बदलती रहती हैं। कुछ भी करने से पहले आधिकारिक लिंक पर पुष्टि करें। राज्य-विशेष योजनाएँ शामिल नहीं हैं।",
);
