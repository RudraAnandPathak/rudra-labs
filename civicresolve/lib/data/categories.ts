import { b, type Bi } from "../i18n";
import type { CategoryId } from "./types";

export interface CategoryInfo { id: CategoryId; name: Bi; blurb: Bi; icon: "GraduationCap" | "HeartPulse" | "Wheat" | "Briefcase" | "FileBadge" | "Building2" | "MessageSquareWarning" | "Bus" }
/** The eight categories of the service network. Counts shown in the UI are computed from the dataset, never typed in. */
export const CATEGORIES: CategoryInfo[] = [
  { id: "education", name: b("Education", "शिक्षा"), blurb: b("Scholarships and student support", "छात्रवृत्ति और छात्र सहायता"), icon: "GraduationCap" },
  { id: "healthcare", name: b("Healthcare", "स्वास्थ्य"), blurb: b("Health schemes and services", "स्वास्थ्य योजनाएँ और सेवाएँ"), icon: "HeartPulse" },
  { id: "agriculture", name: b("Agriculture", "कृषि"), blurb: b("Farmer schemes and registration", "किसान योजनाएँ और पंजीकरण"), icon: "Wheat" },
  { id: "employment", name: b("Employment", "रोज़गार"), blurb: b("Job registration and employment services", "रोज़गार पंजीकरण और सेवाएँ"), icon: "Briefcase" },
  { id: "certificates", name: b("Certificates", "प्रमाणपत्र"), blurb: b("Income, caste, domicile, birth, death", "आय, जाति, निवास, जन्म, मृत्यु"), icon: "FileBadge" },
  { id: "municipal", name: b("Municipal services", "नगरीय सेवाएँ"), blurb: b("Ration, civic and local body services", "राशन, नगर और स्थानीय निकाय सेवाएँ"), icon: "Building2" },
  { id: "grievances", name: b("Public grievances", "लोक शिकायतें"), blurb: b("Electricity, consumer and public complaints", "बिजली, उपभोक्ता और जन शिकायतें"), icon: "MessageSquareWarning" },
  { id: "transport", name: b("Transport", "परिवहन"), blurb: b("Licences and vehicle services", "लाइसेंस और वाहन सेवाएँ"), icon: "Bus" },
];
export const CATEGORY_BY_ID = Object.fromEntries(CATEGORIES.map((c) => [c.id, c])) as Record<CategoryId, CategoryInfo>;
