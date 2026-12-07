/** Provider-neutral contract. Modules ask for JSON matching a schema; they never know which model answered. */
export interface JsonRequest {
  system: string;
  user: string;
  /** Gemini-style JSON schema subset (type, properties, required, items, enum). */
  schema: Record<string, unknown>;
  maxOutputTokens: number;
  /** Overall deadline for this call, including retries. */
  deadlineMs?: number;
}
export interface JsonResult { text: string; provider: string; model: string; inputTokens?: number; outputTokens?: number }

export type FailureKind = 'unconfigured' | 'auth' | 'rate-limited' | 'unavailable' | 'timeout' | 'bad-request' | 'empty' | 'blocked';
export class ProviderError extends Error {
  constructor(public kind: FailureKind, public provider: string, message: string) { super(message); this.name = 'ProviderError'; }
}

export interface AiProvider {
  readonly name: string;
  /** False when the provider has no credentials/binding, so the router skips it without a call. */
  available(): boolean;
  generateJson(req: JsonRequest): Promise<JsonResult>;
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
