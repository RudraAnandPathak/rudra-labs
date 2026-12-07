import type { Env } from "../../_lib/env";
import { handle, HttpError, json, methodNotAllowed, readBody } from "../../_lib/http";
import { rateLimit } from "../../_lib/ratelimit";
import { maxUploadBytes } from "../../_lib/env";
import { generateStructured, requireAi, requireConsent, LANG_NAME, AI_DISCLOSURE } from "../../_lib/ai";
import { PlantBody } from "../../../lib/schemas";
import { DiagnosisSchema, sanitizeDiagnosis, mustRefer, detectImageType, isSupportedCrop, PLANT_DISCLAIMER } from "../../../lib/plant";
import { cropById } from "../../../lib/data/crops";

const SYSTEM = (lang: keyof typeof LANG_NAME, crop: string | null) => `You help Indian farmers look at a photo of a crop plant. You are NOT a diagnostic authority.
Rules:
- Describe only what is visible. Give up to 3 possible causes, most likely first. Say "possible", never "is".
- Give an honest confidence (low, medium, high) for each. Use low when the photo is unclear, shows one leaf only, or symptoms overlap between causes (nutrient deficiency, disease, water stress, herbicide or weather damage often look alike).
- If the image is not a plant, or is too blurry or dark, set imageUsable=false and explain in imageIssue.
- NEVER give pesticide, fungicide or herbicide doses, quantities, concentrations, product mixtures or tank-mix advice. Do not name a specific chemical product to spray. Safe next steps are things like: isolate or remove badly affected plants, check irrigation and drainage, take clear close-up photos of both sides of leaves, note when it started and how fast it spreads, and show the plant to the local KVK or agriculture officer.
- Set needsExpert=true whenever you are not clearly sure, whenever the problem is spreading fast, or whenever a treatment decision would be needed.
- The farmer says the crop is: ${crop ?? "not stated"}. If the photo shows a different crop, say so in cropIdentified.
- Write all text fields in ${LANG_NAME[lang]}. Keep sentences short.
Reply with ONLY JSON of this shape:
{"imageUsable":boolean,"imageIssue":string|null,"cropIdentified":string|null,"possibleCauses":[{"name":string,"kind":"disease"|"pest"|"nutrient_deficiency"|"water_stress"|"weather_damage"|"weed_or_other"|"unclear","confidence":"low"|"medium"|"high","why":string}],"visibleSymptoms":[string],"nextSteps":[string],"needsExpert":boolean,"expertReason":string|null,"uncertainty":string}`;

export const onRequestPost: PagesFunction<Env> = handle(async ({ request, env }) => {
  await rateLimit(env, request, "ai", 40, 600);
  const body = await readBody(request, PlantBody, Math.ceil(maxUploadBytes(env) * 1.5));
  requireConsent(body.consent);
  requireAi(env);
  let bytes: Uint8Array;
  try { bytes = Uint8Array.from(atob(body.imageBase64.replace(/\s/g, "")), (c) => c.charCodeAt(0)); } catch { throw new HttpError(422, "invalid_request", "imageBase64: not valid base64."); }
  if (bytes.length > maxUploadBytes(env)) throw new HttpError(413, "too_large", `The photo is larger than ${Math.round(maxUploadBytes(env) / 1024 / 1024)} MB.`);
  const real = detectImageType(bytes);
  if (!real) throw new HttpError(415, "unsupported_media_type", "Only JPEG, PNG or WebP photos are accepted.");
  if (real !== body.mimeType) throw new HttpError(415, "unsupported_media_type", "The file content does not match its type.");
  const cropName = body.cropId && cropById(body.cropId) ? cropById(body.cropId)!.name.en : null;
  const raw = await generateStructured(env, { system: SYSTEM(body.lang, cropName), schema: DiagnosisSchema, parts: [{ text: `Look at this plant photo.${body.note ? ` Farmer's note: ${body.note.replace(/[\r\n]+/g, " ").slice(0, 400)}` : ""}` }, { inlineData: { mimeType: real, data: body.imageBase64.replace(/\s/g, "") } }] });
  const { diagnosis, removedCount } = sanitizeDiagnosis(raw);
  return json({ ok: true, diagnosis, referToExpert: mustRefer(diagnosis), cropSupported: isSupportedCrop(body.cropId), removedUnsafeAdvice: removedCount, disclaimer: PLANT_DISCLAIMER, aiDisclosure: AI_DISCLOSURE, retained: false });
});
export const onRequest: PagesFunction<Env> = async () => methodNotAllowed("POST");
