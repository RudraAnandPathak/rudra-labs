import { z } from "zod";
import { handle, json, readBody, methodNotAllowed } from "../../_lib/http";
import { workspace } from "../../_lib/auth";
import { getDoc, loadPages } from "../../_lib/store";
import { generateStructured, requireAi, requireConsent } from "../../_lib/ai";
import { geminiConfig } from "../../_lib/env";
import { AiAnswer, ASK_SYSTEM, askPrompt, NOT_FOUND, validateAnswer, type AskExcerpt } from "../../../lib/core/ai";
import { buildChunks, relevant, search } from "../../../lib/core/retrieval";
import { dailyLimit } from "../../_lib/limit";

const Body = z.object({ documentId: z.string().uuid(), question: z.string().trim().min(3).max(500), consent: z.boolean(),
  history: z.array(z.object({ q: z.string().max(500), a: z.string().max(1500) })).max(3).default([]) });

/**
 * Retrieval first: the closest passages are picked from the stored text with BM25. If none is relevant the answer is "not in the document"
 * and Gemini is not called at all. Otherwise Gemini sees only those passages, and its answer is rejected unless it cites a real passage
 * and every figure in it appears in the cited text.
 */
export const onRequestPost = handle(async ({ request, env }) => {
  requireAi(env);
  const body = await readBody(request, Body, 12_000);
  requireConsent(body.consent);
  const c = await workspace(request, env);
  await dailyLimit(env, request, c.ws, "ask");
  const row = await getDoc(c, body.documentId);
  const pages = await loadPages(c, row);
  const hits = relevant(search(buildChunks(pages), body.question, 6), body.question);
  if (!hits.length) return json({ ok: true, answer: { answerable: false, mode: "none", text: NOT_FOUND, points: [], citations: [] }, model: null });
  const ex: AskExcerpt[] = hits.map((h, i) => ({ id: `c${i + 1}`, page: h.chunk.page, section: h.chunk.section, text: h.chunk.text }));
  const reply = await generateStructured(env, { system: ASK_SYSTEM, parts: [{ text: askPrompt(body.question, ex, body.history) }], schema: AiAnswer, maxOutputTokens: 900, timeoutMs: 30_000 });
  return json({ ok: true, answer: validateAnswer(reply, ex), model: geminiConfig(env).model });
});
export const onRequest = () => methodNotAllowed("POST");
