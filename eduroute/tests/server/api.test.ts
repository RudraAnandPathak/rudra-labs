import { beforeEach, describe, expect, it } from "vitest";
import { migratedD1 } from "../helpers/d1";
import { answerQuestion, onRequestPost } from "../../functions/api/counselor";
import { onRequestGet as health } from "../../functions/api/health";
import { onRequestGet as search } from "../../functions/api/search";
import { onRequestGet as uniList } from "../../functions/api/universities/index";
import { onRequestGet as uniOne } from "../../functions/api/universities/[id]";
import { resetStoreCache } from "../../functions/api/_lib/store";
import type { Env, FetchLike } from "../../functions/api/_lib/http";

const KEY = "AIzaSyTEST_SECRET_KEY_do_not_leak_1234567890";
const Q = "What are the English test requirements at the University of Toronto?";
let n = 0;
const post = (body: unknown, opts: { ip?: string; type?: string; raw?: string } = {}) =>
  new Request("https://x.test/api/counselor", { method: "POST", headers: { "content-type": opts.type ?? "application/json", "cf-connecting-ip": opts.ip ?? `10.0.0.${++n}` }, body: opts.raw ?? JSON.stringify(body) });
const gem = (text: string, status = 200): FetchLike => async () => new Response(JSON.stringify(status === 200 ? { candidates: [{ content: { parts: [{ text }] }, finishReason: "STOP" }] } : { error: { message: "quota" } }), { status });
let env: Env;
beforeEach(() => { resetStoreCache(); env = { DB: migratedD1() }; });
const call = async (e: Env, body: unknown, deps = {}, opts = {}) => { const r = await answerQuestion(e, post(body, opts), deps); const text = await r.clone().text(); return { r, j: JSON.parse(text) as any, text }; };
const route = async (body: unknown, opts = {}) => { const r = await onRequestPost({ request: post(body, opts), env, params: {} } as any); return { r, j: await r.json() as any }; };

