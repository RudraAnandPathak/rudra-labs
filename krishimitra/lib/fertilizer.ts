import type { Bi } from "./i18n";
import { InputError } from "./errors";
import { b } from "./i18n";
import type { FertilizerProduct, Nutrient } from "./data/fertilizers";
import { NUTRIENTS, productById } from "./data/fertilizers";
import { areaToM2, M2_PER_ACRE, M2_PER_HECTARE, round, type Area } from "./units";

export interface ProductChoice {
  /** A built-in product id, or a custom product. */
  productId?: string;
  custom?: { name: string; composition: Partial<Record<Nutrient, number>> };
  /** The nutrient this product is chosen to supply. Other nutrients in the product are credited. */
  covers: Nutrient;
}
export interface FertilizerInput {
  area: Area;
  /** Nutrient need in kg per hectare. It must come from a recommendation; the calculator never supplies one. */
  requirementKgPerHa: Partial<Record<Nutrient, number>>;
  recommendationSource: "soil_health_card" | "state_recommendation" | "kvk_advice" | "own_figure";
  sourceNote?: string;
  products: ProductChoice[];
  cropName?: string;
}
export const SOURCE_LABEL: Record<FertilizerInput["recommendationSource"], Bi> = {
  soil_health_card: b("My Soil Health Card", "मेरा सॉइल हेल्थ कार्ड"),
  state_recommendation: b("State agriculture department / university recommendation", "राज्य कृषि विभाग / विश्वविद्यालय की सिफ़ारिश"),
  kvk_advice: b("KVK or agriculture officer advice", "KVK या कृषि अधिकारी की सलाह"),
  own_figure: b("My own figure (not an official recommendation)", "मेरा अपना आँकड़ा (आधिकारिक सिफ़ारिश नहीं)"),
};

export class FertilizerInputError extends InputError {
  constructor(field: string, message: string) {
    super(message, field);
  }
}

export interface FertilizerLine {
  productName: Bi | string;
  covers: Nutrient;
  composition: Partial<Record<Nutrient, number>>;
  kgPerHa: number;
  kgPerAcre: number;
  kgTotal: number;
  supplied: Partial<Record<Nutrient, number>>; // kg per ha
  explain: Bi;
}
export interface FertilizerResult {
  areaM2: number;
  areaHa: number;
  areaAcre: number;
  requirementKgPerHa: Partial<Record<Nutrient, number>>;
  requirementTotalKg: Partial<Record<Nutrient, number>>;
  lines: FertilizerLine[];
  suppliedKgPerHa: Partial<Record<Nutrient, number>>;
  balanceKgPerHa: Partial<Record<Nutrient, number>>; // supplied - required (positive means surplus)
  warnings: Bi[];
  assumptions: Bi[];
  sourceLabel: Bi;
  sourceNote?: string;
  official: boolean;
  label: Bi;
}

const ORDER: Nutrient[] = ["p2o5", "k2o", "n", "s", "zn", "b"];

