/** Google Gemini API text generation for the research assistant (server side only).
 *  REST `models/{model}:generateContent`; the key travels in the `x-goog-api-key` header,
 *  never in a URL, a log line, an error message or a response sent to the browser. */
import type { FetchLike } from "./http";

export const GEMINI_DEFAULT_MODEL = "gemini-3.5-flash-lite";
export const GEMINI_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";

export class ProviderError extends Error {
  constructor(message: string) { super(message); this.name = "ProviderError"; }
}

interface GeminiPart { text?: string; thought?: boolean }
interface GeminiResponse {
  candidates?: { content?: { parts?: GeminiPart[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
  error?: { code?: number; status?: string; message?: string };
}

/** Model ids look like `gemini-3.5-flash-lite`; anything else is rejected so the variable cannot alter the URL path. */
export function safeModelId(model: string): string {
  if (!/^[a-z0-9][a-z0-9.\-]{1,63}$/i.test(model)) throw new ProviderError("GEMINI_MODEL is not a valid model id.");
  return model;
}

/** Plain-language reason for an HTTP failure. Google's own error text is not forwarded, so nothing upstream can leak into the page. */
export function describeHttpError(status: number, body: GeminiResponse | undefined): string {
  if (status === 400 && /api[ _]?key/i.test(body?.error?.message ?? "")) return "HTTP 400: the Gemini API key was rejected";
  if (status === 400) return "HTTP 400: Gemini rejected the request";
  if (status === 401 || status === 403) return `HTTP ${status}: the Gemini API key is not allowed to use this model`;
  if (status === 404) return "HTTP 404: the Gemini model was not found (check GEMINI_MODEL)";
  if (status === 429) return "HTTP 429: Gemini quota or rate limit reached";
  if (status >= 500) return `HTTP ${status}: Gemini service error`;
  return `HTTP ${status} from Gemini`;
}

/** Join the visible text parts of the first candidate, skipping any parts marked as model thoughts. */
export function geminiText(body: GeminiResponse): string {
  if (body.promptFeedback?.blockReason) throw new ProviderError(`Gemini blocked the prompt (${body.promptFeedback.blockReason})`);
  const c = body.candidates?.[0];
  if (!c) throw new ProviderError("Gemini returned no candidates");
  const text = (c.content?.parts ?? []).filter(p => !p.thought).map(p => p.text ?? "").join("").trim();
  if (!text) throw new ProviderError(`Gemini returned an empty answer${c.finishReason ? ` (finish reason ${c.finishReason})` : ""}`);
  if (c.finishReason === "MAX_TOKENS") throw new ProviderError("Gemini answer was cut off (finish reason MAX_TOKENS)");
  return text;
}

export interface GeminiOptions { apiKey: string; model?: string; fetcher?: FetchLike; timeoutMs?: number; maxOutputTokens?: number; json?: boolean; temperature?: number }

export async function geminiGenerate(system: string, user: string, opts: GeminiOptions): Promise<string> {
  const model = safeModelId(opts.model || GEMINI_DEFAULT_MODEL);
  const fetcher = opts.fetcher ?? (fetch as FetchLike);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 20000);
  let r: Response;
  try {
    r = await fetcher(`${GEMINI_ENDPOINT}/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      signal: ctrl.signal,
      headers: { "content-type": "application/json", "x-goog-api-key": opts.apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: user }] }],
        // maxOutputTokens also covers any thinking tokens, so leave headroom above the ~230-word answer.
        generationConfig: { temperature: opts.temperature ?? 0.2, maxOutputTokens: opts.maxOutputTokens ?? 1200, ...(opts.json ? { responseMimeType: "application/json" } : {}) },
      }),
    });
  } catch (e) {
    throw new ProviderError((e as Error).name === "AbortError" ? `Gemini did not respond within ${(opts.timeoutMs ?? 20000) / 1000} s` : "Gemini could not be reached");
  } finally { clearTimeout(timer); }
  const body = await r.json().catch(() => undefined) as GeminiResponse | undefined;
  if (!r.ok) throw new ProviderError(describeHttpError(r.status, body));
  if (!body) throw new ProviderError("Gemini returned a response that was not JSON");
  return geminiText(body);
}
