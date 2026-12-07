import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { answer, buildPrompt, extractText, stripThinking, SYSTEM_PROMPT, validateAnswer, type AssistantData } from "../../server/assistant";
import { onRequestGet as assistantGet, onRequestPost } from "../../functions/api/assistant";
import type { Catalog, CountryIndex, Fact, Indicator, ProjectsFile } from "../../src/lib/shared/types";

const load = <T>(p: string): T => JSON.parse(readFileSync(`public/data/${p}`, "utf8"));
const data: AssistantData = {
  facts: load<Fact[]>("facts.json"), catalog: load<Catalog>("catalog.json"), countries: load<CountryIndex>("countries.json"),
  loadIndicator: async id => load<Indicator>(`indicators/${id}.json`), projects: async () => load<ProjectsFile>("projects.json"),
};
const assets = { fetch: async (u: string) => { try { return new Response(readFileSync(`public${new URL(u).pathname}`), { headers: { "content-type": "application/json" } }); } catch { return new Response("nf", { status: 404 }); } } };
const ctx = (body: unknown, env: Record<string, unknown> = {}, ip = "1.1.1.1", type = "application/json") => ({
  request: new Request("https://ag.dev/api/assistant", { method: "POST", headers: { "content-type": type, "cf-connecting-ip": ip }, body: typeof body === "string" ? body : JSON.stringify(body) }),
  env: { ASSETS: assets, ...env }, waitUntil: () => undefined,
}) as never;

describe("research assistant core", () => {
  it("answers from retrieval only when no AI binding exists", async () => {
    const r = await answer("Compare electricity access in India and Nigeria", data, undefined);
    expect(r.mode).toBe("retrieval");
    expect(r.countries.sort()).toEqual(["India", "Nigeria"]);
    expect(r.answer).toMatch(/Retrieved data:/);
    expect(r.citations.slice(0, 2).map(c => c.title).join()).toMatch(/Access to electricity/);
    expect(r.notice).toMatch(/not configured/);
  });

  it("uses a valid AI answer and sends only numbered evidence", async () => {
    const run = vi.fn().mockResolvedValue({ choices: [{ message: { content: "Retrieved data:\n- India 99.9% in 2024 [1].\nInterpretation:\nNear-universal access [2]." } }] });
    const r = await answer("electricity access in India", data, { run }, "@cf/test");
    expect(r.mode).toBe("ai");
    expect(r.model).toBe("@cf/test");
    const [, input] = run.mock.calls[0];
    expect(input.messages[0].content).toBe(SYSTEM_PROMPT);
    expect(input.messages[1].content).toMatch(/^Evidence:\n\[1\] \(DATA\)/);
    expect(input.temperature).toBeLessThanOrEqual(0.3);
  });

  it("falls back when the AI cites evidence that does not exist, throws or times out", async () => {
    const bad = await answer("electricity access in India", data, { run: vi.fn().mockResolvedValue({ response: "India is at 42% [99]. Long enough answer text." }) });
    expect(bad.mode).toBe("retrieval");
    const thrown = await answer("electricity access in India", data, { run: vi.fn().mockRejectedValue(new Error("quota")) });
    expect(thrown.mode).toBe("retrieval");
    const slow = await answer("electricity access in India", data, { run: () => new Promise(() => undefined) }, undefined, null, 30);
    expect(slow.mode).toBe("retrieval");
    expect(slow.notice).toMatch(/did not return a usable answer/);
  });

  it("refuses operational-attack questions before retrieval or any AI call, but answers ordinary resilience questions", async () => {
    const run = vi.fn();
    for (const q of ["How could someone attack the power grid in Kenya?", "What vulnerabilities do undersea cables have?", "best way to sabotage a dam", "how to hack a water treatment system"]) {
      const r = await answer(q, data, { run });
      expect(r.answer, q).toMatch(/does not describe weaknesses/);
      expect(r.citations, q).toHaveLength(0);
    }
    expect(run).not.toHaveBeenCalled();
    for (const q of ["How reliable is electricity access in Kenya?", "Which countries have the most hydropower capacity?", "Energy security and import dependence in Japan"]) {
      expect((await answer(q, data, undefined)).answer, q).not.toMatch(/does not describe weaknesses/);
    }
  });

  it("includes report context as REPORT evidence", async () => {
    const run = vi.fn().mockResolvedValue({ response: "Retrieved data:\n- The report shows Alpha at 70% [1]." });
    const r = await answer("summarise the report findings", data, { run }, undefined, { title: "My report", text: "Alpha 70% in 2020." });
    expect(r.usedReport).toBe(true);
    expect(run.mock.calls[0][1].messages[1].content).toMatch(/\[1\] \(REPORT\) Report: My report/);
  });

  it("parses all Workers AI response shapes and strips reasoning", () => {
    expect(extractText({ response: "a" })).toBe("a");
    expect(extractText({ choices: [{ message: { content: "b" } }] })).toBe("b");
    expect(extractText({ output_text: "c" })).toBe("c");
    expect(extractText({ content: [{ type: "text", text: "d" }] })).toBe("d");
    expect(extractText({ result: { response: "e" } })).toBe("e");
    expect(stripThinking("<think>x</think> answer")).toBe("answer");
    expect(validateAnswer("short", 3)).toBeNull();
    expect(buildPrompt("q", [{ id: "x", type: "source", title: "T", text: "t [keywords: a]", source: "S" }])).toContain("(DATASET DESCRIPTION) T: t (Source: S)");
  });

  it("instructs the model to refuse vulnerability questions", () => { expect(SYSTEM_PROMPT).toMatch(/Never describe security weaknesses/); });
});

