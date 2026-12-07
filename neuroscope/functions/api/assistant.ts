import { clientKey, errorResponse, json, rateLimit, type Env } from "../../server/http";
import { answer, DEFAULT_MODEL, geminiRunner } from "../../server/assistant";
import { LIMITS, ValidationError, parseAssistantRequest } from "../../src/lib/shared/validation";

/** The browser retrieves evidence from the static index and posts it here; this Function only calls the model and checks the result. */
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  try {
    if (!(request.headers.get("content-type") ?? "").includes("application/json")) throw new ValidationError("Send JSON: { question, evidence }.");
    const raw = await request.text();
    if (raw.length > LIMITS.body) return json({ error: "Request too large." }, 413);
    if (!rateLimit(`ai:${clientKey(request)}`, 8, 5)) return json({ error: "Too many questions in a short time. Please wait a minute." }, 429, { "retry-after": "60" });
    let body: unknown; try { body = JSON.parse(raw); } catch { throw new ValidationError("Invalid JSON body."); }
    const req = parseAssistantRequest(body);
    return json(await answer(req, env.GEMINI_API_KEY ? geminiRunner(env.GEMINI_API_KEY) : undefined, env.GEMINI_MODEL || DEFAULT_MODEL));
  } catch (e) { return errorResponse(e); }
};
export const onRequestGet: PagesFunction<Env> = async () => json({ error: "Use POST with { question, evidence }." }, 405, { allow: "POST" });
