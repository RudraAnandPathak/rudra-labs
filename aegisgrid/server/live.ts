/** Normalisers for the cached live-API proxies (pure, unit-tested). */
import { UpstreamError } from "./http";

export interface WbRow { indicator?: { id?: string; value?: string }; countryiso3code?: string; country?: { value?: string }; date?: string; value?: number | null }
export interface LiveIndicator { code: string; title: string | null; source: string; retrieved_at: string; upstream_last_updated: string | null; countries: Record<string, string>; data: Record<string, [number, number][]> }

export function normaliseWbIndicator(code: string, body: unknown, now = new Date()): LiveIndicator {
  if (!Array.isArray(body)) throw new UpstreamError("World Bank API returned an unexpected format.", "worldbank");
  const [meta, rows] = body as [{ message?: { value?: string }[]; lastupdated?: string } | undefined, WbRow[] | null | undefined];
  if (meta?.message?.length) throw new UpstreamError(`World Bank API: ${meta.message[0]?.value ?? "invalid request"}.`, "worldbank");
  const data: Record<string, [number, number][]> = {}, names: Record<string, string> = {};
  let title: string | null = null;
  for (const r of rows ?? []) {
    const iso = r.countryiso3code, y = Number(r.date), v = r.value;
    title ??= r.indicator?.value ?? null;
    if (!iso || !/^[A-Z]{3}$/.test(iso) || !Number.isFinite(y) || typeof v !== "number" || !Number.isFinite(v)) continue;
    (data[iso] ??= []).push([y, v]);
    if (r.country?.value) names[iso] = r.country.value;
  }
  for (const s of Object.values(data)) s.sort((a, b) => a[0] - b[0]);
  return { code, title, source: "World Bank World Development Indicators API", retrieved_at: now.toISOString(), upstream_last_updated: meta?.lastupdated ?? null, countries: names, data };
}

export interface LiveProjects { query: string; total: number; retrieved_at: string; source: string; projects: { id: string; name: string; country: string | null; status: string | null; approved: string | null; commitment_usd: number | null; url: string }[] }

export function normaliseProjects(query: string, body: unknown, now = new Date()): LiveProjects {
  const b = (body ?? {}) as { total?: unknown; projects?: Record<string, Record<string, unknown>> };
  if (typeof b !== "object" || (b.projects !== undefined && typeof b.projects !== "object")) throw new UpstreamError("World Bank search returned an unexpected format.", "worldbank-search");
  const projects = Object.values(b.projects ?? {}).filter(p => typeof p.id === "string" && /^P\d+$/.test(p.id as string)).map(p => {
    const amt = Number(String(p.totalcommamt ?? "").replace(/,/g, ""));
    const url = typeof p.url === "string" && p.url.startsWith("https://projects.worldbank.org/") ? p.url : `https://projects.worldbank.org/en/projects-operations/project-detail/${p.id}`;
    return { id: p.id as string, name: String(p.project_name ?? p.id).slice(0, 300), country: typeof p.countryshortname === "string" ? p.countryshortname : null,
      status: typeof p.status === "string" ? p.status : null, approved: typeof p.boardapprovaldate === "string" ? p.boardapprovaldate.slice(0, 10) : null,
      commitment_usd: Number.isFinite(amt) && amt > 0 ? amt : null, url };
  });
  return { query, total: Number(b.total) || projects.length, retrieved_at: now.toISOString(), source: "World Bank Projects & Operations search API", projects };
}
