import type { Bi } from "../i18n";
import type { Service, Source } from "../data/types";
import { sourcesFor } from "../data";
import { buildChecklist } from "./checklist";

export interface GuideStep {
  n: number; id: string; title: Bi; description: Bi;
  documents: Bi[]; where?: Bi; url?: string; outcome?: Bi; mistakes: Bi[]; warnings: Bi[];
  sources: Source[]; kind: "official" | "general"; done: boolean;
}
export interface Guide { serviceId: string; steps: GuideStep[]; progress: { done: number; total: number }; notice: Bi; notVerified: boolean }

const MISTAKES: Bi[] = [
  { en: "Names, dates of birth or addresses that differ between your documents.", hi: "दस्तावेज़ों में नाम, जन्म तिथि या पते का अलग-अलग होना।" },
  { en: "Blurred or cropped scans and photos.", hi: "धुंधले या कटे हुए स्कैन और फोटो।" },
];
/**
 * Builds the guide from the service record. Steps that come from an official page carry that source. Two bracketing
 * steps (prepare and keep proof) are general advice and are labelled so. CivicResolve never submits anything.
 */
export function buildGuide(service: Service, done: string[] = []): Guide {
  const c = buildChecklist(service);
  const docNames = [...c.required, ...c.conditional].map((d) => d.name);
  const official: GuideStep[] = service.steps.map((s) => ({
    n: 0, id: s.id, title: s.title, description: s.detail, documents: [], where: s.where, url: s.url, outcome: s.outcome, mistakes: [], warnings: s.warning ? [s.warning] : [], sources: sourcesFor(s.src), kind: "official" as const, done: done.includes(s.id),
  }));
  const prepare: GuideStep = {
    n: 0, id: "prepare", kind: "general", done: done.includes("prepare"), documents: docNames, mistakes: MISTAKES, warnings: [], sources: [],
    title: { en: "Prepare your documents", hi: "अपने दस्तावेज़ तैयार करें" },
    description: c.verified
      ? { en: "Collect the documents in the checklist and keep clear copies or scans ready. Use the Checklist page to mark what you have.", hi: "चेकलिस्ट के दस्तावेज़ इकट्ठा करें और साफ़ प्रतियाँ या स्कैन तैयार रखें। जो आपके पास है उसे चेकलिस्ट पृष्ठ पर चिह्नित करें।" }
      : { en: "The official pages we read do not list documents for this service. Ask the official portal or office what to bring.", hi: "हमारे पढ़े आधिकारिक पृष्ठ इस सेवा के दस्तावेज़ नहीं बताते। आधिकारिक पोर्टल या कार्यालय से पूछें कि क्या लाना है।" },
  };
  const keep: GuideStep = {
    n: 0, id: "keep-proof", kind: "general", done: done.includes("keep-proof"), documents: [], mistakes: [], warnings: [], sources: [],
    title: { en: "Keep your acknowledgement and follow up", hi: "पावती सँभालकर रखें और पूछताछ करें" },
    description: { en: "Save the acknowledgement or reference number you receive. Record it on the Tracker page and follow up on the official portal or at the office.", hi: "मिली पावती या संदर्भ संख्या सँभालकर रखें। इसे ट्रैकर पृष्ठ पर दर्ज करें और आधिकारिक पोर्टल या कार्यालय में पूछताछ करें।" },
    outcome: { en: "You can show proof of your application if there is a delay.", hi: "देरी होने पर आप आवेदन का प्रमाण दिखा सकते हैं।" },
  };
  const steps = [prepare, ...official, keep].map((s, i) => ({ ...s, n: i + 1 }));
  return {
    serviceId: service.id, steps, progress: { done: steps.filter((s) => s.done).length, total: steps.length },
    notVerified: service.steps.length === 0,
    notice: { en: "CivicResolve guides you. It does not submit applications on your behalf. You apply on the official portal or office.", hi: "सिविकरिज़ॉल्व आपका मार्गदर्शन करता है। यह आपकी ओर से आवेदन जमा नहीं करता। आवेदन आप आधिकारिक पोर्टल या कार्यालय में करते हैं।" },
  };
}