export function calculateFertilizer(input: FertilizerInput): FertilizerResult {
  let areaM2: number;
  try { areaM2 = areaToM2(input.area); } catch (e) { throw new FertilizerInputError("area", (e as Error).message); }
  const req: Partial<Record<Nutrient, number>> = {};
  for (const n of NUTRIENTS) {
    const v = input.requirementKgPerHa[n.id];
    if (v === undefined || v === null) continue;
    if (!Number.isFinite(v) || v < 0 || v > 1000) throw new FertilizerInputError(n.id, `${n.label.en} must be between 0 and 1000 kg per hectare.`);
    if (v > 0) req[n.id] = v;
  }
  if (Object.keys(req).length === 0) throw new FertilizerInputError("requirement", "Enter the nutrient requirement from your recommendation (for example your Soil Health Card). The calculator does not choose a dose for you.");
  if (!input.recommendationSource) throw new FertilizerInputError("recommendationSource", "Say where the nutrient requirement came from.");
  if (input.products.length === 0) throw new FertilizerInputError("products", "Choose at least one fertiliser product.");

  const remaining: Partial<Record<Nutrient, number>> = { ...req };
  const supplied: Partial<Record<Nutrient, number>> = {};
  const lines: FertilizerLine[] = [];
  const warnings: Bi[] = [];
  const ordered = [...input.products].sort((a, c) => ORDER.indexOf(a.covers) - ORDER.indexOf(c.covers));
  const ha = areaM2 / M2_PER_HECTARE;
  const acre = areaM2 / M2_PER_ACRE;

  for (const choice of ordered) {
    let product: { name: Bi | string; composition: Partial<Record<Nutrient, number>> };
    if (choice.custom) {
      for (const [k, v] of Object.entries(choice.custom.composition)) if (!(Number(v) >= 0 && Number(v) <= 100)) throw new FertilizerInputError("custom", `Custom composition for ${k} must be between 0 and 100 percent.`);
      product = { name: choice.custom.name || "Custom product", composition: choice.custom.composition };
    } else {
      const p: FertilizerProduct | undefined = choice.productId ? productById(choice.productId) : undefined;
      if (!p) throw new FertilizerInputError("productId", "Unknown fertiliser product.");
      product = { name: p.name, composition: p.composition };
    }
    const pct = product.composition[choice.covers] ?? 0;
    if (pct <= 0) throw new FertilizerInputError("covers", `The product does not contain ${choice.covers.toUpperCase()}.`);
    const need = remaining[choice.covers] ?? 0;
    if (need <= 0) {
      warnings.push(b(`${typeof product.name === "string" ? product.name : product.name.en} was skipped: the ${choice.covers.toUpperCase()} need was already met by earlier products.`, `${typeof product.name === "string" ? product.name : product.name.hi} छोड़ा गया: ${choice.covers.toUpperCase()} की ज़रूरत पहले के उत्पादों से पूरी हो गई।`));
      continue;
    }
    const kgPerHa = need / (pct / 100);
    const suppliedHere: Partial<Record<Nutrient, number>> = {};
    for (const [nut, p] of Object.entries(product.composition) as [Nutrient, number][]) {
      const amt = (kgPerHa * p) / 100;
      suppliedHere[nut] = round(amt, 2);
      supplied[nut] = (supplied[nut] ?? 0) + amt;
      if (remaining[nut] !== undefined) remaining[nut] = Math.max(0, (remaining[nut] as number) - amt);
    }
    const nm = typeof product.name === "string" ? product.name : product.name.en;
    const nmHi = typeof product.name === "string" ? product.name : product.name.hi;
    lines.push({
      productName: product.name, covers: choice.covers, composition: product.composition, kgPerHa: round(kgPerHa, 2), kgPerAcre: round(kgPerHa * (M2_PER_ACRE / M2_PER_HECTARE), 2), kgTotal: round(kgPerHa * ha, 2), supplied: suppliedHere,
      explain: b(`${nm}: ${round(need, 2)} kg/ha of ${choice.covers.toUpperCase()} ÷ ${pct}% = ${round(kgPerHa, 2)} kg/ha.`, `${nmHi}: ${choice.covers.toUpperCase()} ${round(need, 2)} किग्रा/हे ÷ ${pct}% = ${round(kgPerHa, 2)} किग्रा/हे।`),
    });
  }
  const balance: Partial<Record<Nutrient, number>> = {};
  for (const n of Object.keys(req) as Nutrient[]) {
    const s = supplied[n] ?? 0;
    balance[n] = round(s - (req[n] as number), 2);
    if (s < (req[n] as number) - 0.01) warnings.push(b(`${n.toUpperCase()} requirement is not fully met: add a product that contains it.`, `${n.toUpperCase()} की ज़रूरत पूरी नहीं हुई: इसमें शामिल कोई उत्पाद जोड़ें।`));
    else if (s > (req[n] as number) * 1.1 + 0.01) warnings.push(b(`${n.toUpperCase()} supplied (${round(s, 1)} kg/ha) is above the requirement (${req[n]} kg/ha) because the chosen products also carry it. Consider a product with less ${n.toUpperCase()}.`, `${n.toUpperCase()} की आपूर्ति (${round(s, 1)} किग्रा/हे) ज़रूरत (${req[n]} किग्रा/हे) से अधिक है क्योंकि चुने उत्पादों में भी यह है। कम ${n.toUpperCase()} वाला उत्पाद देखें।`));
  }
  for (const [n, s] of Object.entries(supplied) as [Nutrient, number][]) if (req[n] === undefined && s > 0) warnings.push(b(`Products also supply ${n.toUpperCase()} (${round(s, 1)} kg/ha) which you did not list as a requirement.`, `उत्पाद ${n.toUpperCase()} (${round(s, 1)} किग्रा/हे) भी देते हैं जो आपने ज़रूरत में नहीं लिखा।`));
  const official = input.recommendationSource !== "own_figure";
  return {
    areaM2: round(areaM2, 1), areaHa: round(ha, 4), areaAcre: round(acre, 4), requirementKgPerHa: req, requirementTotalKg: Object.fromEntries(Object.entries(req).map(([k, v]) => [k, round((v as number) * ha, 2)])) as Partial<Record<Nutrient, number>>,
    lines, suppliedKgPerHa: Object.fromEntries(Object.entries(supplied).map(([k, v]) => [k, round(v as number, 2)])) as Partial<Record<Nutrient, number>>, balanceKgPerHa: balance, warnings,
    sourceLabel: SOURCE_LABEL[input.recommendationSource], sourceNote: input.sourceNote, official,
    assumptions: [
      b("Product quantity = nutrient needed ÷ nutrient percentage in the product. Products are applied in the order phosphorus, potassium, nitrogen, then others, and nutrients that a product also carries are credited.", "उत्पाद की मात्रा = ज़रूरी पोषक तत्व ÷ उत्पाद में उसका प्रतिशत। उत्पाद फॉस्फोरस, पोटाश, नाइट्रोजन, फिर अन्य के क्रम में गिने जाते हैं, और उत्पाद में मौजूद अन्य तत्वों का श्रेय दिया जाता है।"),
      b("Percentages are typical label grades. Use the percentages printed on your bag, or enter a custom product.", "प्रतिशत सामान्य लेबल ग्रेड हैं। अपने बैग पर छपा प्रतिशत इस्तेमाल करें या कस्टम उत्पाद दर्ज करें।"),
      b("The nutrient requirement is the figure you entered. KrishiMitra does not supply crop-specific doses, timing or splits.", "पोषक तत्व की ज़रूरत वही है जो आपने दर्ज की। KrishiMitra फसल-विशेष मात्रा, समय या बँटवारा नहीं बताता।"),
    ],
    label: official
      ? b("Calculated from the requirement you entered and its stated source. It is a calculation, not an agronomic recommendation by KrishiMitra.", "आपकी दर्ज की गई ज़रूरत और उसके बताए स्रोत से गणना। यह गणना है, KrishiMitra की कृषि सिफ़ारिश नहीं।")
      : b("General calculation from your own figure. It is not an official recommendation.", "आपके अपने आँकड़े से सामान्य गणना। यह आधिकारिक सिफ़ारिश नहीं है।"),
  };
}
