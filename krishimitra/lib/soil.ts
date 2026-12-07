import type { Bi } from "./i18n";
import { InputError } from "./errors";
import { b } from "./i18n";
import { round } from "./units";
import type { Crop } from "./data/crops";

export const SOIL_PARAMS = ["ph", "ec", "oc", "n", "p", "k", "s", "zn", "fe", "mn", "cu", "b"] as const;
export type SoilParam = (typeof SOIL_PARAMS)[number];
export type SoilInput = Partial<Record<SoilParam, { value: number | null; unit?: string }>>;

/** ppm (mg/kg) to kg/ha for the top 15 cm furrow slice: the factor 2.24 is the standard Indian laboratory convention. */
const PPM_TO_KGHA = 2.24;

export interface ParamDef {
  id: SoilParam;
  name: Bi;
  canonicalUnit: string;
  units: string[]; // accepted input units, lowercase, first is canonical
  plausible: [number, number];
  method: Bi;
  explain: Bi;
  group: "reaction" | "macro" | "secondary" | "micro";
}

export const PARAMS: ParamDef[] = [
  { id: "ph", name: b("pH", "pH"), canonicalUnit: "", units: [""], plausible: [3, 10.5], group: "reaction", method: b("1:2 soil:water suspension", "1:2 मिट्टी:पानी घोल"), explain: b("Shows whether the soil is acidic or alkaline. It controls how well plants can take up nutrients.", "बताता है कि मिट्टी अम्लीय है या क्षारीय। इससे तय होता है कि पौधे पोषक तत्व कितनी अच्छी तरह ले पाते हैं।") },
  { id: "ec", name: b("Electrical conductivity (EC)", "विद्युत चालकता (EC)"), canonicalUnit: "dS/m", units: ["ds/m", "ms/cm", "mmhos/cm", "µs/cm", "us/cm"], plausible: [0, 30], group: "reaction", method: b("1:2 soil:water extract", "1:2 मिट्टी:पानी निष्कर्ष"), explain: b("A measure of soluble salts. High values can stop seeds from germinating and plants from taking up water.", "घुलनशील लवणों का माप। अधिक मान से बीज जमने और पौधे के पानी लेने में रुकावट आ सकती है।") },
  { id: "oc", name: b("Organic carbon (OC)", "जैविक कार्बन (OC)"), canonicalUnit: "%", units: ["%", "g/kg"], plausible: [0, 10], group: "macro", method: b("Walkley and Black", "वाल्कली और ब्लैक विधि"), explain: b("The main indicator of organic matter. Higher organic carbon generally means better water holding and nutrient supply.", "जैविक पदार्थ का मुख्य संकेतक। अधिक जैविक कार्बन आम तौर पर बेहतर जल धारण और पोषण देता है।") },
  { id: "n", name: b("Available nitrogen (N)", "उपलब्ध नाइट्रोजन (N)"), canonicalUnit: "kg/ha", units: ["kg/ha", "mg/kg", "ppm"], plausible: [0, 2000], group: "macro", method: b("Alkaline permanganate (KMnO4)", "क्षारीय पर्मैंगनेट (KMnO4)"), explain: b("Nitrogen the soil can supply this season. It is the nutrient crops use in the largest amounts.", "इस मौसम में मिट्टी जितनी नाइट्रोजन दे सकती है। फसलें इसे सबसे अधिक मात्रा में लेती हैं।") },
  { id: "p", name: b("Available phosphorus (P)", "उपलब्ध फॉस्फोरस (P)"), canonicalUnit: "kg/ha", units: ["kg/ha", "mg/kg", "ppm"], plausible: [0, 500], group: "macro", method: b("Olsen (neutral to alkaline soils)", "ओल्सन विधि (उदासीन से क्षारीय मिट्टी)"), explain: b("Phosphorus helps roots, flowering and grain filling.", "फॉस्फोरस जड़, फूल और दाना बनने में मदद करता है।") },
  { id: "k", name: b("Available potassium (K)", "उपलब्ध पोटैशियम (K)"), canonicalUnit: "kg/ha", units: ["kg/ha", "mg/kg", "ppm"], plausible: [0, 2000], group: "macro", method: b("Neutral normal ammonium acetate", "उदासीन अमोनियम एसीटेट"), explain: b("Potassium helps water balance, disease tolerance and grain or tuber quality.", "पोटैशियम पानी के संतुलन, रोग सहनशीलता और दाने/कंद की गुणवत्ता में मदद करता है।") },
  { id: "s", name: b("Available sulphur (S)", "उपलब्ध सल्फर (S)"), canonicalUnit: "mg/kg", units: ["mg/kg", "ppm", "kg/ha"], plausible: [0, 500], group: "secondary", method: b("0.15% CaCl2 extraction", "0.15% CaCl2 निष्कर्ष"), explain: b("Important for oilseeds, pulses and protein formation.", "तिलहन, दलहन और प्रोटीन बनने के लिए ज़रूरी।") },
  { id: "zn", name: b("Zinc (Zn)", "ज़िंक (Zn)"), canonicalUnit: "mg/kg", units: ["mg/kg", "ppm"], plausible: [0, 200], group: "micro", method: b("DTPA extraction", "DTPA निष्कर्ष"), explain: b("A micronutrient often short in rice, wheat and maize soils.", "सूक्ष्म पोषक तत्व, जो धान, गेहूँ और मक्का की मिट्टियों में अक्सर कम होता है।") },
  { id: "fe", name: b("Iron (Fe)", "आयरन (Fe)"), canonicalUnit: "mg/kg", units: ["mg/kg", "ppm"], plausible: [0, 500], group: "micro", method: b("DTPA extraction", "DTPA निष्कर्ष"), explain: b("Needed for chlorophyll. Deficiency shows as yellowing of young leaves, mainly in alkaline soils.", "पर्णहरित के लिए ज़रूरी। कमी से नई पत्तियाँ पीली पड़ती हैं, मुख्यतः क्षारीय मिट्टी में।") },
  { id: "mn", name: b("Manganese (Mn)", "मैंगनीज़ (Mn)"), canonicalUnit: "mg/kg", units: ["mg/kg", "ppm"], plausible: [0, 500], group: "micro", method: b("DTPA extraction", "DTPA निष्कर्ष"), explain: b("A micronutrient involved in photosynthesis; wheat after rice can show deficiency.", "प्रकाश संश्लेषण में शामिल सूक्ष्म तत्व; धान के बाद गेहूँ में कमी दिख सकती है।") },
  { id: "cu", name: b("Copper (Cu)", "कॉपर (Cu)"), canonicalUnit: "mg/kg", units: ["mg/kg", "ppm"], plausible: [0, 100], group: "micro", method: b("DTPA extraction", "DTPA निष्कर्ष"), explain: b("A micronutrient needed in small amounts for enzymes and grain set.", "एंज़ाइम और दाना बनने के लिए थोड़ी मात्रा में चाहिए।") },
  { id: "b", name: b("Boron (B)", "बोरॉन (B)"), canonicalUnit: "mg/kg", units: ["mg/kg", "ppm"], plausible: [0, 50], group: "micro", method: b("Hot-water extraction", "गर्म पानी निष्कर्ष"), explain: b("Needed for flowering and seed set; the gap between too little and too much is narrow.", "फूल और बीज बनने के लिए ज़रूरी; कम और ज़्यादा के बीच का अंतर बहुत कम है।") },
];
export const paramDef = (id: SoilParam) => PARAMS.find((p) => p.id === id)!;

