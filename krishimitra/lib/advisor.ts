import type { Bi } from "./i18n";
import { InputError } from "./errors";
import { b } from "./i18n";
import type { Crop, Season, SoilType } from "./data/crops";
import { CROPS } from "./data/crops";
import { regionTier, type RegionTier } from "./data/states";

export type WaterAccess = "rainfed" | "limited" | "assured";
export interface AdvisorInput {
  season: Season;
  state?: string | null;
  soilType: SoilType;
  ph?: number | null;
  ecDsm?: number | null;
  water: WaterAccess;
}
export type Suitability = "well_suited" | "possible" | "not_recommended";
export interface CropAdvice {
  crop: Crop;
  suitability: Suitability;
  score: number;
  reasons: Bi[];
  cautions: Bi[];
}
export interface AdvisorResult {
  tier: RegionTier;
  tierNote: Bi;
  missing: Bi[];
  results: CropAdvice[];
  label: Bi;
}
export class AdvisorInputError extends InputError {}

export const SUITABILITY_LABEL: Record<Suitability, Bi> = {
  well_suited: b("Well suited", "अच्छी तरह उपयुक्त"),
  possible: b("Possible with care", "सावधानी से संभव"),
  not_recommended: b("Not recommended for these conditions", "इन परिस्थितियों में अनुशंसित नहीं"),
};
const TIER_NOTE: Record<RegionTier, Bi> = {
  up: b("Uttar Pradesh: crop timing and suitability here follow general references for the Indo-Gangetic plains. They are not verified for your district.", "उत्तर प्रदेश: यहाँ फसल का समय और उपयुक्तता गंगा के मैदान के सामान्य संदर्भों पर आधारित है। आपके ज़िले के लिए सत्यापित नहीं है।"),
  nearby: b("Your state is close to the Indo-Gangetic plains, so the general reference is a reasonable guide, but local varieties and dates can differ.", "आपका राज्य गंगा के मैदान के निकट है, इसलिए सामान्य संदर्भ ठीक मार्गदर्शन है, पर स्थानीय किस्में और तारीख़ें अलग हो सकती हैं।"),
  general: b("This is general guidance. Crop timing and suitability in your state can differ a lot, so check with your state agriculture department or KVK.", "यह सामान्य मार्गदर्शन है। आपके राज्य में फसल का समय और उपयुक्तता काफ़ी अलग हो सकती है, इसलिए राज्य कृषि विभाग या KVK से पूछें।"),
};

