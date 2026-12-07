import { b } from "../i18n";
import type { Department } from "./types";

export const DEPARTMENTS: Department[] = [
  { id: "up-revenue", name: b("Revenue Department, Uttar Pradesh (e-District)", "राजस्व विभाग, उत्तर प्रदेश (ई-डिस्ट्रिक्ट)"), level: "state", state: "UP", website: "https://edistrict.up.gov.in/edistrictup/", contacts: [], about: b("Issues income, caste and domicile certificates through the e-District portal, the tehsil and CSC/Lokvani centres.", "ई-डिस्ट्रिक्ट पोर्टल, तहसील और सीएससी/लोकवाणी केंद्रों से आय, जाति और निवास प्रमाणपत्र जारी करता है।"), sources: ["edistrict-domicile-pdf", "india-edistrict", "bijnor-certs"], verification: "verified" },
  { id: "up-urban", name: b("Urban Development Department, Uttar Pradesh (e-Nagarsewa)", "नगर विकास विभाग, उत्तर प्रदेश (ई-नगर सेवा)"), level: "state", state: "UP", website: "http://e-nagarsewaup.gov.in/ulbapps/", contacts: [], about: b("Runs the e-Nagarsewa portal for urban local bodies: birth and death certificates, property tax, water and sewer connections, licences and grievances.", "नगरीय निकायों के लिए ई-नगर सेवा पोर्टल चलाता है: जन्म-मृत्यु प्रमाणपत्र, संपत्ति कर, जल-सीवर कनेक्शन, लाइसेंस और शिकायतें।"), sources: ["enagarsewa", "enagarsewa-help"], verification: "partially_verified" },
  { id: "up-socialwelfare", name: b("Scholarship and Fee Reimbursement System, Uttar Pradesh", "छात्रवृत्ति एवं शुल्क प्रतिपूर्ति प्रणाली, उत्तर प्रदेश"), level: "state", state: "UP", website: "https://scholarship.up.gov.in/", contacts: [], about: b("Online registration through the Social Welfare, Backward Class Welfare and Minority Welfare departments.", "समाज कल्याण, पिछड़ा वर्ग कल्याण और अल्पसंख्यक कल्याण विभागों के माध्यम से ऑनलाइन पंजीकरण।"), sources: ["scholarship-up", "scholarship-register"], verification: "partially_verified" },
  { id: "up-employment", name: b("Department of Employment, Uttar Pradesh (Rojgaar Sangam)", "सेवायोजन विभाग, उत्तर प्रदेश (रोजगार संगम)"), level: "state", state: "UP", website: "https://sewayojan.up.nic.in/", contacts: [], sources: ["sewayojan", "chandauli-employment"], verification: "verified" },
  { id: "up-fcs", name: b("Food and Civil Supplies Department, Uttar Pradesh", "खाद्य एवं रसद विभाग, उत्तर प्रदेश"), level: "state", state: "UP", website: "https://fcs.up.gov.in/", contacts: [
    { kind: "toll_free", value: "1800 1800 150", label: b("Department toll-free number", "विभाग का टोल फ्री नंबर"), src: ["fcs-home", "nfsa-up"] },
    { kind: "helpline", value: "1967", label: b("Helpline (also toll-free)", "हेल्पलाइन (टोल फ्री)"), src: ["fcs-home"] },
  ], sources: ["fcs-home", "nfsa-up", "barabanki-pds"], verification: "verified" },
  { id: "uppcl", name: b("Uttar Pradesh Power Corporation Limited (UPPCL)", "उत्तर प्रदेश पावर कारपोरेशन लिमिटेड (यूपीपीसीएल)"), level: "state", state: "UP", website: "https://www.uppcl.org/uppcl/en", contacts: [
    { kind: "toll_free", value: "1912", label: b("Electricity complaints and queries", "बिजली शिकायत और जानकारी"), src: ["uppcl-home", "uppcl-consumer"] },
    { kind: "toll_free", value: "1800-410-1912", label: b("Toll-free alternative", "वैकल्पिक टोल फ्री नंबर"), src: ["uppcl-home", "uppcl-consumer"] },
  ], about: b("Distribution companies PuVVNL, MVVNL, PVVNL, DVVNL and KESCO operate under UPPCL. Beware of messages from other senders: the department states its SMS and WhatsApp messages come only from official headers.", "वितरण कंपनियाँ (पूर्वांचल, मध्यांचल, पश्चिमांचल, दक्षिणांचल और केस्को) यूपीपीसीएल के अंतर्गत हैं। विभाग के अनुसार उसके संदेश केवल आधिकारिक हेडर से आते हैं।"), sources: ["uppcl-home", "uppcl-consumer"], verification: "verified" },
  { id: "uppcl-cgrf", name: b("UPPCL Consumer Grievance Redressal Forum (CGRF)", "यूपीपीसीएल उपभोक्ता शिकायत निवारण फोरम (सीजीआरएफ)"), level: "state", state: "UP", website: "https://cgrf.uppcl.org/About_Us.php", contacts: [], about: b("Statutory forum under Section 42(5) of the Electricity Act, 2003 for complaints not resolved at the first level.", "विद्युत अधिनियम 2003 की धारा 42(5) के अंतर्गत सांविधिक फोरम, जिसमें पहले स्तर पर हल न हुई शिकायतें जाती हैं।"), sources: ["uppcl-cgrf"], verification: "verified" },
  { id: "up-lokshikayat", name: b("Jansunwai-Samadhan (IGRS), Lok Shikayat Vibhag, Uttar Pradesh", "जनसुनवाई-समाधान (आईजीआरएस), लोक शिकायत विभाग, उत्तर प्रदेश"), level: "state", state: "UP", website: "https://jansunwai.up.nic.in/", contacts: [
    { kind: "helpline", value: "1076", label: b("Chief Minister helpline", "मुख्यमंत्री हेल्पलाइन"), src: ["upcmo-janhit"] },
  ], about: b("The state public grievance system. Complaints about other states or Government of India bodies go to CPGRAMS.", "राज्य की जन शिकायत प्रणाली। अन्य राज्यों या भारत सरकार के निकायों की शिकायतें सीपीग्राम्स पर जाती हैं।"), sources: ["jansunwai", "upcmo-janhit"], verification: "verified" },
  { id: "dopg", name: b("CPGRAMS, Department of Administrative Reforms and Public Grievances", "सीपीग्राम्स, प्रशासनिक सुधार एवं लोक शिकायत विभाग"), level: "central", state: "IN", website: "https://pgportal.gov.in/", contacts: [], about: b("Central grievance portal, available 24x7. Email complaints are not entertained.", "केंद्रीय शिकायत पोर्टल, 24x7 उपलब्ध। ईमेल से भेजी शिकायतें स्वीकार नहीं की जातीं।"), sources: ["cpgrams"], verification: "verified" },
  { id: "nch", name: b("National Consumer Helpline", "राष्ट्रीय उपभोक्ता हेल्पलाइन"), level: "central", state: "IN", website: "https://consumerhelpline.gov.in/", contacts: [
    { kind: "toll_free", value: "1915", label: b("Toll-free, 8 AM to 8 PM", "टोल फ्री, सुबह 8 से रात 8 बजे"), src: ["nch"] },
    { kind: "toll_free", value: "1800114000", label: b("Also listed for grievances", "शिकायतों के लिए भी सूचीबद्ध"), src: ["nch"] },
    { kind: "whatsapp", value: "+91 8800001915", label: b("WhatsApp and SMS", "व्हाट्सऐप और एसएमएस"), src: ["nch"] },
  ], sources: ["nch"], verification: "verified" },
  { id: "up-transport", name: b("Transport Department, Uttar Pradesh (Sarathi / Parivahan)", "परिवहन विभाग, उत्तर प्रदेश (सारथी / परिवहन)"), level: "state", state: "UP", website: "https://sarathi.parivahan.gov.in/", contacts: [], sources: ["up-transport-ll", "up-transport-dl", "parivahan-ll"], verification: "partially_verified" },
  { id: "pmkisan", name: b("PM-KISAN, Department of Agriculture and Farmers Welfare", "पीएम-किसान, कृषि एवं किसान कल्याण विभाग"), level: "central", state: "IN", website: "https://pmkisan.gov.in/", contacts: [], sources: ["pmkisan-home", "pmkisan-register"], verification: "verified" },
  { id: "nha", name: b("National Health Authority (Ayushman Bharat PM-JAY)", "राष्ट्रीय स्वास्थ्य प्राधिकरण (आयुष्मान भारत पीएम-जय)"), level: "central", state: "IN", website: "https://nha.gov.in/PM-JAY", contacts: [
    { kind: "toll_free", value: "14555", label: b("PM-JAY call centre (24x7)", "पीएम-जय कॉल सेंटर (24x7)"), src: ["pmjay-nha", "pmjay-support"] },
    { kind: "toll_free", value: "1800111565", label: b("PM-JAY helpline (alternative)", "पीएम-जय हेल्पलाइन (वैकल्पिक)"), src: ["pmjay-support", "pmjay-mera"] },
    { kind: "toll_free", value: "1800110770", label: b("Missed call for Ayushman Vay Vandana (age 70+)", "आयुष्मान वय वंदना (70+) के लिए मिस्ड कॉल"), src: ["pib-pmjay-vvc"] },
  ], sources: ["pmjay-nha", "pmjay-support", "pib-pmjay-vvc"], verification: "verified" },
  // City and district level offices: only those whose contact an official page states.
  { id: "kanpur-nagar-nigam", name: b("Kanpur Nagar Nigam", "कानपुर नगर निगम"), level: "local", state: "UP", district: "Kanpur Nagar", website: "https://kmc.up.nic.in/", contacts: [
    { kind: "toll_free", value: "18001805124", label: b("Complaint toll-free number", "शिकायत टोल फ्री नंबर"), src: ["kmc-kanpur"] },
    { kind: "phone", value: "0512-2526004, 0512-2526005", label: b("Complaint telephone", "शिकायत दूरभाष"), src: ["kmc-kanpur"] },
  ], sources: ["kmc-kanpur"], verification: "partially_verified" },
  { id: "varanasi-bdr", name: b("Birth and Death Registration Office, Nagar Nigam Varanasi", "जन्म-मृत्यु पंजीकरण कार्यालय, नगर निगम वाराणसी"), level: "local", state: "UP", district: "Varanasi", contacts: [
    { kind: "phone", value: "0542-2222600", label: b("Office phone", "कार्यालय दूरभाष"), src: ["varanasi-bd"] },
    { kind: "email", value: "enagarsewa-up@nic.in", label: b("e-Nagarsewa email", "ई-नगर सेवा ईमेल"), src: ["varanasi-bd"] },
  ], sources: ["varanasi-bd"], verification: "partially_verified" },
  { id: "mau-tehsil", name: b("Sadar Tehsil Jan Suvidha Kendra and Lokvani, Mau", "सदर तहसील जन सुविधा केंद्र एवं लोकवाणी, मऊ"), level: "district", state: "UP", district: "Mau", contacts: [
    { kind: "phone", value: "9454417984", label: b("Centre phone", "केंद्र दूरभाष"), src: ["mau-income"] },
  ], sources: ["mau-income"], verification: "partially_verified" },
];