export type Level = "low" | "medium" | "high" | "deficient" | "sufficient" | "strongly_acidic" | "acidic" | "neutral" | "slightly_alkaline" | "strongly_alkaline" | "normal" | "salt_watch" | "salt_high" | "salt_injurious";

export const LEVEL_LABEL: Record<Level, Bi> = {
  low: b("Low", "कम"), medium: b("Medium", "मध्यम"), high: b("High", "अधिक"), deficient: b("Deficient", "कमी"), sufficient: b("Sufficient", "पर्याप्त"),
  strongly_acidic: b("Strongly acidic", "अत्यधिक अम्लीय"), acidic: b("Acidic", "अम्लीय"), neutral: b("Neutral", "उदासीन"), slightly_alkaline: b("Slightly alkaline", "हल्का क्षारीय"), strongly_alkaline: b("Strongly alkaline", "अत्यधिक क्षारीय"),
  normal: b("Normal", "सामान्य"), salt_watch: b("Watch: salt-sensitive crops", "सावधानी: लवण-संवेदनशील फसलें"), salt_high: b("High salt", "अधिक लवण"), salt_injurious: b("Injurious to most crops", "अधिकांश फसलों के लिए हानिकारक"),
};
export type Tone = "good" | "watch" | "bad" | "info";
export const LEVEL_TONE: Record<Level, Tone> = {
  low: "bad", medium: "watch", high: "good", deficient: "bad", sufficient: "good", strongly_acidic: "bad", acidic: "watch", neutral: "good", slightly_alkaline: "watch", strongly_alkaline: "bad",
  normal: "good", salt_watch: "watch", salt_high: "bad", salt_injurious: "bad",
};