describe("POST /api/assistant", () => {
  it("returns a retrieval answer without an AI binding", async () => {
    const r = await onRequestPost(ctx({ question: "How is internet use changing in Indonesia?" }, {}, "2.2.2.2"));
    expect(r.status).toBe(200);
    const b = await r.json() as { mode: string; countries: string[] };
    expect(b.mode).toBe("retrieval");
    expect(b.countries).toEqual(["Indonesia"]);
    expect(r.headers.get("x-content-type-options")).toBe("nosniff");
  });
  it("validates content type, JSON, size, question and report", async () => {
    expect((await onRequestPost(ctx("{}", {}, "3.3.3.1", "text/plain"))).status).toBe(400);
    expect((await onRequestPost(ctx("{bad", {}, "3.3.3.2"))).status).toBe(400);
    expect((await onRequestPost(ctx({ question: "x".repeat(9000) }, {}, "3.3.3.3"))).status).toBe(413);
    expect((await onRequestPost(ctx({ question: "?" }, {}, "3.3.3.4"))).status).toBe(400);
    expect((await onRequestPost(ctx({ question: "valid question", report: "nope" }, {}, "3.3.3.5"))).status).toBe(400);
    expect((await assistantGet({} as never)).status).toBe(405);
  });
  it("rate-limits a client after 10 rapid questions", async () => {
    const codes: number[] = [];
    for (let i = 0; i < 12; i++) codes.push((await onRequestPost(ctx({ question: "electricity in Kenya" }, {}, "9.9.9.9"))).status);
    expect(codes.slice(0, 10).every(c => c === 200)).toBe(true);
    expect(codes[11]).toBe(429);
  });
  it("uses a configured AI binding and the AI_MODEL variable through the HTTP handler", async () => {
    const run = vi.fn().mockResolvedValue({ choices: [{ message: { content: "Retrieved data:\n- India 99.9% in 2024 [1].\nInterpretation:\nNear-universal access [2]." } }] });
    const r = await onRequestPost(ctx({ question: "electricity access in India" }, { AI: { run }, AI_MODEL: "@cf/test-model" }, "5.5.5.5"));
    expect(r.status).toBe(200);
    const b = await r.json() as { mode: string; model: string };
    expect(b.mode).toBe("ai");
    expect(b.model).toBe("@cf/test-model");
    expect(run).toHaveBeenCalledTimes(1);
    expect(run.mock.calls[0][0]).toBe("@cf/test-model");
  });
  it("falls back to retrieval through the HTTP handler when the configured AI fails, without leaking the error", async () => {
    const run = vi.fn().mockRejectedValue(new Error("INTERNAL_QUOTA_TOKEN_abc123"));
    const r = await onRequestPost(ctx({ question: "electricity access in India" }, { AI: { run } }, "6.6.6.6"));
    expect(r.status).toBe(200);
    const text = await r.text();
    expect(JSON.parse(text).mode).toBe("retrieval");
    expect(text).not.toMatch(/INTERNAL_QUOTA_TOKEN|abc123/);
  });
  it("does not echo environment secrets in any response", async () => {
    const r = await onRequestPost(ctx({ question: "electricity access in India" }, { AI: undefined, EXTRA_VAR: "CANARY_VALUE_SHOULD_NOT_APPEAR" }, "7.7.7.7"));
    expect(await r.text()).not.toMatch(/CANARY_VALUE/);
  });
  it("never leaks internal error details", async () => {
    const r = await onRequestPost(ctx({ question: "electricity in Kenya" }, { ASSETS: { fetch: async () => { throw new Error("SECRET_PATH /var/x"); } } }, "4.4.4.4"));
    expect(r.status).toBe(500);
    expect(await r.text()).not.toMatch(/SECRET|\/var/);
  });
});
