import { buildContext, groundingFor, recordsAnswer, selectDocs, type Grounding, type SourceRef } from "../../functions/api/_lib/counselor";
import type { DataIndex } from "../lib/dataset";

export interface CounselorReply { answer: string; mode: "gemini" | "gemini_open" | "records"; notice: string | null; sources: SourceRef[]; grounding?: Grounding; matchedRecords: string[]; model?: string; offline?: boolean }
export class CounselorError extends Error { constructor(message: string, public retryAfterSec?: number) { super(message); } }

/** Ask the Pages Function. If the service cannot be reached at all, answer from the dataset already loaded in the browser (records only, clearly labelled). */
export type CounselorScope = "records" | "open";
export async function askCounselor(ix: DataIndex, question: string, history: { role: "user" | "assistant"; text: string }[], fetcher: typeof fetch = fetch, timeoutMs = 30000, scope: CounselorScope = "records"): Promise<CounselorReply> {
  const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetcher("/api/counselor", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ question, history: history.slice(-6), scope }), signal: ctrl.signal });
    const body = (await r.json().catch(() => null)) as any;
    if (r.status === 429) throw new CounselorError(body?.error?.message ?? "Too many questions. Wait a moment and try again.", Number(r.headers.get("retry-after")) || undefined);
    if (r.status === 400 || r.status === 413 || r.status === 415) throw new CounselorError(body?.error?.message ?? "That question could not be sent.");
    if (!r.ok || !body?.answer) return localFallback(ix, question, history, `The counselor service returned an error (HTTP ${r.status}).`);
    return body as CounselorReply;
  } catch (e) {
    if (e instanceof CounselorError) throw e;
    return localFallback(ix, question, history, (e as Error).name === "AbortError" ? "The counselor service took too long to respond." : "The counselor service could not be reached.");
  } finally { clearTimeout(timer); }
}
function localFallback(ix: DataIndex, question: string, history: { role: string; text: string }[], why: string): CounselorReply {
  const docs = selectDocs(ix, question, history.filter((h) => h.role === "user").map((h) => h.text)); const ctx = buildContext(ix, docs); const r = recordsAnswer(ctx, ix, question);
  return { answer: r.answer, mode: "records", offline: true, notice: `${why} The AI is unavailable, so this answer comes straight from the records loaded in your browser.`, sources: ctx.sources.filter((s) => r.used.includes(s.ref)), grounding: groundingFor(ctx, r.used, r.answer), matchedRecords: docs.map((d) => d.title) };
}
export interface Health { ok: boolean; ai: { configured: boolean; provider: string; model: string | null } }
export async function fetchHealth(fetcher: typeof fetch = fetch): Promise<Health | null> {
  try { const r = await fetcher("/api/health"); if (!r.ok) return null; const j = (await r.json()) as any; return typeof j?.ai?.configured === "boolean" ? j : null; } catch { return null; }
}