export interface RangeInfo {
  /** Upper bounds of each band, in the canonical unit. */
  bands: { upTo: number; level: Level }[];
  source: Bi;
  applicability: Bi;
}

const SHC = b("Commonly used Indian critical limits as printed on the Soil Health Card (Ministry of Agriculture and Farmers Welfare) and ICAR/state laboratory practice.", "सॉइल हेल्थ कार्ड (कृषि एवं किसान कल्याण मंत्रालय) और ICAR/राज्य प्रयोगशाला में आम तौर पर प्रयुक्त भारतीय क्रांतिक सीमाएँ।");
const METHOD_WARN = b("Valid only if your laboratory used the method shown. Other methods give different numbers.", "तभी मान्य जब आपकी प्रयोगशाला ने दिखाई गई विधि अपनाई हो। दूसरी विधियों से अलग संख्या आती है।");

export const RANGES: Record<SoilParam, RangeInfo> = {
  ph: { bands: [{ upTo: 5.5, level: "strongly_acidic" }, { upTo: 6.5, level: "acidic" }, { upTo: 7.5, level: "neutral" }, { upTo: 8.5, level: "slightly_alkaline" }, { upTo: Infinity, level: "strongly_alkaline" }], source: SHC, applicability: b("General bands for field crops. Individual crops have their own preferred pH.", "खेत की फसलों के लिए सामान्य श्रेणियाँ। हर फसल की अपनी पसंदीदा pH होती है।") },
  ec: { bands: [{ upTo: 1, level: "normal" }, { upTo: 2, level: "salt_watch" }, { upTo: 4, level: "salt_high" }, { upTo: Infinity, level: "salt_injurious" }], source: b("Classical salinity classes used in Indian soil testing (US Salinity Laboratory classes).", "भारतीय मिट्टी जाँच में प्रयुक्त पारंपरिक लवणता श्रेणियाँ (US सैलिनिटी लैबोरेटरी)।"), applicability: b("Saturation extract and 1:2 extracts differ; ask your laboratory which was used.", "संतृप्त निष्कर्ष और 1:2 निष्कर्ष अलग होते हैं; प्रयोगशाला से पूछें कौन-सा प्रयोग हुआ।") },
  oc: { bands: [{ upTo: 0.5, level: "low" }, { upTo: 0.75, level: "medium" }, { upTo: Infinity, level: "high" }], source: SHC, applicability: METHOD_WARN },
  n: { bands: [{ upTo: 280, level: "low" }, { upTo: 560, level: "medium" }, { upTo: Infinity, level: "high" }], source: SHC, applicability: METHOD_WARN },
  p: { bands: [{ upTo: 10, level: "low" }, { upTo: 25, level: "medium" }, { upTo: Infinity, level: "high" }], source: SHC, applicability: b("Olsen method suits neutral to alkaline soils. Acidic soils are normally tested by Bray's method, which has different limits.", "ओल्सन विधि उदासीन से क्षारीय मिट्टी के लिए है। अम्लीय मिट्टी में प्रायः ब्रे विधि होती है जिसकी सीमाएँ अलग हैं।") },
  k: { bands: [{ upTo: 108, level: "low" }, { upTo: 280, level: "medium" }, { upTo: Infinity, level: "high" }], source: SHC, applicability: METHOD_WARN },
  s: { bands: [{ upTo: 10, level: "low" }, { upTo: 20, level: "medium" }, { upTo: Infinity, level: "high" }], source: SHC, applicability: METHOD_WARN },
  zn: { bands: [{ upTo: 0.6, level: "deficient" }, { upTo: Infinity, level: "sufficient" }], source: SHC, applicability: METHOD_WARN },
  fe: { bands: [{ upTo: 4.5, level: "deficient" }, { upTo: Infinity, level: "sufficient" }], source: SHC, applicability: METHOD_WARN },
  mn: { bands: [{ upTo: 2.0, level: "deficient" }, { upTo: Infinity, level: "sufficient" }], source: SHC, applicability: METHOD_WARN },
  cu: { bands: [{ upTo: 0.2, level: "deficient" }, { upTo: Infinity, level: "sufficient" }], source: SHC, applicability: METHOD_WARN },
  b: { bands: [{ upTo: 0.5, level: "deficient" }, { upTo: Infinity, level: "sufficient" }], source: SHC, applicability: METHOD_WARN },
};

