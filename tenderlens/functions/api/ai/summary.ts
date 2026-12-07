import { z } from "zod";
import { handle, json, readBody, HttpError, methodNotAllowed } from "../../_lib/http";
import { workspace } from "../../_lib/auth";
import { getDoc, logActivity } from "../../_lib/store";
import { generateText, requireAi, requireConsent } from "../../_lib/ai";
import { geminiConfig } from "../../_lib/env";
import { SUMMARY_SYSTEM, summaryPrompt, validateSummary } from "../../../lib/core/ai";
import type { Analysis } from "../../../lib/core/types";
import { dailyLimit } from "../../_lib/limit";

const Body = z.object({ documentId: z.string().uuid(), consent: z.boolean() });

/** The summary is written from the already-extracted facts (not the raw document) and rejected if it contains a figure those facts do not. */
export const onRequestPost = handle(async ({ request, env }) => {
  requireAi(env);
  const body = await readBody(request, Body, 2000);
  requireConsent(body.consent);
  const c = await workspace(request, env);
  await dailyLimit(env, request, c.ws, "summary");
  const row = await getDoc(c, body.documentId);
  if (!row.analysis_json) throw new HttpError(409, "not_analysed", "Analyse this tender first.");
  const analysis = JSON.parse(row.analysis_json) as Analysis;
  const text = (await generateText(env, { system: SUMMARY_SYSTEM, prompt: summaryPrompt(analysis), maxOutputTokens: 700 })).trim();
  const check = validateSummary(text, analysis);
  if (!text || !check.ok) throw new HttpError(422, "summary_rejected", `The AI summary contained figures that are not in the tender (${check.unsupported.slice(0, 3).join(", ")}), so it was not used.`);
  await logActivity(c, "ai", `AI summary for ${row.title || row.name}`, row.id);
  return json({ ok: true, summary: { text, generatedAt: new Date().toISOString(), model: geminiConfig(env).model } });
});
export const onRequest = () => methodNotAllowed("POST");