export function advise(input: AdvisorInput): AdvisorResult {
  if (!["kharif", "rabi", "zaid"].includes(input.season)) throw new AdvisorInputError("Unknown season.");
  if (input.ph != null && !(input.ph >= 3 && input.ph <= 11)) throw new AdvisorInputError("pH must be between 3 and 11.");
  if (input.ecDsm != null && !(input.ecDsm >= 0 && input.ecDsm <= 40)) throw new AdvisorInputError("EC must be between 0 and 40 dS/m.");
  const tier = regionTier(input.state);
  const missing: Bi[] = [];
  if (input.soilType === "unknown") missing.push(b("Soil type", "मिट्टी का प्रकार"));
  if (input.ph == null) missing.push(b("Soil pH", "मिट्टी का pH"));
  if (input.ecDsm == null) missing.push(b("Soil salinity (EC)", "मिट्टी की लवणता (EC)"));
  if (!input.state) missing.push(b("State", "राज्य"));

  const results: CropAdvice[] = [];
  for (const crop of CROPS) {
    if (!crop.seasons.includes(input.season)) continue;
    let score = 50;
    const reasons: Bi[] = [];
    const cautions: Bi[] = [];
    let blocked = false;
    reasons.push(b(`Grown in the ${input.season} season.`, `${input.season === "kharif" ? "खरीफ" : input.season === "rabi" ? "रबी" : "जायद"} मौसम में उगाई जाती है।`));

    const fit = input.soilType === "unknown" ? undefined : crop.soil[input.soilType];
    if (fit === "good") { score += 20; reasons.push(b("Your soil type is a good match.", "आपकी मिट्टी का प्रकार अच्छा मेल है।")); }
    else if (fit === "ok") { score += 8; reasons.push(b("Your soil type is acceptable.", "आपकी मिट्टी का प्रकार स्वीकार्य है।")); }
    else if (fit === "poor") { score -= 25; cautions.push(b("Your soil type is a poor match for this crop.", "आपकी मिट्टी का प्रकार इस फसल के लिए ठीक नहीं।")); }
    else if (input.soilType !== "unknown") { score -= 10; cautions.push(b("This crop is not commonly grown on your soil type.", "यह फसल आपकी मिट्टी पर आमतौर पर नहीं उगाई जाती।")); }

    if (input.ph != null) {
      const [lo, hi] = crop.ph;
      if (input.ph >= lo && input.ph <= hi) { score += 12; reasons.push(b(`pH ${input.ph} is inside the usual range (${lo} to ${hi}).`, `pH ${input.ph} सामान्य सीमा (${lo} से ${hi}) में है।`)); }
      else if (input.ph >= lo - 0.5 && input.ph <= hi + 0.5) { score -= 6; cautions.push(b(`pH ${input.ph} is slightly outside the usual range (${lo} to ${hi}).`, `pH ${input.ph} सामान्य सीमा (${lo} से ${hi}) से थोड़ा बाहर है।`)); }
      else { score -= 22; cautions.push(b(`pH ${input.ph} is well outside the usual range (${lo} to ${hi}).`, `pH ${input.ph} सामान्य सीमा (${lo} से ${hi}) से काफ़ी बाहर है।`)); }
    }
    if (input.ecDsm != null) {
      const thr = crop.ecThresholdDsm ?? (crop.ecClass === "sensitive" ? 1.5 : crop.ecClass === "moderate" ? 3 : 6);
      if (input.ecDsm <= thr) { score += 6; reasons.push(b(`Salinity (EC ${input.ecDsm} dS/m) is within what this crop tolerates (about ${thr}).`, `लवणता (EC ${input.ecDsm} dS/m) इस फसल की सहनशीलता (लगभग ${thr}) में है।`)); }
      else if (input.ecDsm <= thr * 1.6) { score -= 14; cautions.push(b(`Salinity (EC ${input.ecDsm} dS/m) is above the level where yield starts to fall (about ${thr}).`, `लवणता (EC ${input.ecDsm} dS/m) उस स्तर से ऊपर है जहाँ उपज घटने लगती है (लगभग ${thr})।`)); }
      else { score -= 30; blocked = crop.ecClass === "sensitive"; cautions.push(b(`Salinity (EC ${input.ecDsm} dS/m) is high for this crop (yield declines above about ${thr}).`, `लवणता (EC ${input.ecDsm} dS/m) इस फसल के लिए अधिक है (लगभग ${thr} से ऊपर उपज घटती है)।`)); }
    }
    if (input.water === "rainfed") {
      if (crop.rainfedPossible) { score += 4; reasons.push(b("Can be grown on rainfall alone in a normal season.", "सामान्य मौसम में केवल बारिश से उगाई जा सकती है।")); }
      else if (crop.waterNeed === "high") { score -= 30; blocked = true; cautions.push(b("Needs a lot of water and dependable irrigation.", "बहुत पानी और भरोसेमंद सिंचाई चाहिए।")); }
      else { score -= 15; cautions.push(b("Normally needs irrigation; rainfall alone is risky.", "आमतौर पर सिंचाई चाहिए; केवल बारिश जोखिम भरी है।")); }
    } else if (input.water === "limited") {
      if (crop.waterNeed === "high") { score -= 14; cautions.push(b("High water need; limited water can reduce the crop.", "पानी की माँग अधिक; सीमित पानी से फसल घट सकती है।")); }
      else if (crop.waterNeed === "low") { score += 5; reasons.push(b("Low water need suits limited water.", "कम पानी की माँग सीमित पानी में ठीक है।")); }
    } else { score += 2; }

    score = Math.max(0, Math.min(100, score));
    const suitability: Suitability = blocked || score < 40 ? "not_recommended" : score >= 70 ? "well_suited" : "possible";
    results.push({ crop, suitability, score, reasons, cautions });
  }
  results.sort((a, c) => c.score - a.score);
  return {
    tier, tierNote: TIER_NOTE[tier], missing, results,
    label: b("General guidance from soil, pH, salinity, water and season. It does not predict yield, price or income.", "मिट्टी, pH, लवणता, पानी और मौसम पर आधारित सामान्य मार्गदर्शन। यह उपज, भाव या आय का अनुमान नहीं देता।"),
  };
}
