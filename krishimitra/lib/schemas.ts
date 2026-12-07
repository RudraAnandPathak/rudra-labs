import { z } from "zod";
import { CROPS, SOIL_TYPES } from "./data/crops";
import { NUTRIENTS } from "./data/fertilizers";
import { SOIL_PARAMS } from "./soil";

export const LangSchema = z.enum(["en", "hi"]).default("en");
export const AreaSchema = z.object({
  value: z.number().positive().max(1e7),
  unit: z.enum(["acre", "hectare", "bigha_up", "bigha_assam_wb", "bigha_custom"]),
  customBighaM2: z.number().positive().max(1e6).nullish(),
});
const cropIds = CROPS.map((c) => c.id) as [string, ...string[]];
export const CropIdSchema = z.enum(cropIds);
const soilTypes = SOIL_TYPES.map((s) => s.id) as [string, ...string[]];
export const SoilTypeSchema = z.enum(soilTypes);
export const SeasonSchema = z.enum(["kharif", "rabi", "zaid"]);
export const NutrientSchema = z.enum(NUTRIENTS.map((n) => n.id) as [string, ...string[]]);

export const SoilInputSchema = z.object(Object.fromEntries(SOIL_PARAMS.map((p) => [p, z.object({ value: z.number().nullable(), unit: z.string().max(20).optional() }).optional()])));
export const AdvisorBody = z.object({ season: SeasonSchema, state: z.string().max(60).nullish(), soilType: SoilTypeSchema, ph: z.number().nullish(), ecDsm: z.number().nullish(), water: z.enum(["rainfed", "limited", "assured"]) });
export const SoilBody = z.object({ values: SoilInputSchema, cropIds: z.array(CropIdSchema).max(6).default([]) });
export const IrrigationBody = z.object({
  cropId: CropIdSchema, stage: z.enum(["initial", "development", "mid", "late"]), soilType: SoilTypeSchema, area: AreaSchema, method: z.enum(["surface", "sprinkler", "drip"]),
  et0MmPerDay: z.number(), et0Source: z.enum(["forecast", "user"]), periodDays: z.number().int(), rainfallMm: z.number(), efficiencyOverride: z.number().nullish(), waterInSoilMm: z.number().nullish(),
});
export const FertilizerBody = z.object({
  area: AreaSchema,
  requirementKgPerHa: z.record(z.string(), z.number()),
  recommendationSource: z.enum(["soil_health_card", "state_recommendation", "kvk_advice", "own_figure"]),
  sourceNote: z.string().max(300).optional(),
  products: z.array(z.object({ productId: z.string().max(40).optional(), custom: z.object({ name: z.string().max(60), composition: z.record(z.string(), z.number()) }).optional(), covers: NutrientSchema })).min(1).max(8),
});
export const EconomicsBody = z.object({
  name: z.string().min(1).max(60), area: AreaSchema, costs: z.record(z.string(), z.number()), expectedYieldQuintal: z.number(), pricePerQuintal: z.number(),
});
export const CalendarBody = z.object({ cropId: CropIdSchema, sowingDate: z.string().max(10), durationDays: z.number().int().nullish() });
export const EligibilityBody = z.object({
  ownsLand: z.enum(["yes", "no", "unsure"]), tenantOrSharecropper: z.enum(["yes", "no", "unsure"]), landHectares: z.number().nullish(), hasBankAccount: z.enum(["yes", "no", "unsure"]), hasAadhaar: z.enum(["yes", "no", "unsure"]),
  isInstitutionalOrIncomeTaxPayer: z.enum(["yes", "no", "unsure"]), growsNotifiedCrop: z.enum(["yes", "no", "unsure"]), hasInfrastructureProject: z.enum(["yes", "no", "unsure"]), interestedInMicroIrrigation: z.enum(["yes", "no", "unsure"]),
});
export const FarmBody = z.object({
  name: z.string().max(80).optional(), state: z.string().max(60), district: z.string().max(60).optional(), area: AreaSchema, soilType: SoilTypeSchema, water: z.enum(["rainfed", "limited", "assured"]), crops: z.array(CropIdSchema).max(10).default([]),
});
const b64 = z.string().max(14_000_000).regex(/^[A-Za-z0-9+/=\s]+$/, "Not valid base64");
export const PlantBody = z.object({ consent: z.boolean(), lang: LangSchema, cropId: z.string().max(40).nullish(), mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]), imageBase64: b64, note: z.string().max(400).optional() });
export const SoilExtractBody = z.object({ consent: z.boolean(), lang: LangSchema, kind: z.enum(["image", "pdf", "text"]), mimeType: z.string().max(40).optional(), dataBase64: b64.optional(), text: z.string().max(60_000).optional() });
export const ChatBody = z.object({
  consent: z.boolean(), lang: LangSchema,
  messages: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().min(1).max(2000) })).min(1).max(12),
  context: z.object({
    farm: z.object({ state: z.string().max(60).optional(), district: z.string().max(60).optional(), soilType: z.string().max(30).optional(), crops: z.array(z.string().max(40)).max(10).optional() }).optional(),
    weather: z.object({ place: z.string().max(80).optional(), fetchedAt: z.string().max(40), source: z.string().max(80), summary: z.string().max(1500) }).optional(),
    market: z.object({ fetchedAt: z.string().max(40), source: z.string().max(80), summary: z.string().max(1500) }).optional(),
  }).optional(),
});
export const ReportBody = z.object({
  title: z.string().min(1).max(120),
  columns: z.array(z.string().max(60)).min(1).max(20),
  rows: z.array(z.array(z.union([z.string().max(500), z.number(), z.null()])).max(20)).max(2000),
});
