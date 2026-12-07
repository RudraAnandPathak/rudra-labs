import { z } from "zod";
import type { Env } from "../../_lib/env";
import { aiConfigured, geminiConfig } from "../../_lib/env";
import { apiError, handle, HttpError, json, methodNotAllowed, readBody } from "../../_lib/http";
import { rateLimit } from "../../_lib/ratelimit";
import { generate, GeminiError } from "../../../lib/ai/gemini";
import { ASSISTANT_SYSTEM, buildAssistantContext } from "../../../lib/ai/context";
import { BillSchema, HistoryPointSchema, TariffSchema } from "../../../lib/schema";

const Req = z.object({
  message: z.string().trim().min(1).max(1500),
  history: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(3000) })).max(10).default([]),
  context: z.object({ bill: BillSchema.nullish(), history: z.array(HistoryPointSchema).max(500).optional(), tariff: TariffSchema.nullish() }).default({}),
  consentAi: z.boolean(),
});

/**
 * Explains the user's results in plain language. The context is rebuilt here from the structured data, the
 * numbers come from the calculation engine, and the model is told not to change them.
 */
export const onRequestPost: PagesFunction<Env> = handle(async ({ request, env }) => {
  const body = await readBody(request, Req, 700_000);
  if (!aiConfigured(env)) return apiError("ai_not_configured", "The AI assistant is not set up on this server. The checks, charts and glossary still work without it.", 503);
  if (!body.consentAi) return apiError("consent_required", "Your question and a summary of your bill are sent to Google's Gemini service. Confirm that you agree to use the assistant.", 400);
  await rateLimit(env, request, "ai-day", Number(env.AI_DAILY_LIMIT) || 300, 86_400);
  await rateLimit(env, request, "ai-burst", 12, 60);
  const context = buildAssistantContext({ bill: body.context.bill, history: body.context.history, tariff: body.context.tariff });
  const convo = body.history.slice(-6).map((m) => `${m.role === "user" ? "Person" : "Assistant"}: ${m.content}`).join("\n");
  try {
    const reply = await generate(geminiConfig(env), { system: ASSISTANT_SYSTEM, temperature: 0.2, maxOutputTokens: 900, parts: [{ text: `CONTEXT\n${context}` }, ...(convo ? [{ text: `EARLIER MESSAGES\n${convo}` }] : []), { text: `QUESTION\n${body.message}` }] });
    return json({ ok: true, reply, grounded: Boolean(body.context.bill), note: "Figures come from BillSage's calculations. The assistant explains them and can be wrong, so check anything important with your provider." });
  } catch (e) {
    if (e instanceof HttpError) throw e;
    return apiError("ai_failed", e instanceof GeminiError && e.code === "timeout" ? "The assistant took too long. Try again." : "The assistant could not answer right now. Try again in a moment.", 502);
  }
});
export const onRequest: PagesFunction<Env> = async () => methodNotAllowed("POST");