describe("counselor API", () => {
  it("answers from the records when no Gemini key is configured", async () => {
    const { r, j } = await call(env, { question: Q });
    expect(r.status).toBe(200); expect(j.mode).toBe("records"); expect(j.notice).toMatch(/not configured/); expect(j.answer).toMatch(/IELTS/); expect(j.sources.length).toBeGreaterThan(0); expect(j.sources[0].url).toMatch(/^https:/);
  });
  it("returns a validated Gemini answer with its sources", async () => {
    const { j } = await call({ ...env, GEMINI_API_KEY: KEY }, { question: Q }, { fetcher: gem("Toronto records English-test minimums for entry [S1].") });
    expect(j.mode).toBe("gemini"); expect(j.notice).toBeNull(); expect(j.sources.map((s: any) => s.ref)).toContain("S1"); expect(j.model).toBeTruthy();
  });
  it("sends the key only in the x-goog-api-key header, never in the URL or body", async () => {
    let seen: { url: string; init?: RequestInit } | null = null;
    await call({ ...env, GEMINI_API_KEY: KEY }, { question: Q }, { fetcher: async (url: string, init?: RequestInit) => { seen = { url, init }; return gem("See [S1].")(url, init); } });
    expect(seen!.url).not.toContain(KEY); expect((seen!.init!.headers as any)["x-goog-api-key"]).toBe(KEY); expect(String(seen!.init!.body)).not.toContain(KEY);
  });
  it("never includes the key in any response, including failures", async () => {
    const e = { ...env, GEMINI_API_KEY: KEY };
    for (const f of [gem("See [S1]."), gem("x", 429), gem("x", 403), async () => { throw new Error(KEY); }]) { const { text } = await call(e, { question: Q }, { fetcher: f }); expect(text).not.toContain(KEY); }
  });
  it("falls back when Gemini cites a source that is not in the records", async () => {
    const { j } = await call({ ...env, GEMINI_API_KEY: KEY }, { question: Q }, { fetcher: gem("Fine [S99].") });
    expect(j.mode).toBe("records"); expect(j.notice).toMatch(/not in the records/);
  });
  it("falls back when Gemini cites nothing", async () => {
    const { j } = await call({ ...env, GEMINI_API_KEY: KEY }, { question: Q }, { fetcher: gem("Toronto needs a test.") });
    expect(j.mode).toBe("records"); expect(j.notice).toMatch(/did not cite/);
  });
  it("reports what each answer rests on, computed by the server", async () => {
    const { j } = await call({ ...env, GEMINI_API_KEY: KEY }, { question: Q }, { fetcher: gem("Toronto records English-test minimums for entry [S1].\n\n**General guidance (not from EduRoute's records):** Check each programme page for its own rules.\n\n**Cannot verify:** current deadlines; see the official page.") });
    expect(j.mode).toBe("gemini");
    const tiers = j.grounding.tiers.map((x: any) => x.tier);
    expect(tiers).toEqual(expect.arrayContaining(["general_guidance", "cannot_verify"])); expect(tiers.some((x: string) => x === "verified_database" || x === "reference_data")).toBe(true);
  });
  it("falls back when Gemini promises or predicts an outcome", async () => {
    for (const text of ["You will be admitted if you score well [S1].", "This scholarship guarantees funding [S1]."]) {
      const { j } = await call({ ...env, GEMINI_API_KEY: KEY }, { question: Q }, { fetcher: gem(text) });
      expect(j.mode, text).toBe("records"); expect(j.notice).toMatch(/promise or prediction/);
    }
  });
  it("accepts negated guarantee wording and rejects figures inside general guidance", async () => {
    const ok = await call({ ...env, GEMINI_API_KEY: KEY }, { question: Q }, { fetcher: gem("Meeting a published minimum does not guarantee admission [S1].") });
    expect(ok.j.mode).toBe("gemini");
    const bad = await call({ ...env, GEMINI_API_KEY: KEY }, { question: Q }, { fetcher: gem("Records exist [S1].\n\n**General guidance (not from EduRoute's records):** Most schools want about 90 percent.") });
    expect(bad.j.mode).toBe("records"); expect(bad.j.notice).toMatch(/general guidance/);
  });
  it("falls back when Gemini states a figure that is not in the records", async () => {
    const { j } = await call({ ...env, GEMINI_API_KEY: KEY }, { question: Q }, { fetcher: gem("You need IELTS 9.75 [S1].") });
    expect(j.mode).toBe("records"); expect(j.notice).toMatch(/figure \(9\.75\)/);
  });
  it("falls back with a notice on Gemini quota errors, auth errors and network failures", async () => {
    const e = { ...env, GEMINI_API_KEY: KEY };
    for (const f of [gem("x", 429), gem("x", 403), async () => { throw new TypeError("net"); }]) { const { r, j } = await call(e, { question: Q }, { fetcher: f }); expect(r.status).toBe(200); expect(j.mode).toBe("records"); expect(j.notice).toMatch(/showing the matching records/); expect(j.answer.length).toBeGreaterThan(20); }
  });
  it("does not call Gemini when nothing in the dataset matches", async () => {
    let called = false; const { j } = await call({ ...env, GEMINI_API_KEY: KEY }, { question: "zxqv blorp" }, { fetcher: async () => { called = true; return gem("x")("", {}); } });
    expect(called).toBe(false); expect(j.mode).toBe("records");
  });
  describe("open scope (general knowledge)", () => {
    const E = () => ({ ...env, GEMINI_API_KEY: KEY });
    const H = "**From Gemini's general knowledge (not EduRoute's records):**";
    it("answers a question no record matches and labels it as general knowledge", async () => {
      let prompt = ""; const { j } = await call(E(), { question: "zxqv blorp what is a student visa", scope: "open" }, { fetcher: async (u: string, init?: RequestInit) => { prompt = String(init!.body); return gem("A student visa lets you study in another country. Rules differ by country.")(u, init); } });
      expect(j.mode).toBe("gemini_open"); expect(j.answer.startsWith(H)).toBe(true); expect(j.grounding.tiers.map((t: any) => t.tier)).toContain("ai_general"); expect(prompt).toContain("no EduRoute record matched"); expect(j.sources).toEqual([]);
    });
    it("keeps cited record facts and the general section apart", async () => {
      const { j } = await call(E(), { question: Q, scope: "open" }, { fetcher: gem(`Toronto records English-test minimums [S1].\n\n${H}\nMost universities also want proof of funds, often around 25000 in local currency.`) });
      expect(j.mode).toBe("gemini_open"); expect(j.sources.map((s: any) => s.ref)).toContain("S1"); expect(j.answer).toContain("25000");
    });
    it("still rejects figures outside the records before the general section", async () => {
      const { j } = await call(E(), { question: Q, scope: "open" }, { fetcher: gem(`Toronto charges 99999 per year [S1].\n\n${H}\nCheck the site.`) });
      expect(j.mode).toBe("records"); expect(j.notice).toMatch(/figure/);
    });
    it("still rejects promises, unknown tags and tags inside the general section", async () => {
      for (const t of ["You will definitely be admitted.", "See [S99].", `Fact [S1].\n\n${H}\nSee also [S1].`]) { const { j } = await call(E(), { question: Q, scope: "open" }, { fetcher: gem(t) }); expect(j.mode).toBe("records"); }
    });
    it("falls back to the records when no key is set, and records scope never calls Gemini for unmatched questions", async () => {
      const a = await call(env, { question: "zxqv blorp", scope: "open" }); expect(a.j.mode).toBe("records"); expect(a.j.notice).toMatch(/not configured/);
      let called = false; const b = await call(E(), { question: "zxqv blorp", scope: "records" }, { fetcher: async () => { called = true; return gem("x")("", {}); } }); expect(called).toBe(false); expect(b.j.mode).toBe("records");
    });
    it("rejects an unknown scope", async () => { const { r } = await route({ question: Q, scope: "everything" }); expect(r.status).toBe(400); });
  });
  it("rate-limits the 13th request in a window with a Retry-After header", async () => {
    const ip = "203.0.113.9"; const now = Date.UTC(2026, 10, 30, 12, 0, 5);
    for (let i = 0; i < 12; i++) expect((await call(env, { question: Q }, { now }, { ip })).r.status).toBe(200);
    const { r, j } = await call(env, { question: Q }, { now }, { ip });
    expect(r.status).toBe(429); expect(j.error.code).toBe("rate_limited"); expect(Number(r.headers.get("retry-after"))).toBeGreaterThan(0);
    expect((await call(env, { question: Q }, { now }, { ip: "203.0.113.10" })).r.status).toBe(200);
    expect((await call(env, { question: Q }, { now: now + 61_000 }, { ip })).r.status).toBe(200);
  });
  it("still rate-limits when the database limiter is unavailable", async () => {
    const e = { DB: { prepare: () => { throw new Error("down"); } } as any }; const ip = "198.51.100.77";
    const { rateLimit } = await import("../../functions/api/_lib/rateLimit"); let last = true;
    for (let i = 0; i < 13; i++) last = (await rateLimit(e.DB, post({}, { ip }), 12, 60, 1_800_000_000_000)).allowed;
    expect(last).toBe(false);
  });
  it("rejects bad input with clear errors", async () => {
    const bad = async (body: unknown, opts = {}) => { const { r, j } = await route(body, opts); return { s: r.status, c: j.error.code }; };
    expect(await bad({ question: "x" })).toEqual({ s: 400, c: "invalid_request" });
    expect(await bad({ question: "a".repeat(801) })).toEqual({ s: 400, c: "invalid_request" });
    expect(await bad({})).toEqual({ s: 400, c: "invalid_request" });
    expect(await bad({ question: Q, history: Array(9).fill({ role: "user", text: "hi" }) })).toEqual({ s: 400, c: "invalid_request" });
    expect(await bad({ question: Q, history: [{ role: "system", text: "x" }] })).toEqual({ s: 400, c: "invalid_request" });
    expect(await bad(null, { raw: "{nope" })).toEqual({ s: 400, c: "bad_json" });
    expect(await bad({ question: Q }, { type: "text/plain" })).toEqual({ s: 415, c: "unsupported_type" });
    expect(await bad(null, { raw: JSON.stringify({ question: "a".repeat(20_000) }) })).toEqual({ s: 413, c: "too_large" });
  });
  it("sets no-store and nosniff on responses", async () => { const { r } = await call(env, { question: Q }); expect(r.headers.get("cache-control")).toBe("no-store"); expect(r.headers.get("x-content-type-options")).toBe("nosniff"); });
});

