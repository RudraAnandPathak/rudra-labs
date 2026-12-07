import { HttpError } from "./http";

/** Fetches JSON from a public service with a timeout and a size limit. Failures become honest, typed errors. */
export async function fetchJson(url: string, opts: { timeoutMs?: number; maxBytes?: number; errorCode: string; errorMessage: string; fetchImpl?: typeof fetch; headers?: Record<string, string> }): Promise<unknown> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), opts.timeoutMs ?? 10_000);
  try {
    const res = await (opts.fetchImpl ?? fetch)(url, { signal: ctl.signal, headers: { accept: "application/json", ...opts.headers } });
    if (!res.ok) throw new HttpError(502, opts.errorCode, `${opts.errorMessage} (the service answered ${res.status}).`);
    const text = await res.text();
    if (text.length > (opts.maxBytes ?? 4_000_000)) throw new HttpError(502, opts.errorCode, `${opts.errorMessage} (the answer was too large).`);
    try { return JSON.parse(text); } catch { throw new HttpError(502, opts.errorCode, `${opts.errorMessage} (the answer was not valid JSON).`); }
  } catch (e) {
    if (e instanceof HttpError) throw e;
    if ((e as Error).name === "AbortError") throw new HttpError(504, opts.errorCode, `${opts.errorMessage} (timed out).`);
    throw new HttpError(502, opts.errorCode, `${opts.errorMessage}.`);
  } finally {
    clearTimeout(timer);
  }
}
