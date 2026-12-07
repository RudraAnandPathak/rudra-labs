import { b } from "../i18n";
import type { Scheme, Stated } from "./types";

const V = "2026-12-01";
const st = (en: string, hi: string, ...src: string[]): Stated => ({ text: b(en, hi), src });

/** Only schemes whose basics were read on an official page. More are added through the validated data path (docs/DATA-SOURCES.md). */
export const SCHEMES: Scheme[] = [
  {
    id: "pm-kisan", name: b("PM-KISAN Samman Nidhi", "पीएम-किसान सम्मान निधि"), level: "central", state: "IN", category: "agriculture",
    overview: b("Income support for landholding farmer families, paid directly to bank accounts in three instalments a year.", "भूमिधारक किसान परिवारों के लिए आय सहायता, जो वर्ष में तीन किस्तों में सीधे बैंक खाते में दी जाती है।"),
    eligibility: [st("All landholding farmer families with cultivable land in their names.", "सभी भूमिधारक किसान परिवार जिनके नाम कृषि योग्य भूमि है।", "pib-pmkisan", "umang-pmkisan"), st("Institutional landholders and the higher-economic-status categories on the portal are excluded.", "संस्थागत भूमिधारक और पोर्टल पर बताई उच्च आर्थिक स्थिति की श्रेणियाँ अपवर्जित हैं।", "umang-pmkisan", "pmkisan-home")],
    benefits: [st("Rs 6,000 a year in three tranches, transferred to bank accounts.", "वर्ष में 6,000 रुपये, तीन किस्तों में बैंक खाते में।", "pib-pmkisan-2020")],
    documents: [st("Land details seeded on the portal, a bank account seeded with Aadhaar, and completed eKYC are needed to receive benefits.", "लाभ पाने के लिए पोर्टल पर भूमि विवरण, आधार से जुड़ा बैंक खाता और पूर्ण ईकेवाईसी आवश्यक हैं।", "pib-pmkisan", "pmkisan-home")],
    process: [st("Self-register on pmkisan.gov.in with Aadhaar authentication, or approach the local patwari, revenue officer or PM-KISAN nodal officer.", "pmkisan.gov.in पर आधार प्रमाणीकरण से स्वयं पंजीकरण करें, या स्थानीय पटवारी, राजस्व अधिकारी या पीएम-किसान नोडल अधिकारी से संपर्क करें।", "pmkisan-register", "pib-pmkisan-2020")],
    officialUrl: "https://pmkisan.gov.in/", serviceId: "in-pm-kisan-registration",
    sources: ["pmkisan-home", "pmkisan-register", "pib-pmkisan", "pib-pmkisan-2020", "umang-pmkisan"], verification: "verified", lastVerified: V,
  },
  {
    id: "pm-kmy", name: b("PM Kisan Maandhan Yojana", "पीएम किसान मानधन योजना"), level: "central", state: "IN", category: "agriculture",
    overview: b("A voluntary contributory pension scheme for small and marginal farmers.", "छोटे और सीमांत किसानों के लिए स्वैच्छिक अंशदायी पेंशन योजना।"),
    eligibility: [st("Small and marginal farmers aged 18 to 40 with cultivable land up to 2 hectares, in land records as on 1 August 2019.", "18 से 40 वर्ष के छोटे और सीमांत किसान, 2 हेक्टेयर तक कृषि योग्य भूमि, 1 अगस्त 2019 के भूमि अभिलेखों में दर्ज।", "pmkmy-faq", "pib-pmkmy")],
    benefits: [st("Monthly pension of Rs 3,000 after age 60, for farmers who meet the scheme's criteria.", "60 वर्ष के बाद 3,000 रुपये मासिक पेंशन, उन किसानों के लिए जो योजना की शर्तें पूरी करते हैं।", "pib-pmkmy")],
    documents: [], process: [st("Enrolment is facilitated through CSCs and State Governments. The pension fund is managed by LIC.", "नामांकन सीएससी और राज्य सरकारों द्वारा सुगम बनाया जाता है। पेंशन निधि का प्रबंधन एलआईसी करता है।", "pib-pmkmy")],
    officialUrl: "https://pmkisan.gov.in/Documents/PM-KMY%20-%20FAQs.pdf", serviceId: "in-pm-kmy", sources: ["pmkmy-faq", "pib-pmkmy"], verification: "verified", lastVerified: V,
  },
  {
    id: "up-scholarship-scheme", name: b("UP Scholarship and Fee Reimbursement", "उत्तर प्रदेश छात्रवृत्ति एवं शुल्क प्रतिपूर्ति"), level: "state", state: "UP", category: "education",
    overview: b("Scholarship and fee reimbursement registration for Prematric, Postmatric Intermediate, Postmatric Other Than Intermediate and Postmatric Other State students.", "प्री-मैट्रिक, पोस्ट-मैट्रिक इंटरमीडिएट, इंटरमीडिएट से इतर पोस्ट-मैट्रिक और अन्य राज्य के छात्रों के लिए छात्रवृत्ति और शुल्क प्रतिपूर्ति पंजीकरण।"),
    eligibility: [st("Apply through Social Welfare (SC, ST, General), Backward Class Welfare (OBC) or Minority Welfare. Detailed criteria were not readable on the official pages.", "समाज कल्याण (एससी, एसटी, सामान्य), पिछड़ा वर्ग कल्याण (ओबीसी) या अल्पसंख्यक कल्याण से आवेदन करें। विस्तृत मानदंड आधिकारिक पृष्ठों पर पढ़े नहीं जा सके।", "scholarship-up")],
    benefits: [], documents: [], process: [st("Choose fresh or renewal and your scheme on the portal and complete the student registration.", "पोर्टल पर नया या नवीनीकरण और अपनी योजना चुनें और छात्र पंजीकरण पूरा करें।", "scholarship-register")],
    officialUrl: "https://scholarship.up.gov.in/", serviceId: "up-scholarship", sources: ["scholarship-up", "scholarship-register"], verification: "partially_verified", lastVerified: V,
  },
  {
    id: "up-nfsa-pds", name: b("Public Distribution System under NFSA (Uttar Pradesh)", "राष्ट्रीय खाद्य सुरक्षा अधिनियम के अंतर्गत सार्वजनिक वितरण प्रणाली (उत्तर प्रदेश)"), level: "state", state: "UP", category: "municipal",
    overview: b("Subsidised foodgrains through ration cards. UP issues Antyodaya Anna Yojana, Annapurna and Priority Household cards.", "राशन कार्ड के माध्यम से सब्सिडी वाला अनाज। यूपी अंत्योदय अन्न योजना, अन्नपूर्णा और पात्र गृहस्थी कार्ड जारी करता है।"),
    eligibility: [st("Verified eligible households under NFSA. The department publishes an eligibility list.", "एनएफएसए के अंतर्गत सत्यापित पात्र परिवार। विभाग पात्रता सूची प्रकाशित करता है।", "barabanki-pds", "fcs-home")],
    benefits: [st("Scheme types listed for UP: Antyodaya Anna Yojana, Annapurna and Priority Household (NFSA). Quantities and prices are not stated here because the pages we read were old.", "यूपी के लिए सूचीबद्ध योजनाएँ: अंत्योदय अन्न योजना, अन्नपूर्णा और पात्र गृहस्थी (एनएफएसए)। मात्रा और मूल्य यहाँ नहीं दिए क्योंकि हमारे पढ़े पृष्ठ पुराने थे।", "nfsa-up")],
    documents: [], process: [st("Apply online from a CSC. Ration card application forms for rural and urban areas are on the department portal.", "सीएससी से ऑनलाइन आवेदन करें। ग्रामीण और शहरी क्षेत्र के आवेदन प्रपत्र विभाग के पोर्टल पर हैं।", "barabanki-pds", "fcs-forms")],
    officialUrl: "https://fcs.up.gov.in/", serviceId: "up-ration-card", sources: ["fcs-home", "fcs-forms", "nfsa-up", "barabanki-pds"], verification: "partially_verified", lastVerified: V,
  },
  {
    id: "up-rojgaar-sangam", name: b("Rojgaar Sangam (Employment portal, Uttar Pradesh)", "रोजगार संगम (रोज़गार पोर्टल, उत्तर प्रदेश)"), level: "state", state: "UP", category: "employment",
    overview: b("A portal for job seekers and employers, with online registration, job search and job fair participation.", "नौकरी चाहने वालों और नियोजकों के लिए पोर्टल, जिसमें ऑनलाइन पंजीकरण, नौकरी खोज और रोज़गार मेले में भागीदारी है।"),
    eligibility: [st("See the service page: district pages describe eligibility differently.", "सेवा पृष्ठ देखें: जिला पृष्ठ पात्रता अलग-अलग बताते हैं।", "gorakhpur-employment", "ghaziabad-employment")],
    benefits: [st("Online registration, job notifications by email and job search by category, place, department and salary.", "ऑनलाइन पंजीकरण, ईमेल पर नौकरी सूचना और श्रेणी, स्थान, विभाग और वेतन से नौकरी खोज।", "sewayojan")],
    documents: [], process: [st("Register as a job seeker on the portal.", "पोर्टल पर नौकरी-तलाशी के रूप में पंजीकरण करें।", "sewayojan")],
    officialUrl: "https://sewayojan.up.nic.in/", serviceId: "up-employment-registration", sources: ["sewayojan", "chandauli-employment"], verification: "partially_verified", lastVerified: V,
  },
  {
    id: "ab-pmjay", name: b("Ayushman Bharat PM-JAY", "आयुष्मान भारत पीएम-जय"), level: "central", state: "IN", category: "healthcare",
    overview: b("Health assurance for hospitalisation, with a national call centre on 14555.", "अस्पताल में भर्ती के लिए स्वास्थ्य सुरक्षा, राष्ट्रीय कॉल सेंटर 14555 के साथ।"),
    eligibility: [st("Targets the bottom 40% of the population (about 12.37 crore families). Senior citizens aged 70 and above are covered irrespective of status.", "निचली 40% आबादी (लगभग 12.37 करोड़ परिवार) को लक्षित। 70 वर्ष और अधिक आयु के वरिष्ठ नागरिक स्थिति से स्वतंत्र रूप से शामिल।", "pib-pmjay-70", "pib-pmjay-vvc")],
    benefits: [st("Health cover of Rs 5 lakh per family per year for secondary and tertiary care hospitalisation.", "द्वितीयक और तृतीयक अस्पताल भर्ती के लिए प्रति परिवार प्रति वर्ष 5 लाख रुपये का स्वास्थ्य कवर।", "pib-pmjay-70")],
    documents: [], process: [st("Check your family on mera.pmjay.gov.in or call 14555, then get identified at an empanelled hospital or CSC.", "mera.pmjay.gov.in पर अपना परिवार देखें या 14555 पर कॉल करें, फिर पैनलबद्ध अस्पताल या सीएससी पर पहचान कराएँ।", "pmjay-mera", "pmjay-nha")],
    officialUrl: "https://nha.gov.in/PM-JAY", serviceId: "in-ayushman-bharat", sources: ["pmjay-nha", "pmjay-mera", "pib-pmjay-70", "pib-pmjay-vvc"], verification: "partially_verified", lastVerified: V,
  },
];
