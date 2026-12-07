import type { Env } from "../../_lib/env";
import { handle, HttpError, json, methodNotAllowed, readBody } from "../../_lib/http";
import { rateLimit } from "../../_lib/ratelimit";
import { maxUploadBytes } from "../../_lib/env";
import { generateStructured, requireAi, requireConsent, LANG_NAME, AI_DISCLOSURE } from "../../_lib/ai";
import { SoilExtractBody } from "../../../lib/schemas";
import { SoilExtractSchema, extractToInput } from "../../../lib/soil-extract";
import { detectImageType } from "../../../lib/plant";
import { SOIL_PARAMS } from "../../../lib/soil";
import type { GeminiPart } from "../../../lib/ai/gemini";

const SYSTEM = (lang: keyof typeof LANG_NAME) => `You read Indian soil test reports (including Soil Health Cards) and copy the numbers into JSON.
Rules:
- Copy values exactly as printed. Do not calculate, convert, round, guess or fill in typical values.
- If a parameter is not in the report, set it to null. Never use 0 for a missing value.
- Record the unit exactly as printed (for example "kg/ha", "ppm", "mg/kg", "dS/m", "%"). If no unit is printed, use null.
- Keys: ${SOIL_PARAMS.join(", ")}. ph = soil pH, ec = electrical conductivity, oc = organic carbon, n = available nitrogen, p = available phosphorus, k = available potassium, s = sulphur, zn = zinc, fe = iron, mn = manganese, cu = copper, b = boron.
- If this is not a soil test report, set isSoilReport=false and all values null.
- notes: mention anything unclear (blurry digits, two methods, several samples). Write notes in ${LANG_NAME[lang]}.
Reply with ONLY JSON: {"isSoilReport":boolean,"reportDate":string|null,"labName":string|null,"notes":string|null,"values":{"ph":{"value":number|null,"unit":string|null}, ...one entry per key}}`;

export const onRequestPost: PagesFunction<Env> = handle(async ({ request, env }) => {
  await rateLimit(env, request, "ai", 40, 600);
  const body = await readBody(request, SoilExtractBody, Math.ceil(maxUploadBytes(env) * 1.5) + 70_000);
  requireConsent(body.consent);
  requireAi(env);
  const parts: GeminiPart[] = [{ text: "Extract the soil test values from this report." }];
  if (body.kind === "text") {
    if (!body.text || body.text.trim().length < 10) throw new HttpError(422, "invalid_request", "text: the report text is empty.");
    parts.push({ text: `Report text:\n"""\n${body.text.slice(0, 60_000)}\n"""` });
  } else {
    if (!body.dataBase64) throw new HttpError(422, "invalid_request", "dataBase64: the file is missing.");
    let bytes: Uint8Array;
    try { bytes = Uint8Array.from(atob(body.dataBase64.replace(/\s/g, "")), (c) => c.charCodeAt(0)); } catch { throw new HttpError(422, "invalid_request", "dataBase64: not valid base64."); }
    if (bytes.length > maxUploadBytes(env)) throw new HttpError(413, "too_large", `The file is larger than ${Math.round(maxUploadBytes(env) / 1024 / 1024)} MB.`);
    const isPdf = bytes.length > 4 && String.fromCharCode(...bytes.slice(0, 4)) === "%PDF";
    const img = detectImageType(bytes);
    if (body.kind === "pdf" ? !isPdf : !img) throw new HttpError(415, "unsupported_media_type", body.kind === "pdf" ? "That file is not a PDF." : "Only JPEG, PNG or WebP images are accepted.");
    parts.push({ inlineData: { mimeType: body.kind === "pdf" ? "application/pdf" : (img as string), data: body.dataBase64.replace(/\s/g, "") } });
  }
  const extract = await generateStructured(env, { system: SYSTEM(body.lang), schema: SoilExtractSchema, parts });
  if (!extract.isSoilReport) throw new HttpError(422, "not_a_soil_report", "This does not look like a soil test report. Check the file, or enter the values by hand.");
  const values = extractToInput(extract);
  return json({ ok: true, values, found: Object.keys(values), notes: extract.notes ?? null, reportDate: extract.reportDate ?? null, labName: extract.labName ?? null, aiDisclosure: AI_DISCLOSURE, retained: false, reviewNotice: "AI can misread numbers. Check every value against your report before you use the analysis." });
});
export const onRequest: PagesFunction<Env> = async () => methodNotAllowed("POST");
