import { b } from "../i18n";
import type { Service } from "./types";

const V = "2026-12-01";
export const SERVICES_CENTRAL: Service[] = [
  {
    id: "in-pm-kmy", name: b("PM Kisan Maandhan Yojana (farmer pension)", "पीएम किसान मानधन योजना (किसान पेंशन)"), category: "agriculture", state: "IN",
    summary: b("A contributory pension scheme for small and marginal farmers aged 18 to 40. Enrolment is facilitated through CSCs and state governments.", "18 से 40 वर्ष के छोटे और सीमांत किसानों के लिए अंशदायी पेंशन योजना। नामांकन सीएससी और राज्य सरकारों के माध्यम से होता है।"),
    departmentId: "pmkisan",
    keywords: ["pm kmy", "kisan maandhan", "kisan mandhan", "किसान मानधन", "farmer pension", "किसान पेंशन", "pension farmer", "maandhan"],
    channels: [{ kind: "csc", label: b("Common Service Centre (CSC)", "कॉमन सर्विस सेंटर (सीएससी)"), src: ["pib-pmkmy"] }, { kind: "online", label: b("PM-KISAN portal: scheme FAQs", "पीएम-किसान पोर्टल: योजना के प्रश्नोत्तर"), url: "https://pmkisan.gov.in/Documents/PM-KMY%20-%20FAQs.pdf", src: ["pmkmy-faq"] }],
    portalUrl: "https://pmkisan.gov.in/",
    eligibilityText: [{ text: b("Small and marginal farmers with cultivable landholding up to 2 hectares, aged 18 to 40, whose names appear in the land records of the state or UT as on 1 August 2019.", "2 हेक्टेयर तक कृषि योग्य भूमि वाले छोटे और सीमांत किसान, आयु 18 से 40 वर्ष, जिनके नाम 1 अगस्त 2019 को राज्य/संघ राज्य क्षेत्र के भूमि अभिलेखों में दर्ज हैं।"), src: ["pmkmy-faq", "pib-pmkmy"] }, { text: b("Not eligible: those covered under other statutory social security schemes such as NPS, ESIC or EPFO, and those who opted for PM-SYM. The FAQ lists more categories.", "पात्र नहीं: एनपीएस, ईएसआईसी, ईपीएफओ जैसी अन्य सांविधिक सामाजिक सुरक्षा योजनाओं में शामिल, और पीएम-एसवाईएम चुनने वाले। प्रश्नोत्तर में और श्रेणियाँ हैं।"), src: ["pmkmy-faq"] }],
    rules: [
      { id: "age-min", field: "ageYears", op: "gte", value: 18, label: b("You are at least 18", "आपकी आयु कम से कम 18 वर्ष है"), src: ["pmkmy-faq", "pib-pmkmy"] },
      { id: "age-max", field: "ageYears", op: "lte", value: 40, label: b("You are not older than 40", "आपकी आयु 40 वर्ष से अधिक नहीं है"), src: ["pmkmy-faq", "pib-pmkmy"] },
      { id: "land-max", field: "landHectares", op: "lte", value: 2, label: b("Your cultivable land is up to 2 hectares", "आपकी कृषि योग्य भूमि 2 हेक्टेयर तक है"), src: ["pmkmy-faq", "pib-pmkmy"] },
      { id: "records-2019", field: "inLandRecords2019", op: "truthy", label: b("Your name is in the land records as on 1 August 2019", "आपका नाम 1 अगस्त 2019 को भूमि अभिलेखों में दर्ज है"), src: ["pmkmy-faq", "pib-pmkmy"] },
      { id: "no-other-ss", field: "coveredOtherSocialSecurity", op: "falsy", label: b("You are not covered under NPS, ESIC, EPFO or PM-SYM", "आप एनपीएस, ईएसआईसी, ईपीएफओ या पीएम-एसवाईएम के अंतर्गत नहीं हैं"), src: ["pmkmy-faq"] },
    ], rulesComplete: false,
    documents: [], steps: [{ id: "enrol-csc", title: b("Enrol through a CSC", "सीएससी से नामांकन करें"), detail: b("Beneficiary registration is facilitated through Common Service Centres and State Governments. The pension fund is managed by LIC.", "लाभार्थी पंजीकरण सीएससी और राज्य सरकारों द्वारा सुगम बनाया जाता है। पेंशन निधि एलआईसी प्रबंधित करता है।"), src: ["pib-pmkmy"] }],
    notes: [{ text: b("Contribution and pension amounts as stated by the Press Information Bureau: monthly contribution of Rs 55 to Rs 200 depending on entry age until age 60, then a monthly pension of Rs 3,000. Confirm the current amounts on the portal.", "पत्र सूचना कार्यालय के अनुसार: प्रवेश आयु के अनुसार 60 वर्ष तक मासिक अंशदान 55 से 200 रुपये, फिर 3,000 रुपये मासिक पेंशन। वर्तमान राशि पोर्टल पर जाँचें।"), src: ["pib-pmkmy"] }],
    related: ["in-pm-kisan-registration"], sources: ["pmkmy-faq", "pib-pmkmy"], verification: "verified", lastVerified: V,
  },
  {
    id: "in-ayushman-bharat", name: b("Ayushman Bharat PM-JAY (health cover)", "आयुष्मान भारत पीएम-जय (स्वास्थ्य कवर)"), category: "healthcare", state: "IN",
    summary: b("Health cover of Rs 5 lakh per family per year for hospitalisation. Check whether your family is listed, then identify yourself at an empanelled hospital or CSC.", "अस्पताल में भर्ती के लिए प्रति परिवार प्रति वर्ष 5 लाख रुपये का स्वास्थ्य कवर। देखें कि आपका परिवार सूची में है या नहीं, फिर पैनलबद्ध अस्पताल या सीएससी पर पहचान कराएँ।"),
    departmentId: "nha",
    keywords: ["ayushman bharat", "ayushman card", "pm jay", "pmjay", "आयुष्मान", "आयुष्मान कार्ड", "health insurance", "free treatment", "hospital cover", "swasthya bima", "स्वास्थ्य बीमा", "ayushman vay vandana", "golden card", "ayushmaan", "5 lakh"],
    channels: [{ kind: "online", label: b("Check if your family is covered (mera.pmjay.gov.in)", "देखें कि आपका परिवार सूची में है (mera.pmjay.gov.in)"), url: "https://mera.pmjay.gov.in/search/login", src: ["pmjay-mera", "pmjay-nha"] }, { kind: "helpline", label: b("Call 14555 or 1800111565", "14555 या 1800111565 पर कॉल करें"), src: ["pmjay-support", "pmjay-nha"] }, { kind: "csc", label: b("Nearest empanelled hospital or CSC", "निकटतम पैनलबद्ध अस्पताल या सीएससी"), src: ["pmjay-mera", "pib-pmjay-70"] }],
    portalUrl: "https://nha.gov.in/PM-JAY",
    eligibilityText: [
      { text: b("The scheme targets about 12.37 crore families, the bottom 40% of India's population, with cover of Rs 5 lakh per family per year for secondary and tertiary hospitalisation.", "योजना लगभग 12.37 करोड़ परिवारों (देश की निचली 40% आबादी) को लक्षित करती है, जिसमें द्वितीयक और तृतीयक अस्पताल भर्ती के लिए प्रति परिवार प्रति वर्ष 5 लाख रुपये का कवर है।"), src: ["pib-pmjay-70"] },
      { text: b("Senior citizens aged 70 and above are covered irrespective of socio-economic status, through an application-based enrolment (Ayushman App, beneficiary.nha.gov.in, an empanelled hospital or a CSC).", "70 वर्ष और अधिक आयु के वरिष्ठ नागरिक सामाजिक-आर्थिक स्थिति से स्वतंत्र रूप से शामिल हैं, आवेदन आधारित नामांकन से (आयुष्मान ऐप, beneficiary.nha.gov.in, पैनलबद्ध अस्पताल या सीएससी)।"), src: ["pib-pmjay-70", "pib-pmjay-vvc"] },
    ],
    rules: [], rulesComplete: false, documents: [],
    steps: [
      { id: "check-list", title: b("Check whether your family is listed", "देखें कि आपका परिवार सूची में है"), detail: b("Log in on the PM-JAY beneficiary portal with your mobile number, or call 14555. The portal states you do not need to enrol anywhere to claim benefits.", "पीएम-जय लाभार्थी पोर्टल पर मोबाइल नंबर से लॉगिन करें, या 14555 पर कॉल करें। पोर्टल के अनुसार लाभ पाने के लिए कहीं नामांकन की ज़रूरत नहीं है।"), url: "https://mera.pmjay.gov.in/search/login", src: ["pmjay-mera", "pmjay-nha"] },
      { id: "identify", title: b("Get identified at an empanelled hospital or CSC", "पैनलबद्ध अस्पताल या सीएससी पर पहचान कराएँ"), detail: b("To claim benefits, get yourself identified at the nearest empanelled hospital or Common Service Centre. The pages we read do not list the identity documents to carry, so ask when you call 14555.", "लाभ लेने के लिए निकटतम पैनलबद्ध अस्पताल या कॉमन सर्विस सेंटर पर पहचान कराएँ। हमारे पढ़े पृष्ठों पर साथ ले जाने वाले पहचान दस्तावेज़ नहीं दिए हैं, इसलिए 14555 पर पूछें।"), src: ["pmjay-mera"] },
    ],
    notes: [{ text: b("Who is listed depends on the beneficiary database, so CivicResolve cannot decide your eligibility. The check on the official portal is the authoritative answer.", "सूची में कौन है यह लाभार्थी डेटाबेस पर निर्भर है, इसलिए सिविकरिज़ॉल्व आपकी पात्रता तय नहीं कर सकता। आधिकारिक पोर्टल की जाँच ही अंतिम उत्तर है।"), src: ["pmjay-mera", "pmjay-nha"] }],
    related: [], sources: ["pmjay-nha", "pmjay-mera", "pmjay-support", "pib-pmjay-70", "pib-pmjay-vvc"], verification: "partially_verified", lastVerified: V,
  },
];
