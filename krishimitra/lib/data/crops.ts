import type { Bi } from "../i18n";
import { b } from "../i18n";

export type Season = "kharif" | "rabi" | "zaid";
export const SEASONS: { id: Season; label: Bi; months: Bi }[] = [
  { id: "kharif", label: b("Kharif (monsoon)", "खरीफ (बरसात)"), months: b("June to October", "जून से अक्टूबर") },
  { id: "rabi", label: b("Rabi (winter)", "रबी (सर्दी)"), months: b("October to March", "अक्टूबर से मार्च") },
  { id: "zaid", label: b("Zaid (summer)", "जायद (गर्मी)"), months: b("March to June", "मार्च से जून") },
];

export type SoilType = "alluvial" | "loam" | "sandy" | "sandy_loam" | "clay_loam" | "clay" | "black" | "red" | "laterite" | "saline_alkaline" | "unknown";
export const SOIL_TYPES: { id: SoilType; label: Bi }[] = [
  { id: "alluvial", label: b("Alluvial (Gangetic plains)", "जलोढ़ (गंगा का मैदान)") },
  { id: "loam", label: b("Loam", "दोमट") },
  { id: "sandy_loam", label: b("Sandy loam (balua domat)", "बलुई दोमट") },
  { id: "sandy", label: b("Sandy", "बलुई") },
  { id: "clay_loam", label: b("Clay loam (chikni domat)", "चिकनी दोमट") },
  { id: "clay", label: b("Clay (chikni)", "चिकनी मिट्टी") },
  { id: "black", label: b("Black (regur)", "काली मिट्टी") },
  { id: "red", label: b("Red", "लाल मिट्टी") },
  { id: "laterite", label: b("Laterite", "लैटेराइट") },
  { id: "saline_alkaline", label: b("Saline / alkaline (usar)", "लवणीय / क्षारीय (ऊसर)") },
  { id: "unknown", label: b("I do not know", "मुझे नहीं पता") },
];

export interface Link {
  label: Bi;
  url: string;
}
export type SoilFit = "good" | "ok" | "poor";
export type EcClass = "sensitive" | "moderate" | "tolerant";

export interface Crop {
  id: string;
  name: Bi;
  seasons: Season[];
  /** Total crop duration range in days. General reference: varieties differ. */
  durationDays: [number, number];
  /** Typical sowing / planting months (1-12, inclusive, may wrap) per season for the Indo-Gangetic plains including Uttar Pradesh. */
  sowing: Partial<Record<Season, { from: number; to: number }>>;
  sowingNote?: Bi;
  soil: Partial<Record<SoilType, SoilFit>>;
  ph: [number, number];
  ecClass: EcClass;
  /** Salinity threshold of yield decline in dS/m (Maas and Hoffman, as summarised in FAO Irrigation and Drainage Paper 29). Only where confidently known. */
  ecThresholdDsm?: number;
  /** Typical total crop water need over the season in mm (FAO Irrigation and Drainage Paper 24/56 order of magnitude). */
  waterMm: [number, number];
  waterNeed: "low" | "medium" | "high";
  /** Can the crop be grown rainfed in a normal season in the plains? */
  rainfedPossible: boolean;
  waterNote: Bi;
  /** FAO-56 Table 12 single crop coefficients. */
  kc: { ini: number; mid: number; end: number };
  /** FAO-56 stage shares of the season: initial, development, mid, late. Sum is 1. */
  stageShare: { ini: number; dev: number; mid: number; late: number };
  rootDepthM: number;
  /** FAO-56 Table 22 depletion fraction for no stress. */
  depletionP: number;
  nutrientNote: Bi;
  stages: { name: Bi; from: number; to: number }[]; // fractions of the season
  /** Stages where water shortage is known to hurt most (fractions of the season). */
  criticalIrrigation: { name: Bi; at: number }[];
  risks: Bi[];
  resources: Link[];
  /** Plant-health diagnosis support. */
  diagnosisSupported: boolean;
}

const ICAR: Link = { label: b("ICAR (Indian Council of Agricultural Research)", "ICAR (भारतीय कृषि अनुसंधान परिषद)"), url: "https://icar.org.in" };
const FARMER: Link = { label: b("Farmers Portal (Government of India)", "किसान पोर्टल (भारत सरकार)"), url: "https://farmer.gov.in" };
const KVK: Link = { label: b("Krishi Vigyan Kendra (KVK) portal", "कृषि विज्ञान केंद्र (KVK) पोर्टल"), url: "https://kvk.icar.gov.in" };
const link = (en: string, hi: string, url: string): Link => ({ label: b(en, hi), url });

const std = (name: Bi, from: number, to: number) => ({ name, from, to });
const GEN_STAGES = [
  std(b("Land preparation and sowing", "खेत की तैयारी और बुवाई"), 0, 0.05),
  std(b("Germination and establishment", "अंकुरण और जमाव"), 0.05, 0.2),
  std(b("Vegetative growth", "वानस्पतिक वृद्धि"), 0.2, 0.5),
  std(b("Flowering and fruit/grain setting", "फूल और दाना/फल बनना"), 0.5, 0.75),
  std(b("Grain/pod filling and maturity", "दाना भरना और पकना"), 0.75, 1),
];

