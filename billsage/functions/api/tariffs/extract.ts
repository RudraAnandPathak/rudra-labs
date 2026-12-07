import { z } from "zod";
import type { Env } from "../../_lib/env";
import { aiConfigured, geminiConfig } from "../../_lib/env";
import { apiError, handle, HttpError, json, methodNotAllowed, readBody } from "../../_lib/http";
import { rateLimit } from "../../_lib/ratelimit";
import { generate, GeminiError, parseJsonReply } from "../../../lib/ai/gemini";
import { TARIFF_SHAPE, TARIFF_SYSTEM } from "../../../lib/extract/prompt";
import { normalizeTariff } from "../../../lib/extract/tariffNormalize";

const Req = z.object({ text: z.string().min(40).max(120_000), consentAi: z.boolean() });

/** Reads slabs and charges from the text of a tariff order the user supplies. The result is a draft for review. */
export const onRequestPost: PagesFunction<Env> = handle(async ({ request, env }) => {
  const body = await readBody(request, Req, 400_000);
  if (!aiConfigured(env)) return apiError("ai_not_configured", "Importing a tariff from a document needs AI, which is not set up on this server. Enter the slabs by hand instead.", 503);
  if (!body.consentAi) return apiError("consent_required", "Importing sends the document text to Google's Gemini service. Confirm that you agree, or enter the slabs by hand.", 400);
  await rateLimit(env, request, "ai-day", Number(env.AI_DAILY_LIMIT) || 300, 86_400);
  await rateLimit(env, request, "ai-burst", 12, 60);
  try {
    const reply = await generate(geminiConfig(env), { system: TARIFF_SYSTEM, json: true, maxOutputTokens: 3000, parts: [{ text: `Extract the tariff into this JSON shape.\n\n${TARIFF_SHAPE}` }, { text: `DOCUMENT TEXT:\n"""\n${body.text.slice(0, 60_000)}\n"""` }] });
    const result = normalizeTariff(parseJsonReply(reply), body.text);
    return json({ ok: true, ...result, needsReview: true });
  } catch (e) {
    if (e instanceof HttpError) throw e;
    return apiError("ai_failed", e instanceof GeminiError && e.code === "timeout" ? "The AI service took too long. Try again." : "The AI service could not read this document. Enter the slabs by hand instead.", 502);
  }
});
export const onRequest: PagesFunction<Env> = async () => methodNotAllowed("POST");
