/** Browser client for /api/explain. Falls back to the template explanation when the endpoint is unavailable. */
import type { Explanation, Lang } from "./shared/student";

export interface ExplainResult { explanation: Explanation; source: "ai" | "template" }
export type ExplainRequest = { kind: "series"; id: string } | { kind: "apod"; date?: string };

const memo = new Map<string, Promise<ExplainResult>>();

export function explain(req: ExplainRequest, lang: Lang, fallback: () => Explanation | null): Promise<ExplainResult> {
  const key = `${JSON.stringify(req)}:${lang}`;
  const hit = memo.get(key);
  if (hit) return hit;
  const p = (async (): Promise<ExplainResult> => {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 30000);
      const r = await fetch("/api/explain", { method: "POST", signal: ctrl.signal, headers: { "content-type": "application/json" }, body: JSON.stringify({ ...req, lang }) });
      clearTimeout(timer);
      const body = await r.json().catch(() => null) as ExplainResult | null;
      if (r.ok && body?.explanation?.what) return body;
    } catch { /* fall through to the template */ }
    const fb = fallback();
    if (!fb) throw new Error(lang === "hi" ? "अभी व्याख्या उपलब्ध नहीं है।" : "The explanation is not available right now.");
    return { explanation: fb, source: "template" };
  })();
  memo.set(key, p);
  p.catch(() => memo.delete(key));
  return p;
}
