import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { answer, buildPrompt, extractText, providersFromEnv, stripThinking, SYSTEM_PROMPT, validateAnswer, type AssistantData } from "../../server/assistant";
import { geminiGenerate } from "../../server/gemini";
import { aiStatus } from "../../server/status";
import { runStatus } from "../../server/status";
import type { Catalog, CountryInfo, Fact, Indicator, Projections } from "../../src/lib/shared/types";

const load = <T>(p: string): T => JSON.parse(readFileSync(`public/data/${p}`, "utf8"));
const data: AssistantData = {
  facts: load<Fact[]>("facts.json"), catalog: load<Catalog>("catalog.json"), countries: load<CountryInfo[]>("geo/countries-index.json"),
  loadIndicator: async id => load<Indicator>(`indicators/${id}.json`), projections: async () => load<Projections>("projections.json"),
};

const gemReply = (text: string, extra: Record<string, unknown> = {}) => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] }, finishReason: "STOP" }], ...extra }), { status: 200, headers: { "content-type": "application/json" } });
const GOOD = "Retrieved data:\n- Methane is rising [1].\nInterpretation:\nSources exceed sinks [2].";
const Q = "What does atmospheric methane concentration indicate?";

describe("research assistant", () => {
  it("answers from retrieval only when no AI provider is configured", async () => {
    const r = await answer("What is happening to forest coverage in India?", data, []);
    expect(r.mode).toBe("retrieval");
    expect(r.countries).toEqual(["India"]);
    expect(r.answer).toMatch(/Retrieved data:/);
    expect(r.notice).toMatch(/No AI provider is configured/);
    expect(r.citations[0].title).toMatch(/India – Forest area/);
  });

  it("uses Gemini first and sends the evidence, system prompt and key header correctly", async () => {
    const f = vi.fn().mockResolvedValue(gemReply(GOOD));
    const ai = { run: vi.fn() };
    const r = await answer(Q, data, providersFromEnv({ GEMINI_API_KEY: "test-key-123", AI: ai }, f as never));
    expect(r.mode).toBe("ai");
    expect(r.provider).toBe("Google Gemini");
    expect(r.model).toBe("gemini-3.5-flash-lite");
    expect(r.notice).toBeUndefined();
    expect(ai.run).not.toHaveBeenCalled();
    const [url, init] = f.mock.calls[0];
    expect(url).toBe("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent");
    expect(String(url)).not.toContain("test-key-123");
    expect(init.headers["x-goog-api-key"]).toBe("test-key-123");
    const body = JSON.parse(init.body);
    expect(body.systemInstruction.parts[0].text).toBe(SYSTEM_PROMPT);
    expect(body.contents[0].parts[0].text).toMatch(/\[1\] \((DATA|EXPLANATION)/);
    expect(body.generationConfig.temperature).toBeLessThanOrEqual(0.3);
  });

  it("honours GEMINI_MODEL and rejects a model id that could alter the URL", async () => {
    const f = vi.fn().mockResolvedValue(gemReply(GOOD));
    const r = await answer(Q, data, providersFromEnv({ GEMINI_API_KEY: "k", GEMINI_MODEL: "gemini-3.6-flash" }, f as never));
    expect(r.model).toBe("gemini-3.6-flash");
    expect(String(f.mock.calls[0][0])).toContain("/models/gemini-3.6-flash:generateContent");
    const bad = await answer(Q, data, providersFromEnv({ GEMINI_API_KEY: "k", GEMINI_MODEL: "../x?key=1" }, f as never));
    expect(bad.mode).toBe("retrieval");
    expect(bad.notice).toMatch(/not a valid model id/);
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("falls back to Workers AI when Gemini fails, and says why", async () => {
    const f = vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: { code: 429, status: "RESOURCE_EXHAUSTED", message: "Quota exceeded" } }), { status: 429 }));
    const run = vi.fn().mockResolvedValue({ response: GOOD });
    const r = await answer(Q, data, providersFromEnv({ GEMINI_API_KEY: "k", AI: { run }, AI_MODEL: "@cf/test" }, f as never));
    expect(r.mode).toBe("ai");
    expect(r.provider).toBe("Cloudflare Workers AI");
    expect(r.model).toBe("@cf/test");
    expect(r.notice).toMatch(/Google Gemini unavailable \(HTTP 429: Gemini quota or rate limit reached\)/);
    const [model, input] = run.mock.calls[0];
    expect(model).toBe("@cf/test");
    expect(input.messages[0].content).toBe(SYSTEM_PROMPT);
  });

  it("falls back to retrieval when every provider fails, listing each reason", async () => {
    const f = vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: { code: 400, message: "API key not valid. Please pass a valid API key." } }), { status: 400 }));
    const r = await answer("Why are global temperatures increasing?", data, providersFromEnv({ GEMINI_API_KEY: "k", AI: { run: vi.fn().mockRejectedValue(new Error("5007: model not found")) } }, f as never));
    expect(r.mode).toBe("retrieval");
    expect(r.answer).toMatch(/Scientific background:/);
    expect(r.notice).toMatch(/Gemini API key was rejected/);
    expect(r.notice).toMatch(/Workers AI error: 5007: model not found/);
  });

  it("rejects AI answers that cite evidence that does not exist", async () => {
    const f = vi.fn().mockResolvedValue(gemReply("Global methane is 9999 ppb [42]. That is a long enough answer."));
    const r = await answer(Q, data, providersFromEnv({ GEMINI_API_KEY: "k" }, f as never));
    expect(r.mode).toBe("retrieval");
    expect(r.notice).toMatch(/cited evidence that does not exist/);
  });

  it("handles blocked, empty, truncated, non-JSON and unreachable Gemini responses", async () => {
    const cases: [Response | Error, RegExp][] = [
      [new Response(JSON.stringify({ promptFeedback: { blockReason: "SAFETY" } }), { status: 200 }), /blocked the prompt \(SAFETY\)/],
      [new Response(JSON.stringify({ candidates: [] }), { status: 200 }), /no candidates/],
      [gemReply("", {}), /empty answer/],
      [new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: "Retrieved data: cut" }] }, finishReason: "MAX_TOKENS" }] }), { status: 200 }), /cut off/],
      [new Response("<html>", { status: 200 }), /not JSON/],
      [new Response("{}", { status: 404 }), /model was not found/],
      [new Response("{}", { status: 503 }), /HTTP 503: Gemini service error/],
      [new TypeError("fetch failed"), /could not be reached/],
    ];
    for (const [res, re] of cases) {
      const f = vi.fn(async () => { if (res instanceof Error) throw res; return res; });
      await expect(geminiGenerate("s", "u", { apiKey: "k", fetcher: f as never })).rejects.toThrow(re);
    }
  });

  it("skips thought parts and never puts Google's error text or the key into the notice", async () => {
    const f = vi.fn().mockResolvedValue(new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: "secret plan", thought: true }, { text: GOOD }] }, finishReason: "STOP" }] }), { status: 200 }));
    expect(await geminiGenerate("s", "u", { apiKey: "k", fetcher: f as never })).toBe(GOOD);
    const g = vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: { message: "key AIzaLEAKED not valid <script>" } }), { status: 403 }));
    const r = await answer(Q, data, providersFromEnv({ GEMINI_API_KEY: "AIzaLEAKED" }, g as never));
    expect(r.notice).not.toMatch(/AIzaLEAKED|script/);
  });

  it("times out a slow Gemini call", async () => {
    const f = vi.fn((_u: unknown, init: RequestInit) => new Promise<Response>((_, rej) => init.signal!.addEventListener("abort", () => rej(Object.assign(new Error("aborted"), { name: "AbortError" })))));
    await expect(geminiGenerate("s", "u", { apiKey: "k", fetcher: f as never, timeoutMs: 50 })).rejects.toThrow(/did not respond within 0.05 s/);
  });

  it("rejects invalid questions before doing any work", async () => {
    await expect(answer("?", data, [])).rejects.toThrow(/longer/);
  });

  it("reads every Workers AI response shape", async () => {
    expect(extractText({ response: "a" })).toBe("a");
    expect(extractText({ choices: [{ message: { content: "b" } }] })).toBe("b");
    expect(extractText({ output_text: "c" })).toBe("c");
    expect(extractText({ content: [{ type: "thinking", thinking: "x" }, { type: "text", text: "d" }] })).toBe("d");
    expect(extractText({ result: { response: "e" } })).toBe("e");
    expect(extractText(null)).toBe("");
    expect(stripThinking("<think>plan</think> Answer")).toBe("Answer");
    const run = vi.fn().mockResolvedValue({ choices: [{ message: { content: "Retrieved data:\n- Methane is rising [1]. More words here." } }] });
    expect((await answer(Q, data, providersFromEnv({ AI: { run } }))).mode).toBe("ai");
  });

  it("answer validation and prompt formatting", () => {
    expect(validateAnswer("short", 3)).toBeNull();
    expect(validateAnswer("A valid answer citing [1] and [3].", 3)).not.toBeNull();
    expect(validateAnswer("A valid answer citing [1, 2] and [2-3] and [1–3].", 3)).not.toBeNull();
    expect(validateAnswer("An answer citing [4] which is out of range.", 3)).toBeNull();
    expect(validateAnswer("An answer citing [2, 4] which is out of range.", 3)).toBeNull();
    expect(validateAnswer("An answer citing [1-9] which is out of range.", 3)).toBeNull();
    expect(buildPrompt("q", [{ id: "x", type: "explanation", title: "T", text: "body [keywords: a]", source: "S" }])).toBe("Evidence:\n[1] (EXPLANATION) T: body (Source: S)\n\nQuestion: q");
  });

  it("builds the provider chain from the environment in the right order", () => {
    expect(providersFromEnv({}).map(p => p.id)).toEqual([]);
    expect(providersFromEnv({ GEMINI_API_KEY: "  " }).map(p => p.id)).toEqual([]);
    expect(providersFromEnv({ AI: {} }).map(p => p.id)).toEqual(["workers-ai"]);
    expect(providersFromEnv({ GEMINI_API_KEY: "k", AI: {} }).map(p => p.id)).toEqual(["gemini", "workers-ai"]);
  });
});

