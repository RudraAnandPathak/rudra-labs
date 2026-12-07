import { z } from "zod";
import { handle, json, readBody, methodNotAllowed } from "../../_lib/http";
import { workspace } from "../../_lib/auth";
import { getDoc, loadPages, logActivity } from "../../_lib/store";
import { generateStructured, requireAi, requireConsent } from "../../_lib/ai";
import { geminiConfig } from "../../_lib/env";
import { AiExtraction, EXTRACTION_SYSTEM, extractionPrompt, verifyExtraction } from "../../../lib/core/ai";
import { dailyLimit } from "../../_lib/limit";

const Body = z.object({ documentId: z.string().uuid(), consent: z.boolean() });

/** Sends the tender text to Gemini, then drops every value whose quote, number or date is not in the document. The browser merges what survives. */
export const onRequestPost = handle(async ({ request, env }) => {
  requireAi(env);
  const body = await readBody(request, Body, 2000);
  requireConsent(body.consent);
  const c = await workspace(request, env);
  await dailyLimit(env, request, c.ws, "extract");
  const row = await getDoc(c, body.documentId);
  const pages = await loadPages(c, row);
  const p = extractionPrompt(pages);
  const ai = await generateStructured(env, { system: EXTRACTION_SYSTEM, parts: [{ text: p.text }], schema: AiExtraction, maxOutputTokens: 8000, timeoutMs: 55_000 });
  const { extraction, discarded } = verifyExtraction(ai, pages);
  await logActivity(c, "ai", `AI extraction for ${row.title || row.name}`, row.id);
  return json({ ok: true, extraction, discarded, truncated: p.truncated, model: geminiConfig(env).model });
});
export const onRequest = () => methodNotAllowed("POST");
