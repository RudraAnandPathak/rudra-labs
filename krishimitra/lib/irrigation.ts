import type { Bi } from "./i18n";
import { InputError } from "./errors";
import { b } from "./i18n";
import type { SoilType } from "./data/crops";
import { cropById } from "./data/crops";
import { areaToM2, M2_PER_ACRE, M2_PER_HECTARE, round, type Area } from "./units";

export type Stage = "initial" | "development" | "mid" | "late";
export type Method = "surface" | "sprinkler" | "drip";

export const STAGES: { id: Stage; label: Bi }[] = [
  { id: "initial", label: b("Initial (sowing to establishment)", "प्रारंभिक (बुवाई से जमाव तक)") },
  { id: "development", label: b("Development (rapid growth)", "विकास (तेज़ बढ़वार)") },
  { id: "mid", label: b("Mid-season (flowering, grain/fruit set)", "मध्य अवस्था (फूल, दाना/फल बनना)") },
  { id: "late", label: b("Late (maturity)", "अंतिम (पकना)") },
];
export const METHODS: { id: Method; label: Bi; efficiency: number }[] = [
  { id: "surface", label: b("Surface / flood / furrow", "सतही / बाढ़ / कूंड"), efficiency: 0.6 },
  { id: "sprinkler", label: b("Sprinkler", "फव्वारा"), efficiency: 0.75 },
  { id: "drip", label: b("Drip", "ड्रिप (टपक)"), efficiency: 0.9 },
];

/** Approximate available water capacity in mm of water per metre of soil depth. Typical values; local soils differ. */
export const AWC_MM_PER_M: Record<SoilType, number> = { sandy: 70, sandy_loam: 100, loam: 140, clay_loam: 150, clay: 160, alluvial: 140, black: 170, red: 100, laterite: 90, saline_alkaline: 120, unknown: 120 };
const ROOT_FRACTION: Record<Stage, number> = { initial: 0.3, development: 0.6, mid: 1, late: 1 };

export interface IrrigationInput {
  cropId: string;
  stage: Stage;
  soilType: SoilType;
  area: Area;
  method: Method;
  /** Mean reference evapotranspiration, mm/day. From the forecast or entered by the farmer. */
  et0MmPerDay: number;
  et0Source: "forecast" | "user";
  periodDays: number;
  /** Expected rainfall over the period, mm. */
  rainfallMm: number;
  efficiencyOverride?: number | null;
  /** Farmer-known extra available water to subtract (mm), optional. */
  waterInSoilMm?: number | null;
}

export class IrrigationInputError extends InputError {
  constructor(field: string, message: string) {
    super(message, field);
  }
}

export function stageKc(kc: { ini: number; mid: number; end: number }, stage: Stage): number {
  switch (stage) {
    case "initial": return kc.ini;
    case "development": return (kc.ini + kc.mid) / 2;
    case "mid": return kc.mid;
    case "late": return (kc.mid + kc.end) / 2;
  }
}

/** FAO/AGLW effective rainfall formula (monthly basis), applied to the period scaled to 30 days. */
export function effectiveRainfall(rainMm: number, days: number): number {
  if (rainMm <= 0) return 0;
  const monthly = (rainMm * 30) / days;
  const pe = monthly <= 70 ? 0.6 * monthly - 10 : 0.8 * monthly - 24;
  return Math.max(0, (pe * days) / 30);
}

export interface IrrigationResult {
  cropName: Bi;
  kc: number;
  etcMmPerDay: number;
  etcPeriodMm: number;
  rainfallMm: number;
  effectiveRainMm: number;
  netIrrigationMm: number;
  efficiency: number;
  grossIrrigationMm: number;
  volumeM3: number;
  volumeLitres: number;
  perHectareM3: number;
  perAcreM3: number;
  areaM2: number;
  interval: { days: number | null; netDepthMm: number | null; grossDepthMm: number | null; volumeM3: number | null; note: Bi };
  notes: Bi[];
  assumptions: Bi[];
  label: Bi;
}

