import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import type { AssistantData } from "../../server/assistant";
import { buildChatSystem, CHAT_SYSTEM, chat, geminiChat, MAX_CHARS, MAX_MESSAGES, parseMessages } from "../../server/chat";
import { ProviderError } from "../../server/gemini";
import type { Catalog, CountryInfo, Fact, Indicator, Projections } from "../../src/lib/shared/types";

const load = <T>(p: string): T => JSON.parse(readFileSync(`public/data/${p}`, "utf8"));
const data: AssistantData = {
  facts: load<Fact[]>("facts.json"), catalog: load<Catalog>("catalog.json"), countries: load<CountryInfo[]>("geo/countries-index.json"),
  loadIndicator: async id => load<Indicator>(`indicators/${id}.json`), projections: async () => load<Projections>("projections.json"),
};
const reply = (text: string, extra: Record<string, unknown> = {}) =>
  new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] }, finishReason: "STOP", ...extra }] }), { status: 200, headers: { "content-type": "application/json" } });

describe("parseMessages", () => {
  it("accepts a valid history", () => {
    const r = parseMessages({ messages: [{ role: "user", content: "hi" }, { role: "assistant", content: "yo" }, { role: "user", content: "more" }] });
    expect(r.ok && r.messages.length).toBe(3);
  });
  it("rejects empty, malformed, system-role and assistant-last input", () => {
    for (const b of [{}, { messages: [] }, { messages: [{ role: "system", content: "x" }] }, { messages: [{ role: "user", content: 5 }] },
      { messages: [{ role: "user", content: "a" }, { role: "assistant", content: "b" }] }, { messages: [{ role: "user", content: "  " }] }]) expect(parseMessages(b).ok).toBe(false);
  });
  it("truncates long messages and caps history", () => {
    const r = parseMessages({ messages: [{ role: "user", content: "x".repeat(MAX_CHARS + 50) }] });
    expect(r.ok && r.messages[0].content.length).toBe(MAX_CHARS);
    const many = Array.from({ length: 40 }, (_, i) => ({ role: i % 2 ? "assistant" : "user", content: `m${i}` }));
    many.push({ role: "user", content: "last" });
    const r2 = parseMessages({ messages: many });
    expect(r2.ok && r2.messages.length).toBeLessThanOrEqual(MAX_MESSAGES);
    expect(r2.ok && r2.messages[0].role).toBe("user");
  });
});

describe("geminiChat", () => {
  it("sends the key only in the header, maps roles, and returns the text", async () => {
    const f = vi.fn().mockResolvedValue(reply("Hello there"));
    const out = await geminiChat("sys", [{ role: "user", content: "a" }, { role: "assistant", content: "b" }, { role: "user", content: "c" }], { apiKey: "KEY123", model: "gemini-3.5-flash-lite", fetcher: f });
    expect(out).toBe("Hello there");
    const [url, init] = f.mock.calls[0];
    expect(String(url)).not.toContain("KEY123");
    expect((init.headers as Record<string, string>)["x-goog-api-key"]).toBe("KEY123");
    const body = JSON.parse(init.body as string);
    expect(body.contents.map((c: { role: string }) => c.role)).toEqual(["user", "model", "user"]);
    expect(body.systemInstruction.parts[0].text).toBe("sys");
  });
  it("skips thought parts, flags truncation, and handles blocked prompts", async () => {
    const th = new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: "hidden", thought: true }, { text: "Visible" }] }, finishReason: "MAX_TOKENS" }] }));
    expect(await geminiChat("s", [{ role: "user", content: "q" }], { apiKey: "k", fetcher: vi.fn().mockResolvedValue(th) })).toMatch(/^Visible\n\n\(The answer was cut off/);
    const blocked = new Response(JSON.stringify({ promptFeedback: { blockReason: "SAFETY" } }));
    expect(await geminiChat("s", [{ role: "user", content: "q" }], { apiKey: "k", fetcher: vi.fn().mockResolvedValue(blocked) })).toMatch(/cannot help/);
  });
  it("reports quota, bad key and unreachable errors without leaking upstream text", async () => {
    const mk = (status: number, message: string) => vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: { message } }), { status }));
    await expect(geminiChat("s", [{ role: "user", content: "q" }], { apiKey: "k", fetcher: mk(429, "SECRET-DETAIL") })).rejects.toThrow(/429/);
    await expect(geminiChat("s", [{ role: "user", content: "q" }], { apiKey: "k", fetcher: mk(400, "API key not valid") })).rejects.toThrow(/key was rejected/);
    await expect(geminiChat("s", [{ role: "user", content: "q" }], { apiKey: "k", fetcher: vi.fn().mockRejectedValue(new Error("net")) })).rejects.toBeInstanceOf(ProviderError);
    await expect(geminiChat("s", [{ role: "user", content: "q" }], { apiKey: "k", fetcher: mk(500, "SECRET-DETAIL") })).rejects.not.toThrow(/SECRET-DETAIL/);
  });
  it("rejects an unsafe model id", async () => {
    await expect(geminiChat("s", [{ role: "user", content: "q" }], { apiKey: "k", model: "../x?y", fetcher: vi.fn() })).rejects.toThrow(/valid model id/);
  });
});

describe("chat()", () => {
  it("attaches TerraPulse evidence for environment questions", async () => {
    const f = vi.fn().mockResolvedValue(reply("Methane is rising."));
    const r = await chat([{ role: "user", content: "What is happening to forest coverage in India?" }], data, { apiKey: "k", fetcher: f });
    expect(r.sources.length).toBeGreaterThan(0);
    const sys = JSON.parse(f.mock.calls[0][1].body as string).systemInstruction.parts[0].text as string;
    expect(sys).toContain("TerraPulse data relevant");
    expect(sys).toContain("India");
  });
  it("attaches no evidence for unrelated questions", async () => {
    const f = vi.fn().mockResolvedValue(reply("A neural network learns by..."));
    const r = await chat([{ role: "user", content: "Explain how a neural network learns" }], data, { apiKey: "k", fetcher: f });
    expect(r.sources).toEqual([]);
    expect(JSON.parse(f.mock.calls[0][1].body as string).systemInstruction.parts[0].text).toBe(CHAT_SYSTEM);
  });
  it("still answers when static data is unavailable", async () => {
    const r = await chat([{ role: "user", content: "How much CO2 is in the air?" }], null, { apiKey: "k", fetcher: vi.fn().mockResolvedValue(reply("About 420 ppm.")) });
    expect(r.reply).toBe("About 420 ppm.");
  });
  it("system prompt forbids invention and secrets", () => {
    expect(buildChatSystem([])).toMatch(/Never invent/);
    expect(buildChatSystem([])).toMatch(/Never reveal/);
  });
});
