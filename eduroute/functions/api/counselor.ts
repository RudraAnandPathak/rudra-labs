import { z } from "zod";
import { buildContext, buildOpenPrompt, buildUserPrompt, groundingFor, OPEN_SYSTEM_PROMPT, recordsAnswer, selectDocs, SYSTEM_PROMPT, validateAnswer, validateOpenAnswer } from "./_lib/counselor";
import { geminiGenerate, GEMINI_DEFAULT_MODEL, ProviderError } from "./_lib/gemini";
import { fail, handle, HttpError, json, readJson, type Env, type FetchLike } from "./_lib/http";
import { rateLimit } from "./_lib/rateLimit";
import { getIndex } from "./_lib/store";

const bodySchema = z.object({
  question: z.string().trim().min(2, "Ask a question of at least two characters.").max(800, "Keep the question under 800 characters."),
  /** "records" (default): answer only from EduRoute's records. "open": also allow Gemini's general knowledge, labelled as such. */
  scope: z.enum(["records", "open"]).default("records"),
  history: z.array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().max(1500) })).max(8).default([]),
});
export interface CounselorDeps { fetcher?: FetchLike; now?: number }
export async function answerQuestion(env: Env, request: Request, deps: CounselorDeps = {}): Promise<Response> {
  const rl = await rateLimit(env.DB, request, 12, 60, deps.now);
  if (!rl.allowed) return fail(429, "rate_limited", `Too many questions. Try again in ${rl.retryAfterSec} seconds.`, { "retry-after": String(rl.retryAfterSec) });
  const parsed = bodySchema.safeParse(await readJson(request));
  if (!parsed.success) throw new HttpError(400, "invalid_request", parsed.error.issues[0]?.message ?? "The request is not valid.");
  const { question, history, scope } = parsed.data;
  const ix = await getIndex(env.DB);
  const docs = selectDocs(ix, question, history.filter((h) => h.role === "user").map((h) => h.text));
  const ctx = buildContext(ix, docs);
  const fallback = (notice: string | null) => {
    const r = recordsAnswer(ctx, ix, question);
    return json({ answer: r.answer, mode: "records", notice, sources: ctx.sources.filter((s) => r.used.includes(s.ref)), grounding: groundingFor(ctx, r.used, r.answer), matchedRecords: docs.map((d) => d.title) });
  };
  if (!docs.length && scope === "records") return fallback(null);
  if (!env.GEMINI_API_KEY) return fallback("The AI counselor is not configured on this deployment, so you are seeing the matching records instead.");
  try {
    const model = env.GEMINI_MODEL || GEMINI_DEFAULT_MODEL;
    if (scope === "open") {
      const raw = await geminiGenerate(OPEN_SYSTEM_PROMPT, buildOpenPrompt(ctx, history, question), { apiKey: env.GEMINI_API_KEY, model, fetcher: deps.fetcher, maxOutputTokens: 1800 });
      const v = validateOpenAnswer(raw, ctx, question);
      if (!v.ok) return fallback(`${v.reason} EduRoute is showing the matching records instead.`);
      return json({ answer: v.answer, mode: v.general ? "gemini_open" : "gemini", notice: null, model, sources: ctx.sources.filter((s) => v.used.includes(s.ref)), grounding: groundingFor(ctx, v.used, v.answer), matchedRecords: docs.map((d) => d.title) });
    }
    const raw = await geminiGenerate(SYSTEM_PROMPT, buildUserPrompt(ctx, history, question), { apiKey: env.GEMINI_API_KEY, model, fetcher: deps.fetcher });
    const v = validateAnswer(raw, ctx, question);
    if (!v.ok) return fallback(`${v.reason} EduRoute is showing the matching records instead.`);
    return json({ answer: v.answer, mode: "gemini", notice: null, model, sources: ctx.sources.filter((s) => v.used.includes(s.ref)), grounding: groundingFor(ctx, v.used, v.answer), matchedRecords: docs.map((d) => d.title) });
  } catch (e) {
    const why = e instanceof ProviderError ? e.message : "The AI service failed";
    return fallback(`${why}. EduRoute is showing the matching records instead.`);
  }
}
export const onRequestPost = handle(({ request, env }) => answerQuestion(env, request));
export const onRequest = handle(async ({ request }) => request.method === "POST" ? fail(500, "internal", "Unreachable") : fail(405, "method_not_allowed", "Use POST.", { allow: "POST" }));