export function classify(param: SoilParam, value: number): Level {
  const inclusive = param === "ph" || param === "ec"; // class boundaries are written "up to and including" for pH and EC
  const bands = RANGES[param].bands;
  for (const band of bands) if (inclusive ? value <= band.upTo : value < band.upTo) return band.level;
  return bands[bands.length - 1].level;
}

export class SoilInputError extends InputError {
  constructor(public param: SoilParam, public code: "implausible" | "bad_unit" | "not_a_number", message: string) {
    super(message, param);
  }
}

/** Converts a value to the canonical unit of its parameter. Throws SoilInputError for unusable input. */
export function toCanonical(param: SoilParam, value: number, unitRaw?: string): number {
  const def = paramDef(param);
  if (!Number.isFinite(value)) throw new SoilInputError(param, "not_a_number", "Value is not a number.");
  const unit = (unitRaw ?? def.canonicalUnit).trim().toLowerCase().replace(/\s+/g, "");
  let v = value;
  if (param === "ec") {
    if (unit === "µs/cm" || unit === "us/cm") v = value / 1000;
    else if (!["ds/m", "ms/cm", "mmhos/cm", ""].includes(unit)) throw new SoilInputError(param, "bad_unit", `Unit "${unitRaw}" is not valid for EC. Use dS/m, mS/cm or µS/cm.`);
  } else if (param === "oc") {
    if (unit === "g/kg") v = value / 10;
    else if (!["%", ""].includes(unit)) throw new SoilInputError(param, "bad_unit", `Unit "${unitRaw}" is not valid for organic carbon. Use % or g/kg.`);
  } else if (param === "n" || param === "p" || param === "k") {
    if (unit === "mg/kg" || unit === "ppm") v = value * PPM_TO_KGHA;
    else if (!["kg/ha", ""].includes(unit)) throw new SoilInputError(param, "bad_unit", `Unit "${unitRaw}" is not valid for ${param.toUpperCase()}. Use kg/ha or mg/kg (ppm).`);
  } else if (param === "s") {
    if (unit === "kg/ha") v = value / PPM_TO_KGHA;
    else if (!["mg/kg", "ppm", ""].includes(unit)) throw new SoilInputError(param, "bad_unit", `Unit "${unitRaw}" is not valid for sulphur. Use mg/kg (ppm) or kg/ha.`);
  } else if (param === "ph") {
    if (unit !== "") throw new SoilInputError(param, "bad_unit", "pH has no unit.");
  } else if (!["mg/kg", "ppm", ""].includes(unit)) {
    throw new SoilInputError(param, "bad_unit", `Unit "${unitRaw}" is not valid for ${param.toUpperCase()}. Use mg/kg (ppm).`);
  }
  if (v < def.plausible[0] || v > def.plausible[1]) throw new SoilInputError(param, "implausible", `${def.name.en} of ${round(v, 2)} ${def.canonicalUnit} is outside the plausible range ${def.plausible[0]} to ${def.plausible[1]}. Check the number and its unit.`);
  return v;
}

export interface ParamResult {
  id: SoilParam;
  name: Bi;
  entered: { value: number; unit: string };
  value: number; // canonical
  unit: string;
  level: Level;
  tone: Tone;
  explain: Bi;
  meaning: Bi;
  method: Bi;
  rangeSource: Bi;
  rangeApplicability: Bi;
  /** Position for a gauge, 0..1, across the bands. */
  gauge: number;
}
export interface SoilCropNote {
  cropId: string;
  tone: Tone;
  text: Bi;
}
export interface SoilAnalysis {
  results: ParamResult[];
  missing: { id: SoilParam; name: Bi }[];
  errors: { id: SoilParam; message: string; code: string }[];
  attention: ParamResult[];
  cropNotes: SoilCropNote[];
  summary: Bi;
  notice: Bi;
  complete: boolean;
}

