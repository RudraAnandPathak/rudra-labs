import { type AiProvider, type JsonRequest, type JsonResult, ProviderError } from './provider';

export interface AiBinding { run(model: string, input: Record<string, unknown>): Promise<unknown> }
export const DEFAULT_WORKERS_MODEL = '@cf/google/gemma-4-26b-a4b-it';

/** Cloudflare Workers AI (binding `AI`). Secondary provider. JSON is requested through the prompt and validated by the caller. */
export class WorkersAiProvider implements AiProvider {
  readonly name = 'workers-ai';
  private model: string;
  constructor(private ai: AiBinding | null | undefined, model?: string, private timeoutMs = 20_000) { this.model = model?.trim() || DEFAULT_WORKERS_MODEL; }
  available() { return !!this.ai; }
  async generateJson(req: JsonRequest): Promise<JsonResult> {
    if (!this.ai) throw new ProviderError('unconfigured', this.name, 'AI binding missing');
    const messages = [{ role: 'system', content: `${req.system}\nReply with ONLY a JSON object.` }, { role: 'user', content: req.user }];
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const out = await Promise.race([
        this.ai.run(this.model, { messages, max_tokens: req.maxOutputTokens, temperature: 0.1 }),
        new Promise<never>((_, rej) => { timer = setTimeout(() => rej(new ProviderError('timeout', this.name, 'timeout')), Math.min(this.timeoutMs, req.deadlineMs ?? this.timeoutMs)); }),
      ]);
      const o = out as { response?: unknown; choices?: { message?: { content?: string } }[] } | null;
      const text = typeof o?.response === 'string' ? o.response : o?.response ? JSON.stringify(o.response) : o?.choices?.[0]?.message?.content ?? '';
      if (!text.trim()) throw new ProviderError('empty', this.name, 'empty response');
      return { text, provider: this.name, model: this.model };
    } catch (e) {
      if (e instanceof ProviderError) throw e;
      throw new ProviderError('unavailable', this.name, 'Workers AI call failed');
    } finally { if (timer) clearTimeout(timer); }
  }
}