const ctx = (url: string, params: Record<string, string> = {}, e: Env = env) => ({ request: new Request(url), env: e, params }) as any;
describe("read-only API", () => {
  it("health reports the database and that no key is configured", async () => {
    const j = await (await health(ctx("https://x.test/api/health"))).json() as any;
    expect(j).toMatchObject({ ok: true, database: "ready", ai: { configured: false, model: null } }); expect(j.universities).toBeGreaterThan(30);
  });
  it("health never reveals the key, only that one is set", async () => {
    const r = await health(ctx("https://x.test/api/health", {}, { ...env, GEMINI_API_KEY: KEY })); const t = await r.text();
    expect(t).not.toContain(KEY); expect(JSON.parse(t).ai.configured).toBe(true);
  });
  it("returns 503 when the database binding is missing", async () => { expect((await health(ctx("https://x.test/api/health", {}, {} as Env))).status).toBe(503); });
  it("lists and filters universities", async () => {
    const all = await (await uniList(ctx("https://x.test/api/universities"))).json() as any;
    expect((all.universities ?? all.items ?? all).length).toBeGreaterThan(30);
  });
  it("returns one university with its sourced records and rejects bad ids", async () => {
    const r = await uniOne(ctx("https://x.test/api/universities/toronto", { id: "toronto" })); expect(r.status).toBe(200);
    const j = await r.json() as any; expect(JSON.stringify(j)).toContain("uoft");
    expect((await uniOne(ctx("https://x.test/api/universities/nope", { id: "nope" }))).status).toBe(404);
    expect((await uniOne(ctx("https://x.test/api/universities/x", { id: "a'; DROP TABLE universities;--" }))).status).toBe(400);
  });
  it("searches across universities and programmes", async () => {
    const j = await (await search(ctx("https://x.test/api/search?q=toronto"))).json() as any; expect(JSON.stringify(j).toLowerCase()).toContain("toronto");
  });
  it("is safe against SQL injection in search text", async () => {
    const r = await search(ctx(`https://x.test/api/search?q=${encodeURIComponent("'; DROP TABLE universities;--")}`)); expect(r.status).toBeLessThan(500);
    expect((await health(ctx("https://x.test/api/health"))).status).toBe(200);
  });
});
