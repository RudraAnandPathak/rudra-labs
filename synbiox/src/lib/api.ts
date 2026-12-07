// Thin client for the SynBioX API (same origin). All secrets live server-side.
export class ApiClientError extends Error {
  constructor(public status: number, public code: string, message: string, public source?: string) {
    super(message);
  }
}

async function handle<T>(res: Response): Promise<T> {
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    /* non-JSON */
  }
  if (!res.ok) {
    const err = (body as { error?: { code?: string; message?: string; source?: string } } | null)?.error;
    if (res.status === 404 && !err) {
      throw new ApiClientError(404, "api_unreachable", "The SynBioX API is not reachable. If you are running `next dev`, start the full stack with `npm run build && npm run pages:dev`.");
    }
    throw new ApiClientError(res.status, err?.code ?? "error", err?.message ?? `Request failed (${res.status}).`, err?.source);
  }
  return body as T;
}

export function qs(params: Record<string, string | number | boolean | undefined | null>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== "" && v !== false) p.set(k, String(v));
  return p.toString();
}

export async function apiGet<T>(path: string, params: Record<string, string | number | boolean | undefined | null> = {}, signal?: AbortSignal): Promise<T> {
  const q = qs(params);
  try {
    return await handle<T>(await fetch(`/api/${path}${q ? `?${q}` : ""}`, { signal }));
  } catch (e) {
    if (e instanceof ApiClientError || (e instanceof DOMException && e.name === "AbortError")) throw e;
    throw new ApiClientError(0, "network", "Network error — check your connection and try again.");
  }
}

export async function apiPost<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T> {
  try {
    return await handle<T>(await fetch(`/api/${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal }));
  } catch (e) {
    if (e instanceof ApiClientError || (e instanceof DOMException && e.name === "AbortError")) throw e;
    throw new ApiClientError(0, "network", "Network error — check your connection and try again.");
  }
}

export async function apiUpload<T>(path: string, file: File): Promise<T> {
  const fd = new FormData();
  fd.append("file", file);
  try {
    return await handle<T>(await fetch(`/api/${path}`, { method: "POST", body: fd }));
  } catch (e) {
    if (e instanceof ApiClientError) throw e;
    throw new ApiClientError(0, "network", "Upload failed — check your connection and try again.");
  }
}

export async function apiDelete<T>(path: string, params: Record<string, string>): Promise<T> {
  return handle<T>(await fetch(`/api/${path}?${qs(params)}`, { method: "DELETE" }));
}
