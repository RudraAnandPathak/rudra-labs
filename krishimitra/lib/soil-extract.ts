import { z } from "zod";
import { SOIL_PARAMS, type SoilInput } from "./soil";

/** Structured reply Gemini must produce when reading a soil test report. A parameter that is not in the report must be null, never zero. */
const Val = z.object({ value: z.number().nullable(), unit: z.string().max(30).nullable().optional() }).nullable().optional();
export const SoilExtractSchema = z.object({
  isSoilReport: z.boolean(),
  reportDate: z.string().max(40).nullable().optional(),
  labName: z.string().max(120).nullable().optional(),
  notes: z.string().max(400).nullable().optional(),
  values: z.object(Object.fromEntries(SOIL_PARAMS.map((p) => [p, Val])) as Record<(typeof SOIL_PARAMS)[number], typeof Val>),
});
export type SoilExtract = z.infer<typeof SoilExtractSchema>;

export function extractToInput(e: SoilExtract): SoilInput {
  const out: SoilInput = {};
  for (const p of SOIL_PARAMS) {
    const v = e.values[p];
    if (v && typeof v.value === "number" && Number.isFinite(v.value)) out[p] = { value: v.value, unit: v.unit ?? undefined };
  }
  return out;
}
