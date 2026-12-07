import type { Source } from "./types";

const R = "2026-12-01";
const s = (id: string, url: string, title: string, publisher: string, note?: string): Source => ({ id, url, title, publisher, retrieved: R, note });

/**
 * Every source here is an official government page that was opened and read on the retrieval date.
 * Several official portals (e-District UP, Parivahan, the UP scholarship portal) refuse automated access, so
 * for those only what was visible in the search extract of the official page is used, and the note says so.
 */
export const SOURCES: Source[] = [
  // Certificates: e-District UP
  s("edistrict", "https://edistrict.up.gov.in/edistrictup/", "e-District Uttar Pradesh citizen portal", "Government of Uttar Pradesh (e-District)", "Portal address as printed on the official domicile checklist and district pages. The portal itself could not be opened automatically."),
  s("edistrict-domicile-pdf", "https://edistrict.up.gov.in/edistrictup/Services/new_online_service_pdf/Domicile_Certificate.pdf", "Procedure and Checklist: Domicile Certificate", "Revenue Department, Government of Uttar Pradesh", "Read from the search extract of the official PDF: applicability, 20-day SLA, documents and the first login steps."),
  s("india-edistrict", "https://www.india.gov.in/services/details/uttar-pradesh-e-district-services", "Uttar Pradesh e-District Services", "National Portal of India", "Confirms caste, income, residence (domicile), birth and death certificates are offered through UP e-District."),
  s("kanpur-income", "https://kanpurnagar.nic.in/service/income-certificate/", "Income Certificate, Kanpur Nagar", "District Administration, Kanpur Nagar", "District page. The page itself is old, so the document list may have changed."),
  s("azamgarh-income", "https://azamgarh.nic.in/service/income-certificate/", "Income Certificate, Azamgarh", "District Administration, Azamgarh"),
  s("gbnagar-income", "https://gbnagar.nic.in/service/income-certificate/", "Income Certificate, Gautam Buddha Nagar", "District Administration, Gautam Buddha Nagar"),
  s("mau-income", "https://mau.nic.in/en/service/income-certificate/", "Income Certificate, Mau", "District Administration, Mau"),
  s("chandauli-caste", "https://chandauli.nic.in/service/caste-certificate/", "Caste Certificate, Chandauli", "District Administration, Chandauli"),
  s("kanpur-caste", "https://kanpurnagar.nic.in/service/caste-certificate/", "Caste Certificate, Kanpur Nagar", "District Administration, Kanpur Nagar"),
  s("azamgarh-domicile", "https://azamgarh.nic.in/service/domicile-certificate/", "Domicile Certificate, Azamgarh", "District Administration, Azamgarh"),
  s("mau-domicile", "https://mau.nic.in/en/service/domicile-certificate/", "Domicile Certificate, Mau", "District Administration, Mau"),
  s("chandauli-residence", "https://chandauli.nic.in/service/residence-certificate/", "Residence Certificate, Chandauli", "District Administration, Chandauli"),
  s("bijnor-certs", "https://bijnor.nic.in/service/residence-certificate/", "Residence Certificate, Bijnor", "District Administration, Bijnor", "States that caste, income, domicile, birth and death certificates are applied for online through e-District, via a CSC/Lokvani centre or the citizen portal."),
  s("saharanpur-certs", "https://saharanpur.nic.in/service/online-certificates/", "Online Certificates, Saharanpur", "District Administration, Saharanpur", "Lists income, caste and domicile certificates, and birth and death certificates for rural areas only, through e-District."),
  // Birth and death, municipal
  s("enagarsewa", "http://e-nagarsewaup.gov.in/ulbapps/", "e-Nagarsewa Uttar Pradesh: Urban Local Bodies", "Urban Development Department, Government of Uttar Pradesh", "Service list as printed on the portal home page. The extract is from an older crawl, so check the live portal."),
  s("enagarsewa-help", "http://e-nagarsewaup.gov.in/ulbapps/how_to/listpage.html", "e-Nagarsewa help guide for citizens", "Urban Development Department, Government of Uttar Pradesh", "Registration and login steps for birth and death certificates."),
  s("varanasi-bd", "https://varanasi.nic.in/service/apply-for-death-certificate/", "Apply for Birth/Death Certificate, Varanasi", "District Administration, Varanasi", "Points to the national Civil Registration System portal. Gives the Nagar Nigam office phone."),
  s("kmc-kanpur", "https://kmc.up.nic.in/records-birth-death.html", "Kanpur Nagar Nigam: birth and death records", "Kanpur Nagar Nigam", "City-specific complaint numbers printed on the page header."),
  s("upcmo-janhit", "https://upcmo.up.nic.in/janhit.htm", "Services under the Janhit Guarantee Act 2011", "Chief Minister's Office, Uttar Pradesh", "Lists notified services and grievance routes. Mentions the Chief Minister helpline 1076. The page is old."),
  s("national-services-up", "https://services.india.gov.in/service/state_services?sd_id=3734&ln=en", "Uttar Pradesh services", "National Government Services Portal"),
  // Scholarship
  s("scholarship-up", "https://scholarship.up.gov.in/", "UP Scholarship and Fee Reimbursement Online System", "Government of Uttar Pradesh", "Home page lists the Social Welfare, Backward Class Welfare and Minority Welfare registration routes. Eligibility and amounts were not readable, so they are not stated here."),
  s("scholarship-register", "https://scholarship.up.gov.in/RegistrationNew.aspx", "UP Scholarship student registration", "Government of Uttar Pradesh", "Lists Prematric, Postmatric Intermediate, Postmatric Other Than Intermediate and Postmatric Other State, fresh and renewal."),
  // Employment
  s("sewayojan", "https://sewayojan.up.nic.in/IEP/login.aspx", "Rojgaar Sangam (Sewayojan)", "Department of Employment, Government of Uttar Pradesh"),
  s("chandauli-employment", "https://chandauli.nic.in/service/employment-exchange-registration/", "Employment Exchange Registration, Chandauli", "District Administration, Chandauli"),
  s("gorakhpur-employment", "https://gorakhpur.nic.in/service/employment-exchange-registration/", "Employment Exchange Registration, Gorakhpur", "District Administration, Gorakhpur"),
  s("ghaziabad-employment", "https://ghaziabad.nic.in/en/service/registration-for-employment/", "Registration for Employment, Ghaziabad", "District Administration, Ghaziabad", "Page is several years old."),
  // Food and civil supplies
  s("fcs-home", "https://fcs.up.gov.in/", "Aapurti: Food and Civil Supplies Department, Uttar Pradesh", "Food and Civil Supplies Department, Uttar Pradesh", "Toll-free and helpline numbers as printed on the home page."),
  s("fcs-forms", "https://fcs.up.gov.in/Important/formdownload-en.aspx", "Aapurti: download forms", "Food and Civil Supplies Department, Uttar Pradesh", "Lists ration card application forms for rural and urban areas."),
  s("nfsa-up", "https://nfsa.gov.in/state/up", "NFSA: State Uttar Pradesh", "Department of Food and Public Distribution, Government of India", "Lists UP PDS schemes (AAY, Annapurna, Priority Household) and the state grievance system."),
  s("barabanki-pds", "https://barabanki.nic.in/service/public-distribution-system/", "Public Distribution System, Barabanki", "District Administration, Barabanki", "States ration card applications under NFSA can be made online from any CSC."),
  // Electricity
  s("uppcl-home", "https://www.uppcl.org/uppcl/en", "Uttar Pradesh Power Corporation Limited", "UPPCL, Government of Uttar Pradesh", "Home page lists toll-free numbers: 1912 and 1800-410-1912."),
  s("uppcl-consumer", "https://consumer.uppcl.org/wss/dashboard", "UPPCL consumer portal", "UPPCL, Government of Uttar Pradesh", "States consumers can contact 1912 for complaint registration and resolution."),
  s("uppcl-cgrf", "https://cgrf.uppcl.org/About_Us.php", "UPPCL Consumer Grievance Redressal Forum", "UPPCL, Government of Uttar Pradesh", "CGRF is a statutory body under Section 42(5) of the Electricity Act, 2003."),
  // Grievance systems
  s("nch", "https://consumerhelpline.gov.in/", "National Consumer Helpline", "Department of Consumer Affairs, Government of India"),
  s("cpgrams", "https://pgportal.gov.in/", "CPGRAMS", "Department of Administrative Reforms and Public Grievances, Government of India"),
  s("jansunwai", "https://jansunwai.up.nic.in/", "Jansunwai-Samadhan (IGRS)", "Lok Shikayat Vibhag, Chief Minister's Office, Uttar Pradesh"),
  // Transport
  s("up-transport-ll", "http://uptransport.upsdc.gov.in/en-us/GuideLines/Guidelines", "Learning Licence guidelines", "Transport Department, Government of Uttar Pradesh", "Old page (several years). Parivahan says the flow can differ by state, so treat it as a guide."),
  s("up-transport-dl", "http://uptransport.upsdc.gov.in/en-us/GuideLines/Guidelines1", "Driving Licence guidelines", "Transport Department, Government of Uttar Pradesh", "Old page. States the licence application needs a learner licence more than 30 days old."),
  s("parivahan-ll", "https://parivahan.gov.in/en/node/122", "How to apply for a learner's licence", "Ministry of Road Transport and Highways, Government of India", "States the flow may differ from state to state."),
  s("parivahan-dl", "https://parivahan.gov.in/parivahan/en/content/how-can-i-obtain-permanent-driving-licence", "How can I obtain a permanent driving licence", "Ministry of Road Transport and Highways, Government of India"),
  s("parivahan-form2", "https://parivahan.gov.in/sites/default/files/DownloadForm/cmvr/FORM-2.pdf", "CMV Form 2: licence application", "Ministry of Road Transport and Highways, Government of India", "Photo upload size, and the proof of age and address list, as printed on the form."),
  // Central schemes
  s("pmkisan-home", "https://pmkisan.gov.in/", "PM-Kisan Samman Nidhi", "Department of Agriculture and Farmers Welfare, Government of India"),
  s("pmkisan-register", "https://pmkisan.gov.in/RegistrationFormupdated.aspx", "PM-Kisan new farmer registration", "Department of Agriculture and Farmers Welfare, Government of India", "Registration requires Aadhaar authentication."),
  s("pib-pmkisan", "https://www.pib.gov.in/PressReleseDetailm.aspx?PRID=2191651&reg=48&lang=2", "21st instalment of PM-KISAN", "Press Information Bureau, Government of India"),
  s("pib-pmkisan-2020", "https://www.pib.gov.in/PressReleseDetailm.aspx?PRID=1604017&reg=48&lang=2", "PM-KISAN completes one year", "Press Information Bureau, Government of India", "States Rs 6,000 a year in three tranches and the enrolment route (patwari, nodal officer, self-registration)."),
  s("umang-pmkisan", "https://web.umang.gov.in/landing/scheme/detail/pradhan-mantri-kisan-samman-nidhi_pm-kisan.html", "Pradhan Mantri Kisan Samman Nidhi", "UMANG, Government of India", "Exclusion categories."),
  s("pmkmy-faq", "https://pmkisan.gov.in/Documents/PM-KMY%20-%20FAQs.pdf", "PM-KMY frequently asked questions", "Department of Agriculture and Farmers Welfare, Government of India", "Age, landholding and ineligibility rules."),
  s("pib-pmkmy", "https://pib.gov.in/PressNoteDetails.aspx?NoteId=159959&ModuleId=3&reg=3&lang=1", "7 years of PM Kisan Maandhan Yojana", "Press Information Bureau, Government of India"),
  // Health
  s("pmjay-nha", "https://nha.gov.in/PM-JAY", "About PM-JAY", "National Health Authority, Government of India", "Describes the citizen portal for eligibility search and the 14555 call centre. Page is old."),
  s("pmjay-mera", "https://mera.pmjay.gov.in/search/login", "PM-JAY beneficiary search", "National Health Authority, Government of India", "States that no application is needed to claim benefits and that you identify yourself at an empanelled hospital or CSC. Older page."),
  s("pmjay-support", "https://supportbeta.nha.gov.in/", "PM-JAY Technical Support Centre", "National Health Authority, Government of India", "Lists helpline 14555 / 1800111565."),
  s("pib-pmjay-70", "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2110780", "Comprehensive health plan for senior citizens (Parliament question)", "Press Information Bureau, Government of India", "States Rs 5 lakh cover per family per year and enrolment routes for senior citizens aged 70 and above."),
  s("pib-pmjay-vvc", "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2099545&reg=48&lang=2", "Update on Ayushman Vay Vandana scheme", "Press Information Bureau, Government of India", "Free treatment up to Rs 5 lakh a year for all senior citizens aged 70 and above; missed-call helpline 1800-110-770."),
  // National portals
  s("umang", "https://web.umang.gov.in/", "UMANG", "Government of India"),
  s("digilocker", "https://digilocker.gov.in/", "DigiLocker", "Government of India"),
  s("india-gov", "https://www.india.gov.in/", "National Portal of India", "Government of India"),
];

export const SOURCE_BY_ID: Record<string, Source> = Object.fromEntries(SOURCES.map((x) => [x.id, x]));
export const GOV_HOST = /(^|\.)(gov\.in|nic\.in|gov|uppcl\.org)$/i; // uppcl.org: UP Power Corporation Ltd, a state-government utility whose portal is not on gov.in
export const sourceUrl = (id: string) => SOURCE_BY_ID[id]?.url;
