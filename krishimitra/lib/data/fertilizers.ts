import type { Bi } from "../i18n";
import { b } from "../i18n";

export type Nutrient = "n" | "p2o5" | "k2o" | "s" | "zn" | "b";
export const NUTRIENTS: { id: Nutrient; label: Bi; unit: string }[] = [
  { id: "n", label: b("Nitrogen (N)", "नाइट्रोजन (N)"), unit: "kg" },
  { id: "p2o5", label: b("Phosphorus (P₂O₅)", "फॉस्फोरस (P₂O₅)"), unit: "kg" },
  { id: "k2o", label: b("Potassium (K₂O)", "पोटाश (K₂O)"), unit: "kg" },
  { id: "s", label: b("Sulphur (S)", "सल्फर (S)"), unit: "kg" },
  { id: "zn", label: b("Zinc (Zn)", "ज़िंक (Zn)"), unit: "kg" },
  { id: "b", label: b("Boron (B)", "बोरॉन (B)"), unit: "kg" },
];

export interface FertilizerProduct {
  id: string;
  name: Bi;
  /** Percent by weight of each nutrient. */
  composition: Partial<Record<Nutrient, number>>;
  custom?: boolean;
}

/** Typical label grades of common fertilisers. Always use the percentages printed on your bag; the calculator allows custom products. */
export const FERTILIZERS: FertilizerProduct[] = [
  { id: "urea", name: b("Urea (46% N)", "यूरिया (46% N)"), composition: { n: 46 } },
  { id: "dap", name: b("DAP (18-46-0)", "डीएपी (18-46-0)"), composition: { n: 18, p2o5: 46 } },
  { id: "ssp", name: b("Single super phosphate (16% P₂O₅, 11% S)", "सिंगल सुपर फॉस्फेट (16% P₂O₅, 11% S)"), composition: { p2o5: 16, s: 11 } },
  { id: "tsp", name: b("Triple super phosphate (46% P₂O₅)", "ट्रिपल सुपर फॉस्फेट (46% P₂O₅)"), composition: { p2o5: 46 } },
  { id: "mop", name: b("Muriate of potash (60% K₂O)", "म्यूरिएट ऑफ पोटाश (60% K₂O)"), composition: { k2o: 60 } },
  { id: "sop", name: b("Sulphate of potash (50% K₂O, 18% S)", "सल्फेट ऑफ पोटाश (50% K₂O, 18% S)"), composition: { k2o: 50, s: 18 } },
  { id: "npk-12-32-16", name: b("NPK complex 12-32-16", "एनपीके 12-32-16"), composition: { n: 12, p2o5: 32, k2o: 16 } },
  { id: "npk-10-26-26", name: b("NPK complex 10-26-26", "एनपीके 10-26-26"), composition: { n: 10, p2o5: 26, k2o: 26 } },
  { id: "aps-20-20-0-13", name: b("Ammonium phosphate sulphate 20-20-0-13", "अमोनियम फॉस्फेट सल्फेट 20-20-0-13"), composition: { n: 20, p2o5: 20, s: 13 } },
  { id: "as", name: b("Ammonium sulphate (21% N, 24% S)", "अमोनियम सल्फेट (21% N, 24% S)"), composition: { n: 21, s: 24 } },
  { id: "znso4-h", name: b("Zinc sulphate heptahydrate (21% Zn)", "ज़िंक सल्फेट हेप्टाहाइड्रेट (21% Zn)"), composition: { zn: 21, s: 10 } },
  { id: "znso4-m", name: b("Zinc sulphate monohydrate (33% Zn)", "ज़िंक सल्फेट मोनोहाइड्रेट (33% Zn)"), composition: { zn: 33, s: 15 } },
  { id: "borax", name: b("Borax (about 10.5% B)", "बोरेक्स (लगभग 10.5% B)"), composition: { b: 10.5 } },
];
export const productById = (id: string) => FERTILIZERS.find((f) => f.id === id);
