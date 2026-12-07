/**
 * Minimal Gemini REST client. Server-side only: the API key never reaches the browser.
 * Uses generateContent with x-goog-api-key. JSON mode is requested with responseMimeType; the
 * result is always validated by the caller (zod), never trusted as-is.
 */
export type GeminiPart = { text: string } | { inlineData: { mimeType: string; data: string } };

export class GeminiError extends Error {
  constructor(
    public code: "not_configured" | "timeout" | "http_error" | "blocked" | "empty" | "bad_json",
    message: string,
    public status?: number,
  ) {
    super(message);
  }
}

export interface GeminiConfig {
  apiKey?: string;
  model: string;
  fetchImpl?: typeof fetch;
  baseUrl?: string;
  timeoutMs?: number;
}

export interface GenerateRequest {
  system: string;
  parts: GeminiPart[];
  json?: boolean;
  temperature?: number;
  maxOutputTokens?: number;
}

const DEFAULT_BASE = "https://generativelanguage.googleapis.com/v1beta";

export async function generate(cfg: GeminiConfig, req: GenerateRequest): Promise<string> {
  if (!cfg.apiKey) throw new GeminiError("not_configured", "GEMINI_API_KEY is not set");
  const f = cfg.fetchImpl ?? fetch;
  const url = `${cfg.baseUrl ?? DEFAULT_BASE}/models/${encodeURIComponent(cfg.model)}:generateContent`;

  const body = (withJsonMode: boolean) =>
    JSON.stringify({
      systemInstruction: { parts: [{ text: req.system }] },
      contents: [{ role: "user", parts: req.parts }],
      generationConfig: {
        temperature: req.temperature ?? 0,
        maxOutputTokens: req.maxOutputTokens ?? 4096,
        ...(withJsonMode && req.json ? { responseMimeType: "application/json" } : {}),
      },
    });

  const attempt = async (withJsonMode: boolean) => {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), cfg.timeoutMs ?? 25_000);
    try {
      return await f(url, { method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": cfg.apiKey as string }, body: body(withJsonMode), signal: ctl.signal });
    } catch (e) {
      if ((e as Error).name === "AbortError") throw new GeminiError("timeout", "The AI service took too long to respond");
      throw new GeminiError("http_error", "Could not reach the AI service");
    } finally {
      clearTimeout(timer);
    }
  };

  let res = await attempt(true);
  // Some models reject JSON mode; retry once in plain mode. The caller still validates the output.
  if (res.status === 400 && req.json) res = await attempt(false);
  if (!res.ok) throw new GeminiError("http_error", `AI service returned ${res.status}`, res.status);

  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[];
    promptFeedback?: { blockReason?: string };
  };
  if (data.promptFeedback?.blockReason) throw new GeminiError("blocked", "The AI service declined this content");
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("").trim();
  if (!text) throw new GeminiError("empty", "The AI service returned no content");
  return text;
}

/** Pulls a JSON value out of a model reply, tolerating code fences and surrounding prose. */
export function parseJsonReply(text: string): unknown {
  let t = text.trim();
  const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) t = fence[1].trim();
  const first = Math.min(...["{", "["].map((c) => (t.indexOf(c) === -1 ? Infinity : t.indexOf(c))));
  const last = Math.max(t.lastIndexOf("}"), t.lastIndexOf("]"));
  if (!Number.isFinite(first) || last <= first) throw new GeminiError("bad_json", "The AI reply was not valid JSON");
  try {
    return JSON.parse(t.slice(first, last + 1));
  } catch {
    throw new GeminiError("bad_json", "The AI reply was not valid JSON");
  }
}
