import { z } from "zod";
import type { Bi } from "./i18n";
import { b } from "./i18n";
import { SUPPORTED_DIAGNOSIS_CROPS } from "./data/crops";

export const MAX_IMAGE_BYTES = 6 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

/** Structured reply that Gemini must produce for a plant photo. */
export const DiagnosisSchema = z.object({
  imageUsable: z.boolean(),
  imageIssue: z.string().max(300).nullable().optional(),
  cropIdentified: z.string().max(80).nullable().optional(),
  possibleCauses: z.array(z.object({
    name: z.string().min(1).max(120),
    kind: z.enum(["disease", "pest", "nutrient_deficiency", "water_stress", "weather_damage", "weed_or_other", "unclear"]),
    confidence: z.enum(["low", "medium", "high"]),
    why: z.string().max(500),
  })).max(5),
  visibleSymptoms: z.array(z.string().max(200)).max(8),
  nextSteps: z.array(z.string().max(300)).max(6),
  needsExpert: z.boolean(),
  expertReason: z.string().max(300).nullable().optional(),
  uncertainty: z.string().max(500),
});
export type Diagnosis = z.infer<typeof DiagnosisSchema>;

/** Text that looks like a chemical dose, mixture or tank-mix instruction is removed from AI output. The app never gives pesticide doses. */
const DOSE = /\b\d+(?:[.,]\d+)?\s*(?:ml|mL|l|L|g|gm|gram|grams|kg|litre|litres|liter|liters|cc|ppm|%)\s*(?:\/|per)\s*(?:l|L|litre|liter|acre|ha|hectare|bigha|pump|tank)\b/;
const MIX = /\b(?:tank[- ]?mix|mix (?:it |them )?with|mixed with|combine (?:it )?with|in combination with)\b/i;
const CHEM = /\b(?:spray|apply|use|dose|dosage)\b[^.]*\b(?:mancozeb|carbendazim|imidacloprid|chlorpyrifos|cypermethrin|monocrotophos|profenofos|thiamethoxam|azoxystrobin|propiconazole|hexaconazole|tebuconazole|lambda|emamectin|glyphosate|2,4-d|fungicide|insecticide|pesticide|herbicide)\b/i;
export function sanitizeAdvice(text: string): { text: string; removed: boolean } {
  if (DOSE.test(text) || MIX.test(text)) return { text: "", removed: true };
  if (CHEM.test(text) && /\d/.test(text)) return { text: "", removed: true };
  return { text, removed: false };
}
export function sanitizeDiagnosis(d: Diagnosis): { diagnosis: Diagnosis; removedCount: number } {
  let removed = 0;
  const clean = (xs: string[]) => xs.map((x) => { const r = sanitizeAdvice(x); if (r.removed) removed++; return r.text; }).filter(Boolean);
  const causes = d.possibleCauses.map((c) => { const r = sanitizeAdvice(c.why); if (r.removed) removed++; return { ...c, why: r.removed ? "" : c.why }; });
  const out: Diagnosis = { ...d, possibleCauses: causes, nextSteps: clean(d.nextSteps), visibleSymptoms: clean(d.visibleSymptoms) };
  return { diagnosis: out, removedCount: removed };
}
export function mustRefer(d: Diagnosis): boolean {
  return d.needsExpert || !d.imageUsable || d.possibleCauses.length === 0 || d.possibleCauses.every((c) => c.confidence === "low") || d.possibleCauses[0]?.kind === "unclear";
}
export function isSupportedCrop(id: string | null | undefined): boolean { return !!id && SUPPORTED_DIAGNOSIS_CROPS.includes(id); }
export const CONFIDENCE_LABEL = { low: b("Low confidence", "कम भरोसा"), medium: b("Medium confidence", "मध्यम भरोसा"), high: b("Higher confidence", "अपेक्षाकृत अधिक भरोसा") } as const;
export const PLANT_DISCLAIMER: Bi = b(
  "This is an AI-assisted possible diagnosis from one photo. It is not definitive and can be wrong. It gives no pesticide doses or mixtures. Show the plant to your KVK or agriculture officer before you spend on any treatment.",
  "यह एक फ़ोटो से AI की मदद से मिला संभावित निदान है। यह निश्चित नहीं है और गलत हो सकता है। इसमें कीटनाशक की मात्रा या मिश्रण नहीं दिए गए। कोई भी इलाज कराने से पहले पौधा अपने KVK या कृषि अधिकारी को दिखाएँ।",
);

export function detectImageType(bytes: Uint8Array): (typeof ALLOWED_IMAGE_TYPES)[number] | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  if (bytes.length >= 12 && String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP") return "image/webp";
  return null;
}
