import { b } from "../i18n";
import type { GrievanceCategory } from "./types";

/** Grievance routes. Only channels an official page states are listed. A route with no verified channel says so. */
export const GRIEVANCE_CATEGORIES: GrievanceCategory[] = [
  {
    id: "electricity", name: b("Electricity (supply, billing, meter)", "बिजली (आपूर्ति, बिल, मीटर)"), serviceIds: ["up-electricity-complaint"],
    keywords: ["electricity", "bijli", "बिजली", "power cut", "light", "meter", "bill", "transformer", "voltage", "uppcl", "current", "बिजली कटौती", "बिजली बिल", "मीटर", "wire", "pole", "खंभा"],
    authority: b("Your electricity distribution company under UPPCL", "यूपीपीसीएल के अंतर्गत आपकी बिजली वितरण कंपनी"), departmentId: "uppcl",
    channels: [{ kind: "helpline", label: b("Call 1912 or 1800-410-1912 (toll-free)", "1912 या 1800-410-1912 पर कॉल करें (टोल फ्री)"), src: ["uppcl-home", "uppcl-consumer"] }, { kind: "online", label: b("UPPCL consumer portal", "यूपीपीसीएल उपभोक्ता पोर्टल"), url: "https://consumer.uppcl.org/wss/dashboard", src: ["uppcl-consumer"] }],
    escalation: b("If it is not resolved, take it to the UPPCL Consumer Grievance Redressal Forum (CGRF).", "हल न होने पर यूपीपीसीएल उपभोक्ता शिकायत निवारण फोरम (सीजीआरएफ) में जाएँ।"),
    sources: ["uppcl-home", "uppcl-consumer", "uppcl-cgrf"], verification: "verified",
  },
  {
    id: "ration", name: b("Ration card and PDS", "राशन कार्ड और पीडीएस"), serviceIds: ["up-ration-card"],
    keywords: ["ration", "राशन", "pds", "fair price", "कोटेदार", "kotedar", "ration shop", "राशन दुकान", "ration card", "अनाज", "wheat", "rice", "गेहूं", "चावल", "ration nahi"],
    authority: b("Food and Civil Supplies Department, Uttar Pradesh", "खाद्य एवं रसद विभाग, उत्तर प्रदेश"), departmentId: "up-fcs",
    channels: [{ kind: "helpline", label: b("Toll-free 1800 1800 150 or 1967", "टोल फ्री 1800 1800 150 या 1967"), src: ["fcs-home"] }, { kind: "online", label: b("Department portal (online grievance link on the home page)", "विभाग पोर्टल (मुख पृष्ठ पर ऑनलाइन शिकायत लिंक)"), url: "https://fcs.up.gov.in/", src: ["fcs-home"] }, { kind: "online", label: b("Grievance system listed by NFSA for UP", "एनएफएसए द्वारा यूपी के लिए सूचीबद्ध शिकायत प्रणाली"), url: "https://cms.up.gov.in/", src: ["nfsa-up"] }],
    escalation: b("If the department does not respond, file on Jansunwai-Samadhan.", "विभाग से उत्तर न मिलने पर जनसुनवाई-समाधान पर दर्ज करें।"),
    sources: ["fcs-home", "nfsa-up"], verification: "verified",
  },
  {
    id: "consumer", name: b("Consumer complaint (product, shop, service provider)", "उपभोक्ता शिकायत (उत्पाद, दुकान, सेवा प्रदाता)"), serviceIds: [],
    keywords: ["consumer", "refund", "defective", "fraud", "cheated", "online shopping", "e-commerce", "warranty", "overcharge", "ग्राहक", "उपभोक्ता", "रिफंड", "धोखा", "खराब सामान", "mrp", "delivery", "insurance"],
    authority: b("National Consumer Helpline (Department of Consumer Affairs)", "राष्ट्रीय उपभोक्ता हेल्पलाइन (उपभोक्ता मामले विभाग)"), departmentId: "nch",
    channels: [{ kind: "helpline", label: b("Toll-free 1915 (8 AM to 8 PM) or 1800114000", "टोल फ्री 1915 (सुबह 8 से रात 8) या 1800114000"), src: ["nch"] }, { kind: "online", label: b("NCH web portal", "एनसीएच वेब पोर्टल"), url: "https://consumerhelpline.gov.in/", src: ["nch"] }, { kind: "app", label: b("WhatsApp or SMS: +91 8800001915; NCH app; UMANG", "व्हाट्सऐप या एसएमएस: +91 8800001915; एनसीएच ऐप; उमंग"), src: ["nch"] }],
    sources: ["nch"], verification: "verified",
  },
  {
    id: "up-state-service", name: b("Delay or refusal of a UP government service or office", "यूपी सरकार की सेवा या कार्यालय में देरी या इनकार"), serviceIds: ["up-income-certificate", "up-caste-certificate", "up-domicile-certificate", "up-scholarship", "up-employment-registration", "up-learner-licence", "up-driving-licence"],
    keywords: ["delay", "pending", "not issued", "rejected", "bribe", "corruption", "tehsil", "officer", "certificate not received", "देरी", "लंबित", "रिश्वत", "भ्रष्टाचार", "तहसील", "अधिकारी", "प्रमाणपत्र नहीं मिला", "scholarship not received", "छात्रवृत्ति नहीं मिली", "no action", "कार्रवाई नहीं"],
    authority: b("The department that owns the service, through Jansunwai-Samadhan (IGRS)", "सेवा का स्वामी विभाग, जनसुनवाई-समाधान (आईजीआरएस) के माध्यम से"), departmentId: "up-lokshikayat",
    channels: [{ kind: "online", label: b("Jansunwai-Samadhan portal (register with mobile OTP)", "जनसुनवाई-समाधान पोर्टल (मोबाइल ओटीपी से पंजीकरण)"), url: "https://jansunwai.up.nic.in/", src: ["jansunwai"] }, { kind: "helpline", label: b("Chief Minister helpline 1076", "मुख्यमंत्री हेल्पलाइन 1076"), src: ["upcmo-janhit"] }],
    escalation: b("You can send a reminder if action is delayed and give feedback on how it was resolved.", "कार्रवाई में देरी हो तो स्मरण पत्र भेज सकते हैं और समाधान पर प्रतिक्रिया दे सकते हैं।"),
    caveat: b("The portal does not accept RTI matters, matters pending in court, suggestions, requests for financial aid or jobs, or government employees' service matters.", "पोर्टल आरटीआई मामले, न्यायालय में लंबित मामले, सुझाव, आर्थिक सहायता या नौकरी के अनुरोध और सरकारी कर्मचारियों के सेवा मामले स्वीकार नहीं करता।"),
    sources: ["jansunwai", "upcmo-janhit"], verification: "verified",
  },
  {
    id: "central-service", name: b("Central government office or service (railways, banks, post, central ministries)", "केंद्र सरकार का कार्यालय या सेवा (रेलवे, बैंक, डाक, केंद्रीय मंत्रालय)"), serviceIds: [],
    keywords: ["central government", "ministry", "railway", "post office", "passport", "epfo", "income tax", "pension", "bank", "aadhaar", "केंद्र सरकार", "रेलवे", "पासपोर्ट", "डाक", "पेंशन", "आधार", "cpgrams"],
    authority: b("The concerned central ministry or department, through CPGRAMS", "संबंधित केंद्रीय मंत्रालय या विभाग, सीपीग्राम्स के माध्यम से"), departmentId: "dopg",
    channels: [{ kind: "online", label: b("CPGRAMS web portal, CPGRAMS app or the UMANG app", "सीपीग्राम्स वेब पोर्टल, सीपीग्राम्स ऐप या उमंग ऐप"), url: "https://pgportal.gov.in/", src: ["cpgrams"] }],
    escalation: b("You receive a registration ID to track the grievance. If you rate the resolution Poor you can file an appeal.", "आपको शिकायत ट्रैक करने के लिए पंजीकरण आईडी मिलती है। समाधान को खराब रेट करने पर अपील कर सकते हैं।"),
    caveat: b("CPGRAMS does not accept RTI, court-related, religious or government employee service matters. Email complaints are not entertained. There is no fee.", "सीपीग्राम्स आरटीआई, न्यायालय संबंधी, धार्मिक या सरकारी कर्मचारियों के सेवा मामले स्वीकार नहीं करता। ईमेल शिकायतें नहीं मानी जातीं। कोई शुल्क नहीं।"),
    sources: ["cpgrams"], verification: "verified",
  },
  {
    id: "municipal", name: b("City services (garbage, drains, streets, property tax, birth and death records)", "शहरी सेवाएँ (कूड़ा, नाली, सड़क, संपत्ति कर, जन्म-मृत्यु अभिलेख)"), serviceIds: ["up-municipal-services", "up-birth-certificate", "up-death-certificate"],
    keywords: ["garbage", "kachra", "कूड़ा", "कचरा", "drain", "naali", "नाली", "road", "sadak", "सड़क", "street light", "streetlight", "सड़क बत्ती", "sewer", "सीवर", "nagar nigam", "नगर निगम", "property tax", "dustbin", "sanitation", "सफाई", "gutter", "pothole", "गड्ढा", "stray", "आवारा"],
    authority: b("Your Nagar Nigam / Nagar Palika (urban local body)", "आपका नगर निगम / नगर पालिका (नगरीय निकाय)"), departmentId: "up-urban",
    channels: [{ kind: "online", label: b("e-Nagarsewa: Public Grievance service", "ई-नगर सेवा: जन शिकायत सेवा"), url: "http://e-nagarsewaup.gov.in/ulbapps/", src: ["enagarsewa"] }, { kind: "online", label: b("Jansunwai-Samadhan, if the local body does not act", "यदि स्थानीय निकाय कार्रवाई न करे तो जनसुनवाई-समाधान"), url: "https://jansunwai.up.nic.in/", src: ["jansunwai"] }],
    caveat: b("City complaint numbers differ. Kanpur Nagar Nigam lists toll-free 18001805124. For other cities, check your Nagar Nigam website. We have not verified a statewide number.", "शहरों के शिकायत नंबर अलग हैं। कानपुर नगर निगम का टोल फ्री 18001805124 है। अन्य शहरों के लिए अपने नगर निगम की वेबसाइट देखें। राज्यव्यापी नंबर हमने सत्यापित नहीं किया।"),
    sources: ["enagarsewa", "kmc-kanpur", "jansunwai"], verification: "partially_verified",
  },
  {
    id: "water", name: b("Water supply and sewer", "जल आपूर्ति और सीवर"), serviceIds: ["up-water-complaint"],
    keywords: ["water", "pani", "पानी", "paani", "jal", "जल", "tap", "tanker", "टैंकर", "water supply", "no water", "dirty water", "गंदा पानी", "pipeline", "पाइपलाइन", "handpump", "हैंडपंप", "borewell"],
    authority: b("Your urban local body (city) or the district administration (village). The water body for your area is not verified.", "आपका नगरीय निकाय (शहर) या जिला प्रशासन (गाँव)। आपके क्षेत्र की जल संस्था सत्यापित नहीं है।"), departmentId: "up-urban",
    channels: [{ kind: "online", label: b("e-Nagarsewa: Public Grievance service", "ई-नगर सेवा: जन शिकायत सेवा"), url: "http://e-nagarsewaup.gov.in/ulbapps/", src: ["enagarsewa"] }, { kind: "online", label: b("Jansunwai-Samadhan", "जनसुनवाई-समाधान"), url: "https://jansunwai.up.nic.in/", src: ["jansunwai"] }],
    caveat: b("We could not verify a water helpline. Check your Nagar Nigam or Nagar Palika website for the water department's number.", "हम जल हेल्पलाइन सत्यापित नहीं कर पाए। जल विभाग के नंबर के लिए अपने नगर निगम या नगर पालिका की वेबसाइट देखें।"),
    sources: ["enagarsewa", "jansunwai"], verification: "needs_verification",
  },
  {
    id: "transport", name: b("Transport office, licence or RTO matter", "परिवहन कार्यालय, लाइसेंस या आरटीओ मामला"), serviceIds: ["up-learner-licence", "up-driving-licence", "up-vehicle-registration"],
    keywords: ["rto", "licence", "license", "driving", "dl", "ll", "vehicle", "registration", "challan", "परिवहन", "लाइसेंस", "आरटीओ", "वाहन", "चालान", "parivahan", "bus", "बस"],
    authority: b("The Transport Department and your RTO, through the state grievance system", "परिवहन विभाग और आपका आरटीओ, राज्य शिकायत प्रणाली के माध्यम से"), departmentId: "up-lokshikayat",
    channels: [{ kind: "online", label: b("Jansunwai-Samadhan portal", "जनसुनवाई-समाधान पोर्टल"), url: "https://jansunwai.up.nic.in/", src: ["jansunwai"] }],
    caveat: b("We could not verify a dedicated transport grievance channel, so the general state grievance system is shown.", "समर्पित परिवहन शिकायत माध्यम हम सत्यापित नहीं कर पाए, इसलिए सामान्य राज्य शिकायत प्रणाली दिखाई गई है।"),
    sources: ["jansunwai"], verification: "partially_verified",
  },
  {
    id: "other", name: b("Other or unclear", "अन्य या अस्पष्ट"), serviceIds: [],
    keywords: [],
    authority: b("Start with the department that is responsible, or the general state grievance system", "जो विभाग जिम्मेदार है उससे शुरू करें, या सामान्य राज्य शिकायत प्रणाली"), departmentId: "up-lokshikayat",
    channels: [{ kind: "online", label: b("Jansunwai-Samadhan (UP) or CPGRAMS (central)", "जनसुनवाई-समाधान (यूपी) या सीपीग्राम्स (केंद्र)"), url: "https://jansunwai.up.nic.in/", src: ["jansunwai", "cpgrams"] }],
    caveat: b("Police matters, emergencies and court cases are not handled by these portals. Use the proper official channel for those.", "पुलिस के मामले, आपातकाल और न्यायालय के मामले इन पोर्टलों से नहीं देखे जाते। उनके लिए उचित आधिकारिक माध्यम अपनाएँ।"),
    sources: ["jansunwai", "cpgrams"], verification: "partially_verified",
  },
];
