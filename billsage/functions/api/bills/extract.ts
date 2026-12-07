import { z } from "zod";
import type { Env } from "../../_lib/env";
import { aiConfigured, geminiConfig } from "../../_lib/env";
import { apiError, handle, HttpError, json, methodNotAllowed, readBody } from "../../_lib/http";
import { rateLimit } from "../../_lib/ratelimit";
import { generate, GeminiError, parseJsonReply } from "../../../lib/ai/gemini";
import { EXTRACTION_SYSTEM, extractionInstruction } from "../../../lib/extract/prompt";
import { heuristicExtract } from "../../../lib/extract/heuristic";
import { missingFields, normalizeAiBill } from "../../../lib/extract/normalize";
import { fillBlanks } from "../../../lib/extract/merge";
import { BillSchema, UTILITIES } from "../../../lib/schema";

export const BODY_LIMIT = 9_000_000;
const Image = z.object({ mimeType: z.enum(["image/png", "image/jpeg"]), data: z.string().min(100).max(3_000_000).regex(/^[A-Za-z0-9+/=]+$/, "must be base64") });
export const ExtractRequest = z.object({
  text: z.string().max(200_000).optional(),
  images: z.array(Image).max(5).optional(),
  utilityHint: z.enum(UTILITIES).optional(),
  consentAi: z.boolean().default(false),
});

/**
 * Turns document text (or page images) into a structured bill the user then reviews.
 * Text bills: AI reading, if configured and allowed, is checked against the text; rule-based reading fills gaps.
 * Scanned bills and photos need AI vision, so they require the key and the user's consent to send the image.
 */
export const onRequestPost: PagesFunction<Env> = handle(async ({ request, env }) => {
  const body = await readBody(request, ExtractRequest, BODY_LIMIT);
  await rateLimit(env, request, "extract", 40, 600);
  const text = body.text?.trim() ?? "";
  const images = body.images ?? [];
  if (text.length < 20 && images.length === 0) throw new HttpError(422, "no_content", "No readable text was found. Upload a scan or photo instead, or enter the values manually.");

  const warnings: string[] = [];
  const ai = aiConfigured(env);
  const wantAi = ai && body.consentAi;
  const textIsUsable = text.length >= 80;

  if (!textIsUsable && images.length === 0) throw new HttpError(422, "no_content", "Very little text was found in this file. Upload a scan or photo instead, or enter the values manually.");

  if (images.length > 0 && !textIsUsable) {
    if (!ai) return apiError("ai_not_configured", "Reading scans and photos needs AI, which is not set up on this server. Upload a text-based PDF, or enter the values manually.", 503);
    if (!body.consentAi) return apiError("consent_required", "Reading a scan or photo sends the image to Google's Gemini service. Confirm that you agree, or enter the values manually.", 400);
  }

  const heuristic = textIsUsable ? heuristicExtract(text, body.utilityHint) : null;

  if (wantAi) {
    await rateLimit(env, request, "ai-day", Number(env.AI_DAILY_LIMIT) || 300, 86_400);
    await rateLimit(env, request, "ai-burst", 12, 60);
    try {
      const parts = [{ text: extractionInstruction(body.utilityHint) }, ...(textIsUsable ? [{ text: `DOCUMENT TEXT:\n"""\n${text.slice(0, 60_000)}\n"""` }] : []), ...images.map((i) => ({ inlineData: { mimeType: i.mimeType, data: i.data } }))];
      const reply = await generate(geminiConfig(env), { system: EXTRACTION_SYSTEM, parts, json: true, maxOutputTokens: 4096 });
      const { bill, warnings: w } = normalizeAiBill(parseJsonReply(reply), { sourceText: textIsUsable ? text : null, utilityHint: body.utilityHint });
      warnings.push(...w);
      const merged = heuristic ? fillBlanks(bill, heuristic.bill) : bill;
      return json({ ok: true, method: textIsUsable ? "ai+rules" : "ai-vision", bill: merged, missing: missingFields(merged), warnings, aiUsed: true });
    } catch (e) {
      if (e instanceof HttpError) throw e;
      if (!heuristic) {
        const msg = e instanceof GeminiError && e.code === "timeout" ? "The AI service took too long. Try again, or enter the values manually." : "The AI service could not read this document. Try again, or enter the values manually.";
        return apiError("ai_failed", msg, 502);
      }
      warnings.push("AI reading was unavailable for this document, so the built-in reader was used. Check every field carefully.");
    }
  }

  if (!heuristic) throw new HttpError(422, "no_content", "This file needs AI reading and it was not available. Enter the values manually.");
  const bill = BillSchema.parse({ ...heuristic.bill, id: `bill-${Date.now().toString(36)}` });
  if (!ai) warnings.push("AI reading is not configured on this server. The built-in reader found what it could; check every field.");
  else if (!body.consentAi) warnings.push("AI reading was not used because you did not allow it. The built-in reader found what it could; check every field.");
  return json({ ok: true, method: "rules", bill, missing: missingFields(bill), warnings, aiUsed: false });
});

export const onRequest: PagesFunction<Env> = async () => methodNotAllowed("POST");