function meaning(param: SoilParam, level: Level): Bi {
  const m: Partial<Record<SoilParam, Partial<Record<Level, Bi>>>> = {
    ph: {
      strongly_acidic: b("Very acidic. Nutrient availability and root growth can suffer; ask your KVK about liming.", "बहुत अम्लीय। पोषक तत्वों की उपलब्धता और जड़ों की बढ़वार प्रभावित हो सकती है; चूना देने के बारे में KVK से पूछें।"),
      acidic: b("Moderately acidic. Suits some crops; others may need correction.", "मध्यम अम्लीय। कुछ फसलों के लिए ठीक; दूसरों में सुधार चाहिए हो सकता है।"),
      neutral: b("In the range most field crops prefer.", "अधिकांश खेत की फसलों की पसंदीदा सीमा में।"),
      slightly_alkaline: b("Slightly alkaline. Iron, zinc and phosphorus can become less available.", "हल्का क्षारीय। आयरन, ज़िंक और फॉस्फोरस की उपलब्धता घट सकती है।"),
      strongly_alkaline: b("Strongly alkaline, often sodic (usar). Needs reclamation advice from your KVK or state soil lab.", "अत्यधिक क्षारीय, प्रायः ऊसर। सुधार की सलाह KVK या राज्य मृदा प्रयोगशाला से लें।"),
    },
    ec: {
      normal: b("Salt level is normal for most crops.", "अधिकांश फसलों के लिए लवण का स्तर सामान्य है।"),
      salt_watch: b("Sensitive crops and germination can be affected.", "संवेदनशील फसलें और बीज जमाव प्रभावित हो सकते हैं।"),
      salt_high: b("Many crops will be affected. Choose salt-tolerant crops and get reclamation advice.", "कई फसलें प्रभावित होंगी। लवण-सहनशील फसलें चुनें और सुधार की सलाह लें।"),
      salt_injurious: b("Too salty for most crops. Get expert reclamation advice before sowing.", "अधिकांश फसलों के लिए बहुत लवणीय। बुवाई से पहले विशेषज्ञ से सुधार की सलाह लें।"),
    },
  };
  const direct = m[param]?.[level];
  if (direct) return direct;
  if (level === "low" || level === "deficient") return b("Below the commonly used critical limit. This nutrient may limit crop growth; the right amount to apply depends on the crop and your state's recommendation.", "आम तौर पर प्रयुक्त क्रांतिक सीमा से कम। यह पोषक तत्व फसल की बढ़वार रोक सकता है; कितना डालना है यह फसल और आपके राज्य की सिफ़ारिश पर निर्भर है।");
  if (level === "medium") return b("In the medium band. Maintenance supply is usually enough; follow your crop recommendation.", "मध्यम श्रेणी में। सामान्यतः रख-रखाव मात्रा पर्याप्त है; फसल की सिफ़ारिश के अनुसार चलें।");
  return b("At or above the commonly used critical limit.", "आम तौर पर प्रयुक्त क्रांतिक सीमा पर या उससे ऊपर।");
}

function gaugePos(param: SoilParam, v: number): number {
  const bands = RANGES[param].bands;
  const finite = bands.filter((x) => Number.isFinite(x.upTo)).map((x) => x.upTo);
  const top = finite[finite.length - 1] * 1.6;
  return Math.max(0, Math.min(1, v / top));
}