describe("live status checks", () => {
  it("reports each integration from real probe outcomes", async () => {
    const fetcher = vi.fn(async (url: RequestInfo | URL) => {
      const u = String(url);
      if (u.includes("co2_daily")) return new Response("# ok\n2026,1,1,0,420", { status: 200 });
      if (u.includes("power.larc")) return new Response("", { status: 500 });
      if (u.includes("open-meteo")) return new Response(JSON.stringify({ current: {} }), { status: 200 });
      if (u.includes("gibs")) return new Response("x", { status: 200, headers: { "content-type": "image/jpeg" } });
      return new Response("", { status: 404 });
    });
    const s = await runStatus({}, fetcher as never);
    const by = Object.fromEntries(s.results.map(r => [r.id, r.status]));
    expect(by).toEqual({ live_co2_daily: "operational", live_point_climate: "unavailable", live_air_quality: "operational",
      live_firms: "awaiting_credentials", live_gibs: "operational", live_ai: "awaiting_credentials" });
  });

  it("reports AI provider configuration without exposing the key", () => {
    expect(aiStatus({}).status).toBe("awaiting_credentials");
    expect(aiStatus({ AI: {} })).toMatchObject({ status: "partially_operational", detail: expect.stringMatching(/GEMINI_API_KEY secret not configured/) });
    const g = aiStatus({ GEMINI_API_KEY: "AIzaSECRET", GEMINI_MODEL: "gemini-3.6-flash", AI: {} });
    expect(g.status).toBe("operational");
    expect(g.detail).toMatch(/gemini-3.6-flash.*Workers AI fallback/);
    expect(JSON.stringify(g)).not.toContain("AIzaSECRET");
  });
});