export const CROPS: Crop[] = [
  {
    id: "wheat", name: b("Wheat", "गेहूँ"), seasons: ["rabi"], durationDays: [110, 150], sowing: { rabi: { from: 11, to: 12 } },
    sowingNote: b("Timely sowing is usually in November; sowing after mid-December usually lowers yield. Varieties differ.", "समय पर बुवाई प्रायः नवंबर में होती है; दिसंबर के मध्य के बाद बुवाई से उपज घट सकती है। किस्मों में अंतर होता है।"),
    soil: { loam: "good", alluvial: "good", clay_loam: "good", clay: "ok", sandy_loam: "ok", black: "ok", sandy: "poor", red: "ok", saline_alkaline: "poor", laterite: "poor" },
    ph: [6.0, 7.8], ecClass: "moderate", ecThresholdDsm: 6.0, waterMm: [450, 650], waterNeed: "medium", rainfedPossible: false,
    waterNote: b("Needs several irrigations in the plains; crown root initiation and flowering are the most sensitive stages.", "मैदानी क्षेत्रों में कई सिंचाइयाँ चाहिए; ताज जड़ निकलने (CRI) और फूल आने की अवस्था सबसे संवेदनशील है।"),
    kc: { ini: 0.3, mid: 1.15, end: 0.25 }, stageShare: { ini: 0.15, dev: 0.2, mid: 0.45, late: 0.2 }, rootDepthM: 1.5, depletionP: 0.55,
    nutrientNote: b("Wheat is usually fed nitrogen in splits, with phosphorus and potassium at sowing. Doses depend on your soil test and state recommendation; get them from your Soil Health Card or KVK.", "गेहूँ में नाइट्रोजन प्रायः हिस्सों में दी जाती है, फॉस्फोरस और पोटाश बुवाई के समय। मात्रा आपकी मिट्टी जाँच और राज्य की सिफ़ारिश पर निर्भर है; इसे सॉइल हेल्थ कार्ड या KVK से लें।"),
    stages: [std(b("Land preparation and sowing", "खेत की तैयारी और बुवाई"), 0, 0.05), std(b("Germination and crown root initiation", "अंकुरण और ताज जड़ बनना"), 0.05, 0.2), std(b("Tillering", "कल्ले निकलना"), 0.2, 0.4), std(b("Jointing and booting", "गाँठ बनना और बाली बनना"), 0.4, 0.6), std(b("Flowering", "फूल आना"), 0.6, 0.72), std(b("Grain filling and maturity", "दाना भरना और पकना"), 0.72, 1)],
    criticalIrrigation: [{ name: b("Crown root initiation", "ताज जड़ निकलना (CRI)"), at: 0.18 }, { name: b("Tillering", "कल्ले निकलना"), at: 0.32 }, { name: b("Jointing", "गाँठ बनना"), at: 0.47 }, { name: b("Flowering", "फूल आना"), at: 0.62 }, { name: b("Milk / dough stage", "दूधिया / दाना भरने की अवस्था"), at: 0.8 }],
    risks: [b("Terminal heat during grain filling (rising March temperatures)", "दाना भरते समय अधिक गर्मी (मार्च में बढ़ता तापमान)"), b("Yellow and brown rust in cool humid spells", "ठंडे नम मौसम में पीला और भूरा रतुआ"), b("Lodging with heavy irrigation in wind or rain", "हवा या बारिश में भारी सिंचाई से फसल गिरना")],
    resources: [link("ICAR Indian Institute of Wheat and Barley Research", "ICAR गेहूँ एवं जौ अनुसंधान संस्थान", "https://iiwbr.icar.gov.in"), ICAR, KVK], diagnosisSupported: true,
  },
  {
    id: "rice", name: b("Rice (paddy)", "धान"), seasons: ["kharif"], durationDays: [105, 155], sowing: { kharif: { from: 6, to: 7 } },
    sowingNote: b("Nursery is usually raised in late May to June and seedlings transplanted in June to July. Direct-seeded rice is sown around the monsoon onset. Varieties differ widely.", "पौध प्रायः मई के अंत से जून में तैयार की जाती है और रोपाई जून–जुलाई में होती है। सीधी बुवाई मानसून आने के आसपास। किस्मों में बहुत अंतर है।"),
    soil: { clay: "good", clay_loam: "good", alluvial: "good", loam: "ok", black: "ok", red: "ok", laterite: "ok", sandy_loam: "poor", sandy: "poor", saline_alkaline: "poor" },
    ph: [5.5, 7.8], ecClass: "moderate", ecThresholdDsm: 3.0, waterMm: [450, 700], waterNeed: "high", rainfedPossible: true,
    waterNote: b("Transplanted flooded rice needs much more water than crop use alone because of puddling, seepage and percolation. The calculator shows crop use only.", "रोपाई वाले धान में पडलिंग, रिसाव और नीचे जाने वाले पानी के कारण फसल के उपयोग से कहीं अधिक पानी लगता है। कैलकुलेटर केवल फसल का उपयोग दिखाता है।"),
    kc: { ini: 1.05, mid: 1.2, end: 0.9 }, stageShare: { ini: 0.2, dev: 0.2, mid: 0.4, late: 0.2 }, rootDepthM: 0.5, depletionP: 0.2,
    nutrientNote: b("Nitrogen is usually split across tillering and panicle initiation. Zinc deficiency is common in some rice soils. Doses must come from your soil test and state recommendation.", "नाइट्रोजन प्रायः कल्ले निकलने और बाली बनने के समय बाँटकर दी जाती है। कुछ धान की मिट्टियों में ज़िंक की कमी आम है। मात्रा मिट्टी जाँच और राज्य की सिफ़ारिश से लें।"),
    stages: [std(b("Nursery and field puddling", "पौधशाला और खेत में कीचड़ करना"), 0, 0.1), std(b("Transplanting and establishment", "रोपाई और जमाव"), 0.1, 0.2), std(b("Tillering", "कल्ले निकलना"), 0.2, 0.45), std(b("Panicle initiation and booting", "बाली बनना"), 0.45, 0.6), std(b("Flowering", "फूल आना"), 0.6, 0.72), std(b("Grain filling and maturity", "दाना भरना और पकना"), 0.72, 1)],
    criticalIrrigation: [{ name: b("Transplanting / establishment", "रोपाई / जमाव"), at: 0.12 }, { name: b("Panicle initiation", "बाली बनना"), at: 0.5 }, { name: b("Flowering", "फूल आना"), at: 0.65 }],
    risks: [b("Blast and bacterial leaf blight in humid weather", "नम मौसम में झोंका (ब्लास्ट) और जीवाणु पत्ती झुलसा"), b("Stem borer and leaf folder pressure", "तना छेदक और पत्ती लपेटक का दबाव"), b("Water shortage at flowering", "फूल आते समय पानी की कमी"), b("Flooding at seedling stage", "पौध अवस्था में जलभराव")],
    resources: [link("ICAR Indian Institute of Rice Research", "ICAR भारतीय धान अनुसंधान संस्थान", "https://icar-iirr.org"), ICAR, KVK], diagnosisSupported: true,
  },
  {
    id: "maize", name: b("Maize", "मक्का"), seasons: ["kharif", "rabi", "zaid"], durationDays: [85, 130], sowing: { kharif: { from: 6, to: 7 }, rabi: { from: 10, to: 11 }, zaid: { from: 2, to: 3 } },
    sowingNote: b("Kharif sowing follows the monsoon onset; rabi and spring maize need irrigation. Varieties and hybrids differ.", "खरीफ में बुवाई मानसून के साथ; रबी और बसंत मक्का में सिंचाई चाहिए। किस्मों और संकर में अंतर होता है।"),
    soil: { loam: "good", sandy_loam: "good", alluvial: "good", clay_loam: "ok", red: "ok", black: "ok", sandy: "ok", clay: "poor", saline_alkaline: "poor", laterite: "ok" },
    ph: [5.8, 7.5], ecClass: "sensitive", ecThresholdDsm: 1.7, waterMm: [500, 800], waterNeed: "medium", rainfedPossible: true,
    waterNote: b("Very sensitive to water stress and waterlogging around tasseling and silking.", "झंडा निकलने और भुट्टे में रेशम आने के समय पानी की कमी और जलभराव दोनों से बहुत नुकसान होता है।"),
    kc: { ini: 0.3, mid: 1.2, end: 0.6 }, stageShare: { ini: 0.17, dev: 0.28, mid: 0.33, late: 0.22 }, rootDepthM: 1.0, depletionP: 0.55,
    nutrientNote: b("Maize responds to nitrogen in splits; zinc is commonly short. Doses depend on your soil test and state recommendation.", "मक्का नाइट्रोजन के हिस्सों में देने पर अच्छा जवाब देती है; ज़िंक की कमी आम है। मात्रा मिट्टी जाँच और राज्य की सिफ़ारिश पर निर्भर है।"),
    stages: GEN_STAGES, criticalIrrigation: [{ name: b("Knee-high stage", "घुटने की ऊँचाई की अवस्था"), at: 0.3 }, { name: b("Tasseling and silking", "झंडा और रेशम निकलना"), at: 0.55 }, { name: b("Grain filling", "दाना भरना"), at: 0.75 }],
    risks: [b("Fall armyworm", "फॉल आर्मीवर्म (सैनिक कीट)"), b("Waterlogging in heavy rain", "भारी बारिश में जलभराव"), b("Moisture stress at silking", "रेशम आते समय नमी की कमी")],
    resources: [ICAR, KVK], diagnosisSupported: true,
  },
  {
    id: "sugarcane", name: b("Sugarcane", "गन्ना"), seasons: ["zaid", "rabi"], durationDays: [300, 450], sowing: { zaid: { from: 2, to: 3 }, rabi: { from: 10, to: 10 } },
    sowingNote: b("Spring planting (February to March) and autumn planting (October) are common in the plains. The crop stays 10 to 15 months, so it occupies the field across seasons.", "मैदानी क्षेत्रों में बसंत (फरवरी–मार्च) और शरद (अक्टूबर) की बुवाई आम है। फसल 10 से 15 महीने खेत में रहती है, इसलिए कई मौसमों तक खेत घिरा रहता है।"),
    soil: { loam: "good", clay_loam: "good", alluvial: "good", black: "good", clay: "ok", sandy_loam: "ok", red: "ok", sandy: "poor", saline_alkaline: "poor", laterite: "ok" },
    ph: [6.0, 8.0], ecClass: "sensitive", ecThresholdDsm: 1.7, waterMm: [1500, 2500], waterNeed: "high", rainfedPossible: false,
    waterNote: b("A long, high water-demand crop. Irrigation is needed through the dry months.", "लंबी अवधि वाली, अधिक पानी चाहने वाली फसल। सूखे महीनों में सिंचाई ज़रूरी है।"),
    kc: { ini: 0.4, mid: 1.25, end: 0.75 }, stageShare: { ini: 0.09, dev: 0.15, mid: 0.47, late: 0.29 }, rootDepthM: 1.2, depletionP: 0.65,
    nutrientNote: b("Sugarcane takes large amounts of nitrogen, potassium and often sulphur and zinc. Doses must come from your soil test and the recommendation of your sugarcane institute or cane development office.", "गन्ना नाइट्रोजन, पोटाश और अक्सर सल्फर व ज़िंक अधिक लेता है। मात्रा मिट्टी जाँच और गन्ना संस्थान/गन्ना विकास कार्यालय की सिफ़ारिश से लें।"),
    stages: [std(b("Land preparation and planting", "खेत की तैयारी और बुवाई"), 0, 0.05), std(b("Germination", "अंकुरण"), 0.05, 0.12), std(b("Tillering", "कल्ले निकलना"), 0.12, 0.3), std(b("Grand growth (stalk elongation)", "तेज़ बढ़वार"), 0.3, 0.75), std(b("Ripening and maturity", "पकना"), 0.75, 1)],
    criticalIrrigation: [{ name: b("Germination", "अंकुरण"), at: 0.08 }, { name: b("Tillering", "कल्ले निकलना"), at: 0.2 }, { name: b("Grand growth", "तेज़ बढ़वार"), at: 0.5 }],
    risks: [b("Red rot", "लाल सड़न (रेड रॉट)"), b("Top shoot and stem borers", "चोटी बेधक और तना बेधक"), b("Lodging and waterlogging", "फसल गिरना और जलभराव"), b("Frost on young shoots", "छोटे कल्लों पर पाला")],
    resources: [link("Indian Institute of Sugarcane Research (ICAR)", "भारतीय गन्ना अनुसंधान संस्थान (ICAR)", "https://iisr.icar.gov.in"), ICAR, KVK], diagnosisSupported: true,
  },
  {
    id: "potato", name: b("Potato", "आलू"), seasons: ["rabi"], durationDays: [75, 120], sowing: { rabi: { from: 10, to: 11 } },
    sowingNote: b("Usually planted from mid-October to mid-November in the plains once day temperatures ease. Late planting raises late blight and frost risk.", "मैदानी क्षेत्रों में प्रायः अक्टूबर के मध्य से नवंबर के मध्य तक, जब दिन का तापमान घट जाए। देर से बुवाई पर झुलसा और पाले का ख़तरा बढ़ता है।"),
    soil: { sandy_loam: "good", loam: "good", alluvial: "good", sandy: "ok", clay_loam: "ok", clay: "poor", black: "poor", red: "ok", laterite: "ok", saline_alkaline: "poor" },
    ph: [5.2, 6.8], ecClass: "sensitive", ecThresholdDsm: 1.7, waterMm: [500, 700], waterNeed: "medium", rainfedPossible: false,
    waterNote: b("Needs light, frequent irrigation during tuber initiation and bulking. Avoid waterlogging.", "कंद बनने और मोटा होने के समय हल्की, बार-बार सिंचाई चाहिए। जलभराव से बचें।"),
    kc: { ini: 0.5, mid: 1.15, end: 0.75 }, stageShare: { ini: 0.2, dev: 0.27, mid: 0.33, late: 0.2 }, rootDepthM: 0.5, depletionP: 0.35,
    nutrientNote: b("Potato is a heavy feeder of potassium and phosphorus as well as nitrogen. Use the dose from your soil test and the state recommendation.", "आलू नाइट्रोजन के साथ पोटाश और फॉस्फोरस भी अधिक लेता है। मात्रा मिट्टी जाँच और राज्य की सिफ़ारिश से लें।"),
    stages: [std(b("Land preparation and planting", "खेत की तैयारी और बुवाई"), 0, 0.05), std(b("Sprouting and emergence", "अंकुरण"), 0.05, 0.2), std(b("Vegetative growth and stolon formation", "वानस्पतिक वृद्धि"), 0.2, 0.4), std(b("Tuber initiation and bulking", "कंद बनना और मोटा होना"), 0.4, 0.8), std(b("Haulm drying and maturity", "बेल सूखना और पकना"), 0.8, 1)],
    criticalIrrigation: [{ name: b("Stolon formation", "स्टोलन बनना"), at: 0.3 }, { name: b("Tuber initiation", "कंद बनना"), at: 0.45 }, { name: b("Tuber bulking", "कंद का मोटा होना"), at: 0.65 }],
    risks: [b("Late blight in cool, humid, cloudy weather", "ठंडे, नम, बादल वाले मौसम में पछेती झुलसा"), b("Frost", "पाला"), b("Tuber greening and rotting from waterlogging", "जलभराव से कंद हरे होना और सड़ना")],
    resources: [ICAR, KVK], diagnosisSupported: true,
  },
  {
    id: "mustard", name: b("Mustard", "सरसों"), seasons: ["rabi"], durationDays: [110, 150], sowing: { rabi: { from: 10, to: 10 } },
    sowingNote: b("Usually sown from late September to October. Later sowing raises aphid and frost risk.", "प्रायः सितंबर के अंत से अक्टूबर तक बोई जाती है। देर से बुवाई पर माहू और पाले का ख़तरा बढ़ता है।"),
    soil: { loam: "good", sandy_loam: "good", alluvial: "good", clay_loam: "ok", black: "ok", sandy: "ok", clay: "poor", red: "ok", saline_alkaline: "ok", laterite: "poor" },
    ph: [6.0, 8.0], ecClass: "moderate", waterMm: [250, 400], waterNeed: "low", rainfedPossible: true,
    waterNote: b("A low water-demand rabi crop; one to three irrigations at branching, flowering and pod filling help where possible.", "कम पानी चाहने वाली रबी फसल; शाखाएँ निकलने, फूल आने और फली भरने पर एक से तीन सिंचाइयाँ मददगार हैं।"),
    kc: { ini: 0.35, mid: 1.1, end: 0.35 }, stageShare: { ini: 0.15, dev: 0.25, mid: 0.4, late: 0.2 }, rootDepthM: 1.0, depletionP: 0.6,
    nutrientNote: b("Mustard responds to sulphur as well as nitrogen and phosphorus. Doses must come from your soil test and state recommendation.", "सरसों नाइट्रोजन, फॉस्फोरस के साथ सल्फर पर भी अच्छा जवाब देती है। मात्रा मिट्टी जाँच और राज्य की सिफ़ारिश से लें।"),
    stages: GEN_STAGES, criticalIrrigation: [{ name: b("Branching", "शाखाएँ निकलना"), at: 0.3 }, { name: b("Flowering", "फूल आना"), at: 0.55 }, { name: b("Pod filling", "फली भरना"), at: 0.72 }],
    risks: [b("Aphids (mahu) in cloudy cool weather", "बादल और ठंड में माहू"), b("Alternaria blight and white rust", "अल्टरनेरिया झुलसा और सफ़ेद रतुआ"), b("Frost at flowering", "फूल आते समय पाला")],
    resources: [link("ICAR Directorate of Rapeseed-Mustard Research", "ICAR सरसों अनुसंधान निदेशालय", "https://drmr.res.in"), ICAR, KVK], diagnosisSupported: true,
  },
  {
    id: "chickpea", name: b("Chickpea (chana)", "चना"), seasons: ["rabi"], durationDays: [100, 150], sowing: { rabi: { from: 10, to: 11 } },
    sowingNote: b("Usually sown in late October to November, on residual soil moisture or with one early irrigation.", "प्रायः अक्टूबर के अंत से नवंबर में, बची नमी पर या एक शुरुआती सिंचाई के साथ।"),
    soil: { loam: "good", clay_loam: "good", alluvial: "good", black: "good", sandy_loam: "ok", red: "ok", clay: "ok", sandy: "poor", saline_alkaline: "poor", laterite: "poor" },
    ph: [6.0, 8.0], ecClass: "sensitive", waterMm: [350, 450], waterNeed: "low", rainfedPossible: true,
    waterNote: b("Usually grown on stored moisture. Excess water and waterlogging harm it; one irrigation at branching or pod filling helps in dry years.", "प्रायः संचित नमी पर उगाया जाता है। ज़्यादा पानी और जलभराव नुकसान करते हैं; सूखे साल में शाखाएँ निकलने या फली भरने पर एक सिंचाई मददगार है।"),
    kc: { ini: 0.4, mid: 1.0, end: 0.35 }, stageShare: { ini: 0.15, dev: 0.25, mid: 0.4, late: 0.2 }, rootDepthM: 0.8, depletionP: 0.45,
    nutrientNote: b("Pulses fix their own nitrogen and mostly need phosphorus (and sometimes sulphur or zinc). Seed treatment with rhizobium is common practice. Use your soil test.", "दलहन अपनी नाइट्रोजन स्वयं बनाते हैं और मुख्यतः फॉस्फोरस (कभी-कभी सल्फर या ज़िंक) चाहते हैं। राइज़ोबियम से बीज उपचार आम चलन है। मिट्टी जाँच के अनुसार चलें।"),
    stages: GEN_STAGES, criticalIrrigation: [{ name: b("Branching", "शाखाएँ निकलना"), at: 0.35 }, { name: b("Pod filling", "फली भरना"), at: 0.65 }],
    risks: [b("Wilt and root rot in warm or wet soil", "गर्म या नम मिट्टी में उकठा और जड़ गलन"), b("Pod borer (Helicoverpa)", "फली छेदक (हेलिकोवर्पा)"), b("Excess rain or irrigation", "अधिक बारिश या सिंचाई")],
    resources: [link("ICAR Indian Institute of Pulses Research", "ICAR भारतीय दलहन अनुसंधान संस्थान", "https://iipr.icar.gov.in"), ICAR, KVK], diagnosisSupported: true,
  },
  {
    id: "lentil", name: b("Lentil (masoor)", "मसूर"), seasons: ["rabi"], durationDays: [110, 145], sowing: { rabi: { from: 10, to: 11 } },
    soil: { loam: "good", clay_loam: "good", alluvial: "good", sandy_loam: "ok", black: "ok", clay: "ok", red: "ok", sandy: "poor", saline_alkaline: "poor", laterite: "poor" },
    ph: [6.0, 8.0], ecClass: "sensitive", waterMm: [300, 400], waterNeed: "low", rainfedPossible: true,
    waterNote: b("Usually grown on residual moisture; avoid waterlogging.", "प्रायः बची नमी पर उगाई जाती है; जलभराव से बचें।"),
    kc: { ini: 0.4, mid: 1.1, end: 0.3 }, stageShare: { ini: 0.15, dev: 0.25, mid: 0.4, late: 0.2 }, rootDepthM: 0.6, depletionP: 0.5,
    nutrientNote: b("Fixes its own nitrogen; phosphorus is the usual need. Use your soil test.", "अपनी नाइट्रोजन स्वयं बनाती है; सामान्यतः फॉस्फोरस की ज़रूरत होती है। मिट्टी जाँच के अनुसार चलें।"),
    stages: GEN_STAGES, criticalIrrigation: [{ name: b("Pre-flowering", "फूल से पहले"), at: 0.45 }, { name: b("Pod filling", "फली भरना"), at: 0.68 }],
    risks: [b("Rust and wilt", "रतुआ और उकठा"), b("Aphids", "माहू"), b("Frost at flowering", "फूल आते समय पाला")],
    resources: [link("ICAR Indian Institute of Pulses Research", "ICAR भारतीय दलहन अनुसंधान संस्थान", "https://iipr.icar.gov.in"), ICAR, KVK], diagnosisSupported: true,
  },
  {
    id: "pigeonpea", name: b("Pigeon pea (arhar)", "अरहर"), seasons: ["kharif"], durationDays: [150, 270], sowing: { kharif: { from: 6, to: 7 } },
    sowingNote: b("Short-duration varieties finish in about 150 to 180 days; long-duration types take 240 days or more.", "कम अवधि की किस्में लगभग 150–180 दिन में, लंबी अवधि की 240 दिन या अधिक में पकती हैं।"),
    soil: { loam: "good", sandy_loam: "good", alluvial: "good", black: "ok", red: "ok", clay_loam: "ok", clay: "poor", sandy: "ok", saline_alkaline: "poor", laterite: "ok" },
    ph: [5.5, 7.5], ecClass: "sensitive", waterMm: [600, 1000], waterNeed: "medium", rainfedPossible: true,
    waterNote: b("Mostly rainfed; waterlogging in the early stage is very damaging.", "अधिकतर वर्षा आधारित; शुरुआती अवस्था में जलभराव बहुत नुकसान करता है।"),
    kc: { ini: 0.4, mid: 1.1, end: 0.5 }, stageShare: { ini: 0.15, dev: 0.3, mid: 0.35, late: 0.2 }, rootDepthM: 1.2, depletionP: 0.5,
    nutrientNote: b("Fixes its own nitrogen; phosphorus is the usual need. Use your soil test.", "अपनी नाइट्रोजन स्वयं बनाती है; सामान्यतः फॉस्फोरस की ज़रूरत होती है। मिट्टी जाँच के अनुसार चलें।"),
    stages: GEN_STAGES, criticalIrrigation: [{ name: b("Flowering", "फूल आना"), at: 0.6 }, { name: b("Pod filling", "फली भरना"), at: 0.75 }],
    risks: [b("Waterlogging", "जलभराव"), b("Wilt and sterility mosaic", "उकठा और बंध्यता मोज़ेक"), b("Pod borer", "फली छेदक")],
    resources: [link("ICAR Indian Institute of Pulses Research", "ICAR भारतीय दलहन अनुसंधान संस्थान", "https://iipr.icar.gov.in"), ICAR, KVK], diagnosisSupported: true,
  },
  {
    id: "mungbean", name: b("Green gram (moong)", "मूँग"), seasons: ["zaid", "kharif"], durationDays: [55, 90], sowing: { zaid: { from: 3, to: 4 }, kharif: { from: 7, to: 7 } },
    soil: { loam: "good", sandy_loam: "good", alluvial: "good", clay_loam: "ok", black: "ok", red: "ok", sandy: "ok", clay: "poor", saline_alkaline: "poor", laterite: "ok" },
    ph: [6.2, 7.5], ecClass: "sensitive", waterMm: [250, 350], waterNeed: "low", rainfedPossible: true,
    waterNote: b("Short-duration crop; summer moong needs a few light irrigations.", "कम अवधि की फसल; गर्मी की मूँग में कुछ हल्की सिंचाइयाँ चाहिए।"),
    kc: { ini: 0.4, mid: 1.1, end: 0.35 }, stageShare: { ini: 0.2, dev: 0.3, mid: 0.3, late: 0.2 }, rootDepthM: 0.6, depletionP: 0.45,
    nutrientNote: b("Fixes its own nitrogen; phosphorus is the usual need. Use your soil test.", "अपनी नाइट्रोजन स्वयं बनाती है; सामान्यतः फॉस्फोरस की ज़रूरत होती है। मिट्टी जाँच के अनुसार चलें।"),
    stages: GEN_STAGES, criticalIrrigation: [{ name: b("Flowering", "फूल आना"), at: 0.5 }, { name: b("Pod filling", "फली भरना"), at: 0.7 }],
    risks: [b("Yellow mosaic virus (whitefly)", "पीला मोज़ेक विषाणु (सफ़ेद मक्खी)"), b("Waterlogging", "जलभराव"), b("Heavy rain at maturity", "पकते समय भारी बारिश")],
    resources: [link("ICAR Indian Institute of Pulses Research", "ICAR भारतीय दलहन अनुसंधान संस्थान", "https://iipr.icar.gov.in"), ICAR, KVK], diagnosisSupported: true,
  },
  {
    id: "urad", name: b("Black gram (urad)", "उड़द"), seasons: ["kharif", "zaid"], durationDays: [70, 100], sowing: { kharif: { from: 7, to: 7 }, zaid: { from: 3, to: 3 } },
    soil: { loam: "good", clay_loam: "good", alluvial: "good", black: "good", sandy_loam: "ok", red: "ok", clay: "ok", sandy: "poor", saline_alkaline: "poor", laterite: "ok" },
    ph: [6.5, 7.8], ecClass: "sensitive", waterMm: [300, 400], waterNeed: "low", rainfedPossible: true,
    waterNote: b("Mostly rainfed in kharif; avoid waterlogging.", "खरीफ में अधिकतर वर्षा आधारित; जलभराव से बचें।"),
    kc: { ini: 0.4, mid: 1.1, end: 0.35 }, stageShare: { ini: 0.2, dev: 0.3, mid: 0.3, late: 0.2 }, rootDepthM: 0.6, depletionP: 0.45,
    nutrientNote: b("Fixes its own nitrogen; phosphorus is the usual need. Use your soil test.", "अपनी नाइट्रोजन स्वयं बनाती है; सामान्यतः फॉस्फोरस की ज़रूरत होती है। मिट्टी जाँच के अनुसार चलें।"),
    stages: GEN_STAGES, criticalIrrigation: [{ name: b("Flowering", "फूल आना"), at: 0.5 }, { name: b("Pod filling", "फली भरना"), at: 0.7 }],
    risks: [b("Yellow mosaic virus", "पीला मोज़ेक विषाणु"), b("Leaf spots in humid weather", "नम मौसम में पत्ती धब्बे"), b("Waterlogging", "जलभराव")],
    resources: [link("ICAR Indian Institute of Pulses Research", "ICAR भारतीय दलहन अनुसंधान संस्थान", "https://iipr.icar.gov.in"), ICAR, KVK], diagnosisSupported: true,
  },
  {
    id: "cotton", name: b("Cotton", "कपास"), seasons: ["kharif"], durationDays: [150, 220], sowing: { kharif: { from: 4, to: 6 } },
    sowingNote: b("In north India, irrigated cotton is usually sown from April to May; in central and south India, with the monsoon in June to July.", "उत्तर भारत में सिंचित कपास प्रायः अप्रैल–मई में; मध्य और दक्षिण भारत में मानसून के साथ जून–जुलाई में बोई जाती है।"),
    soil: { black: "good", loam: "good", alluvial: "good", clay_loam: "good", sandy_loam: "ok", red: "ok", clay: "ok", sandy: "poor", saline_alkaline: "ok", laterite: "poor" },
    ph: [6.0, 8.0], ecClass: "tolerant", ecThresholdDsm: 7.7, waterMm: [700, 1300], waterNeed: "high", rainfedPossible: true,
    waterNote: b("Flowering and boll development are the most water-sensitive stages.", "फूल आने और टिंडे बनने की अवस्था पानी के प्रति सबसे संवेदनशील है।"),
    kc: { ini: 0.35, mid: 1.15, end: 0.7 }, stageShare: { ini: 0.15, dev: 0.25, mid: 0.4, late: 0.2 }, rootDepthM: 1.2, depletionP: 0.65,
    nutrientNote: b("Doses depend on soil test, hybrid and state recommendation; get them from your KVK or state agriculture university.", "मात्रा मिट्टी जाँच, किस्म/संकर और राज्य की सिफ़ारिश पर निर्भर है; KVK या राज्य कृषि विश्वविद्यालय से लें।"),
    stages: [std(b("Land preparation and sowing", "खेत की तैयारी और बुवाई"), 0, 0.05), std(b("Germination and seedling", "अंकुरण और पौध"), 0.05, 0.2), std(b("Square (flower bud) formation", "कली बनना"), 0.2, 0.4), std(b("Flowering and boll formation", "फूल और टिंडे बनना"), 0.4, 0.7), std(b("Boll opening and picking", "टिंडे खुलना और चुनाई"), 0.7, 1)],
    criticalIrrigation: [{ name: b("Square formation", "कली बनना"), at: 0.3 }, { name: b("Flowering", "फूल आना"), at: 0.5 }, { name: b("Boll development", "टिंडे बनना"), at: 0.65 }],
    risks: [b("Pink bollworm and whitefly", "गुलाबी सुंडी और सफ़ेद मक्खी"), b("Leaf curl virus (north India)", "पत्ती मरोड़ विषाणु (उत्तर भारत)"), b("Waterlogging and heavy rain at boll opening", "जलभराव और टिंडे खुलते समय भारी बारिश")],
    resources: [link("ICAR Central Institute for Cotton Research", "ICAR केंद्रीय कपास अनुसंधान संस्थान", "https://cicr.org.in"), ICAR, KVK], diagnosisSupported: true,
  },
  {
    id: "tomato", name: b("Tomato", "टमाटर"), seasons: ["rabi", "kharif", "zaid"], durationDays: [90, 150], sowing: { rabi: { from: 10, to: 11 }, kharif: { from: 6, to: 7 }, zaid: { from: 1, to: 2 } },
    sowingNote: b("Seedlings are raised in a nursery and transplanted about 4 to 5 weeks later. Planting time depends on the variety and local temperature.", "पौध पौधशाला में तैयार कर लगभग 4–5 सप्ताह बाद रोपी जाती है। रोपाई का समय किस्म और स्थानीय तापमान पर निर्भर है।"),
    soil: { sandy_loam: "good", loam: "good", alluvial: "good", red: "ok", clay_loam: "ok", black: "ok", sandy: "ok", clay: "poor", saline_alkaline: "poor", laterite: "ok" },
    ph: [6.0, 7.2], ecClass: "sensitive", ecThresholdDsm: 2.5, waterMm: [400, 800], waterNeed: "medium", rainfedPossible: false,
    waterNote: b("Needs even soil moisture; swings cause fruit cracking and blossom-end rot.", "समान नमी चाहिए; उतार-चढ़ाव से फल फटते हैं और सिरे पर सड़न आती है।"),
    kc: { ini: 0.6, mid: 1.15, end: 0.8 }, stageShare: { ini: 0.15, dev: 0.25, mid: 0.4, late: 0.2 }, rootDepthM: 0.8, depletionP: 0.4,
    nutrientNote: b("Doses depend on soil test, variety and state recommendation; calcium and potassium balance matter for fruit quality.", "मात्रा मिट्टी जाँच, किस्म और राज्य की सिफ़ारिश पर निर्भर है; फल की गुणवत्ता में कैल्शियम और पोटाश का संतुलन मायने रखता है।"),
    stages: GEN_STAGES, criticalIrrigation: [{ name: b("After transplanting", "रोपाई के बाद"), at: 0.1 }, { name: b("Flowering", "फूल आना"), at: 0.5 }, { name: b("Fruit development", "फल बनना"), at: 0.65 }],
    risks: [b("Leaf curl virus and whitefly", "पत्ती मरोड़ विषाणु और सफ़ेद मक्खी"), b("Early and late blight", "अगेती और पछेती झुलसा"), b("Fruit borer", "फल छेदक"), b("Frost and high heat at flowering", "पाला और फूल आते समय अधिक गर्मी")],
    resources: [ICAR, KVK], diagnosisSupported: true,
  },
  {
    id: "soybean", name: b("Soybean", "सोयाबीन"), seasons: ["kharif"], durationDays: [90, 115], sowing: { kharif: { from: 6, to: 7 } },
    soil: { black: "good", loam: "good", clay_loam: "good", alluvial: "ok", red: "ok", sandy_loam: "ok", clay: "ok", sandy: "poor", saline_alkaline: "poor", laterite: "poor" },
    ph: [6.0, 7.5], ecClass: "moderate", ecThresholdDsm: 5.0, waterMm: [450, 700], waterNeed: "medium", rainfedPossible: true,
    waterNote: b("Mostly rainfed in central India; flowering and pod filling are the sensitive stages.", "मध्य भारत में अधिकतर वर्षा आधारित; फूल आने और फली भरने की अवस्था संवेदनशील है।"),
    kc: { ini: 0.4, mid: 1.15, end: 0.5 }, stageShare: { ini: 0.15, dev: 0.25, mid: 0.45, late: 0.15 }, rootDepthM: 0.6, depletionP: 0.5,
    nutrientNote: b("Fixes its own nitrogen; phosphorus and sulphur are the usual needs. Use your soil test.", "अपनी नाइट्रोजन स्वयं बनाती है; सामान्यतः फॉस्फोरस और सल्फर चाहिए। मिट्टी जाँच के अनुसार चलें।"),
    stages: GEN_STAGES, criticalIrrigation: [{ name: b("Flowering", "फूल आना"), at: 0.5 }, { name: b("Pod filling", "फली भरना"), at: 0.7 }],
    risks: [b("Waterlogging", "जलभराव"), b("Yellow mosaic and stem fly", "पीला मोज़ेक और तना मक्खी"), b("Dry spell at pod filling", "फली भरते समय सूखा")],
    resources: [ICAR, KVK], diagnosisSupported: false,
  },
  {
    id: "groundnut", name: b("Groundnut", "मूँगफली"), seasons: ["kharif", "zaid"], durationDays: [100, 140], sowing: { kharif: { from: 6, to: 7 }, zaid: { from: 2, to: 3 } },
    soil: { sandy_loam: "good", loam: "good", red: "good", alluvial: "ok", sandy: "ok", clay_loam: "ok", black: "ok", clay: "poor", saline_alkaline: "poor", laterite: "ok" },
    ph: [5.9, 7.0], ecClass: "moderate", ecThresholdDsm: 3.2, waterMm: [500, 700], waterNeed: "medium", rainfedPossible: true,
    waterNote: b("Light, well-drained soil is important for pegging and pod development.", "पेगिंग और फली बनने के लिए हल्की, अच्छी जल निकासी वाली मिट्टी ज़रूरी है।"),
    kc: { ini: 0.4, mid: 1.15, end: 0.6 }, stageShare: { ini: 0.15, dev: 0.25, mid: 0.4, late: 0.2 }, rootDepthM: 0.5, depletionP: 0.5,
    nutrientNote: b("Calcium (gypsum) and phosphorus matter for pod filling. Use your soil test.", "फली भरने में कैल्शियम (जिप्सम) और फॉस्फोरस महत्वपूर्ण हैं। मिट्टी जाँच के अनुसार चलें।"),
    stages: GEN_STAGES, criticalIrrigation: [{ name: b("Flowering and pegging", "फूल और पेगिंग"), at: 0.45 }, { name: b("Pod development", "फली बनना"), at: 0.65 }],
    risks: [b("Tikka leaf spot", "टिक्का पत्ती धब्बा"), b("Collar rot", "कॉलर रॉट"), b("Aflatoxin if pods are stored damp", "नम भंडारण पर एफ़्लाटॉक्सिन")],
    resources: [ICAR, KVK], diagnosisSupported: false,
  },
  {
    id: "bajra", name: b("Pearl millet (bajra)", "बाजरा"), seasons: ["kharif"], durationDays: [70, 100], sowing: { kharif: { from: 7, to: 7 } },
    soil: { sandy_loam: "good", sandy: "good", loam: "good", red: "good", alluvial: "ok", black: "ok", clay_loam: "ok", clay: "poor", saline_alkaline: "ok", laterite: "ok" },
    ph: [6.0, 8.5], ecClass: "tolerant", waterMm: [250, 400], waterNeed: "low", rainfedPossible: true,
    waterNote: b("A drought-hardy crop of light soils; avoid waterlogging.", "हल्की मिट्टी की सूखा सहने वाली फसल; जलभराव से बचें।"),
    kc: { ini: 0.3, mid: 1.0, end: 0.3 }, stageShare: { ini: 0.15, dev: 0.25, mid: 0.4, late: 0.2 }, rootDepthM: 1.2, depletionP: 0.55,
    nutrientNote: b("Responds to nitrogen in low-fertility soils. Use your soil test.", "कम उपजाऊ मिट्टी में नाइट्रोजन पर जवाब देता है। मिट्टी जाँच के अनुसार चलें।"),
    stages: GEN_STAGES, criticalIrrigation: [{ name: b("Tillering", "कल्ले निकलना"), at: 0.35 }, { name: b("Flowering", "फूल आना"), at: 0.6 }],
    risks: [b("Downy mildew", "मृदुरोमिल आसिता"), b("Ergot in humid weather at flowering", "फूल आते समय नमी में अर्गट"), b("Dry spells at flowering", "फूल आते समय सूखा")],
    resources: [ICAR, KVK, FARMER], diagnosisSupported: false,
  },
  {
    id: "barley", name: b("Barley", "जौ"), seasons: ["rabi"], durationDays: [110, 145], sowing: { rabi: { from: 11, to: 12 } },
    soil: { loam: "good", sandy_loam: "good", alluvial: "good", clay_loam: "ok", sandy: "ok", black: "ok", red: "ok", clay: "poor", saline_alkaline: "ok", laterite: "poor" },
    ph: [6.5, 8.5], ecClass: "tolerant", ecThresholdDsm: 8.0, waterMm: [350, 500], waterNeed: "low", rainfedPossible: true,
    waterNote: b("Needs less water than wheat and tolerates salinity better.", "गेहूँ से कम पानी चाहिए और लवणता अपेक्षाकृत बेहतर सह लेता है।"),
    kc: { ini: 0.3, mid: 1.15, end: 0.25 }, stageShare: { ini: 0.15, dev: 0.25, mid: 0.4, late: 0.2 }, rootDepthM: 1.5, depletionP: 0.55,
    nutrientNote: b("Needs less nitrogen than wheat in general. Use your soil test.", "सामान्यतः गेहूँ से कम नाइट्रोजन चाहिए। मिट्टी जाँच के अनुसार चलें।"),
    stages: GEN_STAGES, criticalIrrigation: [{ name: b("Tillering", "कल्ले निकलना"), at: 0.3 }, { name: b("Flowering", "फूल आना"), at: 0.6 }],
    risks: [b("Rusts and loose smut", "रतुआ और कंडुआ"), b("Lodging", "फसल गिरना"), b("Terminal heat", "अंतिम अवस्था में गर्मी")],
    resources: [link("ICAR Indian Institute of Wheat and Barley Research", "ICAR गेहूँ एवं जौ अनुसंधान संस्थान", "https://iiwbr.icar.gov.in"), ICAR, KVK], diagnosisSupported: false,
  },
  {
    id: "onion", name: b("Onion", "प्याज़"), seasons: ["rabi", "kharif"], durationDays: [110, 160], sowing: { rabi: { from: 11, to: 1 }, kharif: { from: 6, to: 7 } },
    sowingNote: b("Rabi onion is raised in a nursery in November and transplanted in December to January. Kharif and late-kharif types use different varieties.", "रबी प्याज़ की पौध नवंबर में तैयार कर दिसंबर–जनवरी में रोपी जाती है। खरीफ और पछेती खरीफ के लिए अलग किस्में होती हैं।"),
    soil: { loam: "good", sandy_loam: "good", alluvial: "good", clay_loam: "ok", red: "ok", black: "ok", sandy: "ok", clay: "poor", saline_alkaline: "poor", laterite: "ok" },
    ph: [6.0, 7.5], ecClass: "sensitive", ecThresholdDsm: 1.2, waterMm: [350, 550], waterNeed: "medium", rainfedPossible: false,
    waterNote: b("Shallow roots; light, frequent irrigation. Stop irrigation before harvest for curing.", "उथली जड़ें; हल्की और बार-बार सिंचाई। खुदाई से पहले सिंचाई बंद कर दें।"),
    kc: { ini: 0.7, mid: 1.05, end: 0.75 }, stageShare: { ini: 0.15, dev: 0.25, mid: 0.4, late: 0.2 }, rootDepthM: 0.4, depletionP: 0.3,
    nutrientNote: b("Sulphur and potassium matter for bulb quality. Use your soil test.", "कंद की गुणवत्ता में सल्फर और पोटाश महत्वपूर्ण हैं। मिट्टी जाँच के अनुसार चलें।"),
    stages: GEN_STAGES, criticalIrrigation: [{ name: b("After transplanting", "रोपाई के बाद"), at: 0.1 }, { name: b("Bulb initiation", "कंद बनना"), at: 0.5 }, { name: b("Bulb enlargement", "कंद मोटा होना"), at: 0.65 }],
    risks: [b("Purple blotch and thrips", "पर्पल ब्लॉच और थ्रिप्स"), b("Bolting from temperature swings", "तापमान उतार-चढ़ाव से फूल-डंडी निकलना"), b("Storage rot", "भंडारण में सड़न")],
    resources: [ICAR, KVK, FARMER], diagnosisSupported: false,
  },
];

export const cropById = (id: string): Crop | undefined => CROPS.find((c) => c.id === id);
export const SUPPORTED_DIAGNOSIS_CROPS = CROPS.filter((c) => c.diagnosisSupported).map((c) => c.id);
