import type { ZodType } from "zod";
import type { Env } from "./env";
import { aiConfigured, geminiConfig } from "./env";
import { HttpError } from "./http";
import { generate, GeminiError, parseJsonReply, type GeminiPart } from "../../lib/gemini";

export function requireConsent(consent: boolean) {
  if (consent !== true) throw new HttpError(400, "consent_required", "Confirm that you agree to send this text to Google's Gemini API.");
}
export function requireAi(env: Env) {
  if (!aiConfigured(env)) throw new HttpError(503, "ai_not_configured", "The AI service is not set up on this server yet.");
}

export function mapGeminiError(e: unknown): HttpError {
  if (e instanceof HttpError) return e;
  if (e instanceof GeminiError) {
    if (e.code === "timeout") return new HttpError(504, "ai_timeout", "The AI service took too long. Try again, or use the rules-based analysis.");
    if (e.code === "blocked") return new HttpError(422, "ai_declined", "The AI service declined this content.");
    if (e.code === "not_configured") return new HttpError(503, "ai_not_configured", "The AI service is not set up on this server yet.");
    return new HttpError(502, "ai_unavailable", "The AI service is not available right now. Try again later.");
  }
  return new HttpError(500, "internal_error", "Something went wrong on the server. Try again.");
}

/** Calls Gemini and validates the JSON reply with zod. One repair attempt if the reply does not fit. */
export async function generateStructured<T>(env: Env, req: { system: string; parts: GeminiPart[]; schema: ZodType<T>; maxOutputTokens?: number; timeoutMs?: number; fetchImpl?: typeof fetch }): Promise<T> {
  const cfg = geminiConfig(env, req.timeoutMs, req.fetchImpl);
  let lastIssue = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    const parts: GeminiPart[] = attempt === 0 ? req.parts : [...req.parts, { text: `Your previous reply did not match the required JSON format (${lastIssue}). Reply again with only valid JSON in the required format.` }];
    let text: string;
    try { text = await generate(cfg, { system: req.system, parts, json: true, temperature: 0.1, maxOutputTokens: req.maxOutputTokens ?? 6000 }); } catch (e) { throw mapGeminiError(e); }
    try {
      const parsed = req.schema.safeParse(parseJsonReply(text));
      if (parsed.success) return parsed.data;
      lastIssue = `${parsed.error.issues[0]?.path.join(".")}: ${parsed.error.issues[0]?.message}`;
    } catch (e) {
      if (e instanceof GeminiError && e.code === "bad_json") lastIssue = "not valid JSON"; else throw mapGeminiError(e);
    }
  }
  throw new HttpError(502, "ai_bad_output", "The AI service did not return a usable answer. Try again.");
}

export async function generateText(env: Env, req: { system: string; prompt: string; maxOutputTokens?: number; fetchImpl?: typeof fetch }): Promise<string> {
  try { return await generate(geminiConfig(env, 40_000, req.fetchImpl), { system: req.system, parts: [{ text: req.prompt }], temperature: 0.2, maxOutputTokens: req.maxOutputTokens ?? 700 }); } catch (e) { throw mapGeminiError(e); }
}
