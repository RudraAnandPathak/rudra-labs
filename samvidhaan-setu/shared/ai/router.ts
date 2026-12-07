import { type AiProvider, type JsonRequest, type JsonResult, ProviderError } from './provider';
import { GeminiProvider } from './gemini';
import { type AiBinding, WorkersAiProvider } from './workers-ai';

export interface AiEnv { GEMINI_API_KEY?: string; GEMINI_MODEL?: string; AI?: AiBinding; AI_MODEL?: string; AI_PROVIDER_ORDER?: string }

/** Tries providers in order. Skips unconfigured ones, and briefly skips one that just failed auth. */
export class AiRouter {
  private cool = new Map<string, number>();
  constructor(private providers: AiProvider[], private onEvent?: (e: { provider: string; ok: boolean; kind?: string }) => void) {}
  get configured() { return this.providers.some((p) => p.available()); }
  async generateJson(req: JsonRequest): Promise<JsonResult & { tried: string[] }> {
    const tried: string[] = [];
    let last: unknown = null;
    for (const p of this.providers) {
      if (!p.available() || (this.cool.get(p.name) ?? 0) > Date.now()) continue;
      tried.push(p.name);
      try {
        const r = await p.generateJson(req);
        this.onEvent?.({ provider: p.name, ok: true });
        return { ...r, tried };
      } catch (e) {
        last = e;
        const kind = e instanceof ProviderError ? e.kind : 'unavailable';
        this.onEvent?.({ provider: p.name, ok: false, kind });
        if (kind === 'auth' || kind === 'rate-limited') this.cool.set(p.name, Date.now() + 60_000);
      }
    }
    throw Object.assign(last instanceof Error ? last : new ProviderError('unconfigured', 'router', 'no AI provider available'), { tried });
  }
}

export function buildRouter(env: AiEnv, fetchImpl?: typeof fetch, onEvent?: ConstructorParameters<typeof AiRouter>[1]): AiRouter {
  const all: Record<string, AiProvider> = {
    gemini: new GeminiProvider({ apiKey: env.GEMINI_API_KEY, model: env.GEMINI_MODEL, fetchImpl }),
    'workers-ai': new WorkersAiProvider(env.AI, env.AI_MODEL),
  };
  const order = (env.AI_PROVIDER_ORDER || 'gemini,workers-ai').split(',').map((s) => s.trim()).filter((s) => all[s]);
  return new AiRouter((order.length ? order : ['gemini', 'workers-ai']).map((n) => all[n]), onEvent);
}
