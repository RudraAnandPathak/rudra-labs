import { readdirSync, readFileSync, statSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cached, errorResponse, fetchUpstream, rateLimit, UpstreamError } from "../../server/http";
import { normaliseProjects, normaliseWbIndicator } from "../../server/live";
import { onRequestGet as wbGet } from "../../functions/api/live/wb-indicator";
import { onRequestGet as projGet } from "../../functions/api/live/projects";
import { onRequestGet as statusGet } from "../../functions/api/status";
import { ValidationError } from "../../src/lib/shared/validation";

const ok = (body: string | object) => new Response(typeof body === "string" ? body : JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
const assets = { fetch: async (u: string) => new Response(readFileSync(`public${new URL(u).pathname}`)) };
const ctx = (url: string, ip = "5.5.5.5", env: Record<string, unknown> = {}) => ({ request: new Request(url, { headers: { "cf-connecting-ip": ip } }), env: { ASSETS: assets, ...env }, waitUntil: () => undefined }) as never;
afterEach(() => vi.unstubAllGlobals());

describe("upstream fetching & shared HTTP helpers", () => {
  it("retries once on 503 then succeeds; does not retry 404", async () => {
    const f = vi.fn().mockResolvedValueOnce(new Response("", { status: 503 })).mockResolvedValueOnce(ok("fine"));
    expect(await (await fetchUpstream("https://x", { fetcher: f })).text()).toBe("fine");
    const g = vi.fn().mockResolvedValue(new Response("", { status: 404 }));
    await expect(fetchUpstream("https://x", { fetcher: g, name: "WB" })).rejects.toThrow(/WB returned HTTP 404/);
    expect(g).toHaveBeenCalledTimes(1);
  });
  it("times out slow upstreams", async () => {
    const f = (_: unknown, init?: RequestInit) => new Promise<Response>((_r, rej) => init?.signal?.addEventListener("abort", () => rej(Object.assign(new Error("aborted"), { name: "AbortError" }))));
    await expect(fetchUpstream("https://x", { fetcher: f as never, timeoutMs: 20, retries: 0, name: "Slow" })).rejects.toThrow(/did not respond/);
  });
  it("maps errors to safe responses", async () => {
    expect(errorResponse(new ValidationError("bad")).status).toBe(400);
    expect(errorResponse(new UpstreamError("down", "x")).status).toBe(502);
    const r = errorResponse(new Error("secret internals"));
    expect(r.status).toBe(500);
    expect(await r.text()).not.toContain("secret");
  });
  it("token-bucket rate limiter refills over time", () => {
    const k = `t-${Math.random()}`;
    for (let i = 0; i < 3; i++) expect(rateLimit(k, 3, 60, 0)).toBe(true);
    expect(rateLimit(k, 3, 60, 0)).toBe(false);
    expect(rateLimit(k, 3, 60, 1000)).toBe(true);
  });
  it("cache wrapper is a no-op without the Cache API and marks MISS", async () => {
    const r = await cached(new Request("https://t.dev/api/x"), "k", 60, async () => ok("v"));
    expect(r.headers.get("x-aegisgrid-cache")).toBe("MISS");
    expect(r.headers.get("cache-control")).toContain("max-age=60");
  });
});

describe("normalisers", () => {
  it("World Bank indicator rows → sorted series per ISO3, skipping nulls and aggregates without ISO3", () => {
    const body = [{ lastupdated: "2026-11-11" }, [
      { indicator: { value: "Access" }, countryiso3code: "IND", country: { value: "India" }, date: "2024", value: 99.9 },
      { countryiso3code: "IND", date: "2023", value: 99.5 }, { countryiso3code: "IND", date: "2022", value: null }, { countryiso3code: "", date: "2024", value: 1 }]];
    const n = normaliseWbIndicator("EG.ELC.ACCS.ZS", body, new Date("2026-11-26T00:00:00Z"));
    expect(n.data).toEqual({ IND: [[2023, 99.5], [2024, 99.9]] });
    expect(n.title).toBe("Access");
    expect(n.upstream_last_updated).toBe("2026-11-11");
  });
  it("World Bank error messages become upstream errors", () => {
    expect(() => normaliseWbIndicator("X.Y", [{ message: [{ value: "Invalid value" }] }])).toThrow(/Invalid value/);
    expect(() => normaliseWbIndicator("X.Y", { nope: 1 })).toThrow(UpstreamError);
  });
  it("project search results are sanitised (IDs, URLs, amounts)", () => {
    const n = normaliseProjects("q", { total: "3", projects: {
      P1: { id: "P123", project_name: "Solar", countryshortname: "Nepal", status: "Active", boardapprovaldate: "2020-01-02T00:00:00Z", totalcommamt: "1,000", url: "https://projects.worldbank.org/x" },
      P2: { id: "P124", project_name: "Bad link", url: "javascript:alert(1)", totalcommamt: "0" }, P3: { id: "evil" } } });
    expect(n.projects.map(p => p.id)).toEqual(["P123", "P124"]);
    expect(n.projects[0]).toMatchObject({ approved: "2020-01-02", commitment_usd: 1000 });
    expect(n.projects[1].url).toBe("https://projects.worldbank.org/en/projects-operations/project-detail/P124");
    expect(n.projects[1].commitment_usd).toBeNull();
  });
});

describe("live endpoints", () => {
  it("/api/live/wb-indicator validates input before calling upstream", async () => {
    const f = vi.fn(); vi.stubGlobal("fetch", f);
    expect((await wbGet(ctx("https://ag.dev/api/live/wb-indicator?code=bad"))).status).toBe(400);
    expect((await wbGet(ctx("https://ag.dev/api/live/wb-indicator?code=EG.ELC.ACCS.ZS&countries=XX"))).status).toBe(400);
    expect((await wbGet(ctx("https://ag.dev/api/live/wb-indicator?code=EG.ELC.ACCS.ZS&start=2020&end=2010"))).status).toBe(400);
    expect(f).not.toHaveBeenCalled();
  });
  it("/api/live/wb-indicator proxies and normalises", async () => {
    const f = vi.fn().mockResolvedValue(ok([{ lastupdated: "2026-11-11" }, [{ countryiso3code: "BRA", date: "2024", value: 99.8 }]]));
    vi.stubGlobal("fetch", f);
    const r = await wbGet(ctx("https://ag.dev/api/live/wb-indicator?code=EG.ELC.ACCS.ZS&countries=BRA&start=2020&end=2024"));
    expect(r.status).toBe(200);
    expect((await r.json() as { data: unknown }).data).toEqual({ BRA: [[2024, 99.8]] });
    expect(String(f.mock.calls[0][0])).toBe("https://api.worldbank.org/v2/country/BRA/indicator/EG.ELC.ACCS.ZS?format=json&per_page=20000&date=2020:2024");
  });
  it("/api/live/projects returns 502 when the World Bank is down", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("", { status: 503 })));
    const r = await projGet(ctx("https://ag.dev/api/live/projects?q=solar%20nepal", "6.6.6.6"));
    expect(r.status).toBe(502);
    expect(((await r.json()) as { error: string }).error).toMatch(/HTTP 503/);
  });
  it("/api/live/projects encodes the query and rate-limits", async () => {
    const f = vi.fn().mockImplementation(async () => ok({ total: 0, projects: {} })); vi.stubGlobal("fetch", f);
    const r = await projGet(ctx("https://ag.dev/api/live/projects?q=solar%26rows%3D9999", "7.7.7.7"));
    expect(r.status).toBe(200);
    expect(String(f.mock.calls[0][0])).toContain("qterm=solar%26rows%3D9999");
    const codes: number[] = [];
    for (let i = 0; i < 22; i++) codes.push((await projGet(ctx("https://ag.dev/api/live/projects?q=water", "8.8.8.8"))).status);
    expect(codes).toContain(429);
  });
  it("/api/status reports binding presence but never values", async () => {
    const r = await statusGet(ctx("https://ag.dev/api/status", "1.2.3.4", { AI: { secret: "TOKEN123" }, AI_MODEL: "@cf/x" }));
    const t = await r.text();
    expect(t).toContain('"configured":true');
    expect(t).not.toContain("TOKEN123");
  });
});

describe("secrets hygiene", () => {
  const walk = (d: string): string[] => readdirSync(d).flatMap(f => (["node_modules", ".git", "dist", ".wrangler", ".cache", "test-results", "__pycache__"].includes(f) ? [] : statSync(`${d}/${f}`).isDirectory() ? walk(`${d}/${f}`) : [`${d}/${f}`]));
  it("no credentials or private keys in source, config or data", () => {
    const pat = /(api[_-]?key|secret|token|password)\s*[:=]\s*["'][A-Za-z0-9_\-]{16,}["']|-----BEGIN [A-Z ]*PRIVATE KEY|AKIA[0-9A-Z]{16}|sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{30,}/i;
    for (const f of walk(".").filter(f => /\.(ts|tsx|js|py|json|toml|md|html|txt|example)$/.test(f) && !f.includes("package-lock"))) {
      expect(pat.test(readFileSync(f, "utf8")), f).toBe(false);
    }
  });
  it("frontend code never reads environment secrets", () => {
    for (const f of walk("src")) expect(readFileSync(f, "utf8"), f).not.toMatch(/import\.meta\.env\.(?!DEV|PROD|MODE)/);
  });
});
