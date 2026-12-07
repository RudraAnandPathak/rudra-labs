import { type AiProvider, type JsonRequest, type JsonResult, ProviderError, sleep } from './provider';

/**
 * Google Gemini via the public REST `generateContent` endpoint.
 * Request: POST /v1beta/models/{model}:generateContent, header x-goog-api-key; body systemInstruction, contents,
 * generationConfig.responseMimeType + responseSchema. On HTTP 400 it retries once in plain-JSON mode (no schema fields).
 * The default model is only a fallback; set GEMINI_MODEL. Google's models page lists current codes and deprecations.
 */
export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

export interface GeminiConfig { apiKey?: string; model?: string; timeoutMs?: number; retries?: number; fetchImpl?: typeof fetch }

export class GeminiProvider implements AiProvider {
  readonly name = 'gemini';
  private model: string; private timeoutMs: number; private retries: number; private f: typeof fetch;
  constructor(private cfg: GeminiConfig) {
    this.model = cfg.model?.trim() || DEFAULT_GEMINI_MODEL;
    this.timeoutMs = cfg.timeoutMs ?? 12_000;
    this.retries = cfg.retries ?? 2;
    this.f = cfg.fetchImpl ?? ((...a) => fetch(...a));
  }
  available() { return !!this.cfg.apiKey?.trim(); }

  /** Request body. systemInstruction is sent in BOTH modes. Structured mode adds responseMimeType + responseSchema. */
  body(req: JsonRequest, structured: boolean) {
    const generationConfig: Record<string, unknown> = { maxOutputTokens: req.maxOutputTokens };
    if (structured) { generationConfig.responseMimeType = 'application/json'; generationConfig.responseSchema = req.schema; }
    // Temperature is omitted on purpose: Google's docs say newer models ignore it and warn when it is sent.
    return {
      systemInstruction: { parts: [{ text: structured ? req.system : `${req.system}\n\nReturn ONLY a JSON object, no other text.` }] },
      contents: [{ role: 'user', parts: [{ text: req.user }] }],
      generationConfig,
    };
  }

  async generateJson(req: JsonRequest): Promise<JsonResult> {
    if (!this.available()) throw new ProviderError('unconfigured', this.name, 'GEMINI_API_KEY is not set');
    const deadline = Date.now() + (req.deadlineMs ?? 25_000);
    let structured = true;
    let lastErr: ProviderError | null = null;
    for (let attempt = 0; attempt <= this.retries; attempt++) {
      const remaining = deadline - Date.now();
      if (remaining < 500) break;
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), Math.min(this.timeoutMs, remaining));
      try {
        const res = await this.f(`${BASE}/${encodeURIComponent(this.model)}:generateContent`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-goog-api-key': this.cfg.apiKey!.trim() },
          body: JSON.stringify(this.body(req, structured)),
          signal: ctl.signal,
        });
        if (res.ok) return this.parse(await res.json());
        // Never include the response body or request in errors: it may echo prompts.
        if (res.status === 400 && structured) { structured = false; lastErr = new ProviderError('bad-request', this.name, 'schema format rejected; retrying plain'); continue; }
        if (res.status === 401 || res.status === 403) throw new ProviderError('auth', this.name, `HTTP ${res.status}`);
        if (res.status === 400 || res.status === 404) throw new ProviderError('bad-request', this.name, `HTTP ${res.status}`);
        lastErr = new ProviderError(res.status === 429 ? 'rate-limited' : 'unavailable', this.name, `HTTP ${res.status}`);
        const ra = Number(res.headers.get('retry-after'));
        await sleep(Math.min(Number.isFinite(ra) && ra > 0 ? ra * 1000 : 400 * 2 ** attempt + Math.random() * 200, 3000));
      } catch (e) {
        if (e instanceof ProviderError) { if (e.kind === 'auth' || e.kind === 'bad-request') throw e; lastErr = e; }
        else { lastErr = new ProviderError(ctl.signal.aborted ? 'timeout' : 'unavailable', this.name, ctl.signal.aborted ? 'timeout' : 'network error'); await sleep(300 * 2 ** attempt); }
      } finally { clearTimeout(timer); }
    }
    throw lastErr ?? new ProviderError('timeout', this.name, 'deadline exceeded');
  }

  private parse(j: unknown): JsonResult {
    const o = j as { candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[]; promptFeedback?: { blockReason?: string }; usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number } };
    if (o.promptFeedback?.blockReason) throw new ProviderError('blocked', this.name, 'prompt blocked');
    const c = o.candidates?.[0];
    const text = (c?.content?.parts ?? []).map((p) => p.text ?? '').join('').trim();
    if (!text) throw new ProviderError(c?.finishReason === 'SAFETY' ? 'blocked' : 'empty', this.name, 'no text in response');
    return { text, provider: this.name, model: this.model, inputTokens: o.usageMetadata?.promptTokenCount, outputTokens: o.usageMetadata?.candidatesTokenCount };
  }
}