export function calculateIrrigation(input: IrrigationInput): IrrigationResult {
  const crop = cropById(input.cropId);
  if (!crop) throw new IrrigationInputError("cropId", "Unknown crop.");
  if (!(input.periodDays >= 1 && input.periodDays <= 60)) throw new IrrigationInputError("periodDays", "Period must be between 1 and 60 days.");
  if (!(input.et0MmPerDay >= 0 && input.et0MmPerDay <= 15)) throw new IrrigationInputError("et0MmPerDay", "Reference evapotranspiration must be between 0 and 15 mm per day.");
  if (!(input.rainfallMm >= 0 && input.rainfallMm <= 1500)) throw new IrrigationInputError("rainfallMm", "Rainfall must be between 0 and 1500 mm.");
  let areaM2: number;
  try { areaM2 = areaToM2(input.area); } catch (e) { throw new IrrigationInputError("area", (e as Error).message); }
  const methodInfo = METHODS.find((m) => m.id === input.method)!;
  const eff = input.efficiencyOverride ?? methodInfo.efficiency;
  if (!(eff > 0.2 && eff <= 1)) throw new IrrigationInputError("efficiency", "Efficiency must be above 0.2 and at most 1.");

  const kc = stageKc(crop.kc, input.stage);
  const etc = kc * input.et0MmPerDay;
  const etcPeriod = etc * input.periodDays;
  const eRain = effectiveRainfall(input.rainfallMm, input.periodDays);
  const soilWater = Math.max(0, input.waterInSoilMm ?? 0);
  const net = Math.max(0, etcPeriod - eRain - soilWater);
  const gross = net / eff;
  const volumeM3 = (gross * areaM2) / 1000;

  const awc = AWC_MM_PER_M[input.soilType];
  const root = crop.rootDepthM * ROOT_FRACTION[input.stage];
  const taw = awc * root;
  const raw = crop.depletionP * taw;
  const isRice = crop.id === "rice";
  let interval: IrrigationResult["interval"];
  if (isRice) {
    interval = { days: null, netDepthMm: null, grossDepthMm: null, volumeM3: null, note: b("Flooded rice is managed by keeping a shallow water layer, not by a fixed interval. Follow your local advisory for alternate wetting and drying.", "बाढ़ वाले धान में निश्चित अंतराल की जगह उथला पानी बनाए रखा जाता है। एकांतर गीला-सूखा के लिए स्थानीय सलाह मानें।") };
  } else if (input.method === "drip") {
    interval = { days: null, netDepthMm: round(etc, 2), grossDepthMm: round(etc / eff, 2), volumeM3: round(((etc / eff) * areaM2) / 1000, 2), note: b("Drip systems apply small amounts every day or every other day. The figure shown is the daily requirement.", "ड्रिप में रोज़ या एक दिन छोड़कर थोड़ा पानी दिया जाता है। दिखाया गया मान रोज़ की ज़रूरत है।") };
  } else if (etc > 0 && raw > 0) {
    const days = Math.max(1, Math.floor(raw / etc));
    interval = { days, netDepthMm: round(raw, 1), grossDepthMm: round(raw / eff, 1), volumeM3: round(((raw / eff) * areaM2) / 1000, 1), note: b(`Roughly every ${days} day(s) the soil in the root zone will have used up the readily available water.`, `लगभग हर ${days} दिन में जड़ क्षेत्र की आसानी से उपलब्ध नमी खत्म हो जाएगी।`) };
  } else {
    interval = { days: null, netDepthMm: null, grossDepthMm: null, volumeM3: null, note: b("Crop water use is near zero in this period, so no interval is calculated.", "इस अवधि में फसल का पानी उपयोग लगभग शून्य है, इसलिए अंतराल नहीं निकाला गया।") };
  }

  const notes: Bi[] = [];
  if (isRice) notes.push(b("Transplanted flooded rice needs much more than this figure because of puddling, seepage and percolation. This result is crop water use only.", "रोपाई वाले बाढ़ वाले धान में पडलिंग, रिसाव और नीचे जाने वाले पानी के कारण इस मान से कहीं अधिक पानी लगता है। यह परिणाम केवल फसल का उपयोग है।"));
  if (net === 0) notes.push(b("Expected rainfall and stored soil water cover crop use over this period, so little or no irrigation is indicated. Check again if the weather changes.", "अनुमानित बारिश और मिट्टी की नमी इस अवधि की फसल ज़रूरत पूरी करती है, इसलिए सिंचाई की ज़रूरत कम या नहीं दिखती। मौसम बदले तो दोबारा जाँचें।"));
  if (crop.waterNote) notes.push(crop.waterNote);
  if (input.soilType === "unknown") notes.push(b("Soil type unknown: a typical water-holding value was used for the interval.", "मिट्टी का प्रकार अज्ञात: अंतराल के लिए सामान्य जल-धारण मान लिया गया।"));

  const assumptions: Bi[] = [
    b(`Crop water use ETc = Kc × ET0 (FAO Irrigation and Drainage Paper 56). Kc ${round(kc, 2)} is the average for the ${input.stage} stage of ${crop.name.en}.`, `फसल का जल उपयोग ETc = Kc × ET0 (FAO सिंचाई एवं जल निकास पत्र 56)। Kc ${round(kc, 2)} ${crop.name.hi} की ${input.stage} अवस्था का औसत है।`),
    b(`ET0 ${round(input.et0MmPerDay, 2)} mm/day, ${input.et0Source === "forecast" ? "the average of the forecast from Open-Meteo (FAO-56 Penman-Monteith)" : "entered by you"}.`, `ET0 ${round(input.et0MmPerDay, 2)} मिमी/दिन, ${input.et0Source === "forecast" ? "Open-Meteo पूर्वानुमान (FAO-56 पेनमैन-मॉन्टीथ) का औसत" : "आपके द्वारा दर्ज"}।`),
    b("Effective rainfall uses the FAO/AGLW monthly formula scaled to your period. Real effectiveness depends on rain intensity and soil.", "प्रभावी वर्षा FAO/AGLW मासिक सूत्र से, आपकी अवधि के अनुपात में। असली प्रभावशीलता बारिश की तीव्रता और मिट्टी पर निर्भर है।"),
    b(`Application efficiency ${Math.round(eff * 100)}% (typical value for ${methodInfo.label.en}). Your system may differ.`, `अनुप्रयोग दक्षता ${Math.round(eff * 100)}% (${methodInfo.label.hi} का सामान्य मान)। आपकी प्रणाली अलग हो सकती है।`),
    b("Water holding and root depth are typical values, not measurements of your field.", "जल धारण और जड़ की गहराई सामान्य मान हैं, आपके खेत की माप नहीं।"),
  ];
  return {
    cropName: crop.name, kc: round(kc, 3), etcMmPerDay: round(etc, 2), etcPeriodMm: round(etcPeriod, 1), rainfallMm: round(input.rainfallMm, 1), effectiveRainMm: round(eRain, 1), netIrrigationMm: round(net, 1), efficiency: eff, grossIrrigationMm: round(gross, 1),
    volumeM3: round(volumeM3, 1), volumeLitres: Math.round(volumeM3 * 1000), perHectareM3: round(gross * 10, 1), perAcreM3: round((gross * M2_PER_ACRE) / 1000, 1), areaM2: round(areaM2, 1), interval, notes, assumptions,
    label: b("Approximate estimate, not a guaranteed irrigation instruction.", "अनुमानित आकलन, पक्का सिंचाई निर्देश नहीं।"),
  };
}
export { M2_PER_HECTARE };