export function analyzeSoil(input: SoilInput, crops: Crop[] = []): SoilAnalysis {
  const results: ParamResult[] = [];
  const missing: SoilAnalysis["missing"] = [];
  const errors: SoilAnalysis["errors"] = [];
  for (const id of SOIL_PARAMS) {
    const raw = input[id];
    if (!raw || raw.value === null || raw.value === undefined || (raw.value as unknown) === "") {
      missing.push({ id, name: paramDef(id).name });
      continue;
    }
    try {
      const value = toCanonical(id, Number(raw.value), raw.unit);
      const def = paramDef(id);
      const level = classify(id, value);
      results.push({
        id, name: def.name, entered: { value: Number(raw.value), unit: raw.unit ?? def.canonicalUnit }, value: round(value, 3), unit: def.canonicalUnit, level, tone: LEVEL_TONE[level],
        explain: def.explain, meaning: meaning(id, level), method: def.method, rangeSource: RANGES[id].source, rangeApplicability: RANGES[id].applicability, gauge: gaugePos(id, value),
      });
    } catch (e) {
      if (e instanceof SoilInputError) errors.push({ id, message: e.message, code: e.code });
      else throw e;
    }
  }
  const attention = results.filter((r) => r.tone === "bad" || (r.tone === "watch" && (r.id === "ec" || r.id === "ph")));
  const by = (id: SoilParam) => results.find((r) => r.id === id);
  const cropNotes: SoilCropNote[] = [];
  for (const c of crops) {
    const ph = by("ph");
    if (ph) {
      if (ph.value < c.ph[0] || ph.value > c.ph[1]) cropNotes.push({ cropId: c.id, tone: "watch", text: b(`${c.name.en}: your pH ${ph.value} is outside the usual preferred range ${c.ph[0]} to ${c.ph[1]}.`, `${c.name.hi}: आपकी pH ${ph.value} सामान्य पसंदीदा सीमा ${c.ph[0]} से ${c.ph[1]} के बाहर है।`) });
      else cropNotes.push({ cropId: c.id, tone: "good", text: b(`${c.name.en}: pH ${ph.value} is within the usual preferred range ${c.ph[0]} to ${c.ph[1]}.`, `${c.name.hi}: pH ${ph.value} सामान्य पसंदीदा सीमा ${c.ph[0]} से ${c.ph[1]} के भीतर है।`) });
    }
    const ec = by("ec");
    if (ec) {
      if (c.ecThresholdDsm !== undefined) {
        if (ec.value > c.ecThresholdDsm) cropNotes.push({ cropId: c.id, tone: "bad", text: b(`${c.name.en}: EC ${ec.value} dS/m is above the salinity level (${c.ecThresholdDsm} dS/m) where yield begins to fall. Units differ between soil-extract and saturation-extract EC; ask your lab.`, `${c.name.hi}: EC ${ec.value} dS/m उस लवणता स्तर (${c.ecThresholdDsm} dS/m) से अधिक है जहाँ से उपज घटने लगती है। मिट्टी-निष्कर्ष और संतृप्त-निष्कर्ष EC में अंतर होता है; प्रयोगशाला से पूछें।`) });
      } else if (ec.value > 2 && c.ecClass === "sensitive") cropNotes.push({ cropId: c.id, tone: "bad", text: b(`${c.name.en} is salt-sensitive and your EC is ${ec.value} dS/m.`, `${c.name.hi} लवण-संवेदनशील है और आपकी EC ${ec.value} dS/m है।`) });
    }
    const oc = by("oc");
    if (oc?.level === "low") cropNotes.push({ cropId: c.id, tone: "watch", text: b(`${c.name.en}: low organic carbon may limit water and nutrient supply; organic manure is commonly advised.`, `${c.name.hi}: कम जैविक कार्बन पानी और पोषण की आपूर्ति सीमित कर सकता है; जैविक खाद आम तौर पर सुझाई जाती है।`) });
    for (const id of ["n", "p", "k", "s", "zn", "b"] as SoilParam[]) {
      const r = by(id);
      if (r && (r.level === "low" || r.level === "deficient")) cropNotes.push({ cropId: c.id, tone: "watch", text: b(`${c.name.en}: ${r.name.en} is ${LEVEL_LABEL[r.level].en.toLowerCase()}. Use the fertiliser dose recommended for ${c.name.en} in your state; this tool does not set one.`, `${c.name.hi}: ${r.name.hi} ${LEVEL_LABEL[r.level].hi} है। अपने राज्य में ${c.name.hi} के लिए सुझाई गई खाद मात्रा का पालन करें; यह टूल मात्रा तय नहीं करता।`) });
    }
  }
  const total = SOIL_PARAMS.length;
  const summary = results.length === 0
    ? b("No valid soil values were entered.", "कोई वैध मिट्टी मान दर्ज नहीं हुआ।")
    : b(`${results.length} of ${total} parameters analysed; ${missing.length} not measured; ${attention.length} need attention.`, `${total} में से ${results.length} मानकों का विश्लेषण हुआ; ${missing.length} मापे नहीं गए; ${attention.length} पर ध्यान चाहिए।`);
  return {
    results, missing, errors, attention, cropNotes, summary, complete: missing.length === 0 && errors.length === 0,
    notice: b("Missing values are shown as not measured, never as zero. This is a screening of your numbers against commonly used limits, not a fertiliser recommendation. For doses, use your Soil Health Card or ask your KVK.", "छूटे हुए मान 'नहीं मापा गया' दिखते हैं, शून्य नहीं। यह आपकी संख्याओं की आम सीमाओं से तुलना है, खाद की सिफ़ारिश नहीं। मात्रा के लिए सॉइल हेल्थ कार्ड देखें या KVK से पूछें।"),
  };
}
