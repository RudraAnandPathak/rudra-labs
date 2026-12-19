import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { explainApod, explainSeries, parseExplanation } from "../../server/explain";
import type { FetchLike } from "../../server/http";
import { allowedNumbersFromFacts, seriesFacts } from "../../src/lib/shared/student";
import type { Series } from "../../src/lib/shared/types";

const s: Series = JSON.parse(readFileSync("public/data/series/sea_ice_arctic.json", "utf8"));
const facts = seriesFacts(s, "National Snow and Ice Data Center");
const gem = (text: string): FetchLike => async (_url, init) => {
  const body = JSON.parse(String(init?.body));
  expect(body.generationConfig.responseMimeType).toBe("application/json");
  return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] }, finishReason: "STOP" }] }), { status: 200, headers: { "content-type": "application/json" } });
};
const good = JSON.stringify({ what: "This chart shows how much of the Arctic Ocean is covered by ice each September.", meaning: "It fell from 7.05 million km² in 1979 to 4.81 million km² in 2026.", compare: "Imagine a big ice-rink that gets smaller every few winters." });

describe("explainSeries", () => {
  it("uses the AI answer when every number is in the data", async () => {
    const r = await explainSeries(facts, "en", { apiKey: "k", fetcher: gem(good) });
    expect(r.source).toBe("ai");
    expect(r.explanation.meaning).toContain("4.81");
  });
  it("falls back to the template when the AI invents a number", async () => {
    const bad = JSON.stringify({ what: "Arctic ice.", meaning: "It shrinks 13 percent each decade and will vanish by 2040.", compare: "Like ice cream melting." });
    const r = await explainSeries(facts, "en", { apiKey: "k", fetcher: gem(bad) });
    expect(r.source).toBe("template");
    expect(r.explanation.meaning).toContain("4.81");
  });
  it("falls back when Gemini fails or no key is set", async () => {
    const down: FetchLike = async () => new Response("{}", { status: 500 });
    expect((await explainSeries(facts, "hi", { apiKey: "k", fetcher: down, timeoutMs: 1000 })).source).toBe("template");
    const r = await explainSeries(facts, "hi", null);
    expect(r.source).toBe("template");
    expect(r.explanation.meaning).toContain("घटा है");
  });
  it("rejects malformed JSON, missing fields and Devanagari digits", () => {
    const allowed = allowedNumbersFromFacts(facts);
    expect(parseExplanation("not json", allowed)).toBeNull();
    expect(parseExplanation(JSON.stringify({ what: "x", meaning: "y" }), allowed)).toBeNull();
    expect(parseExplanation(JSON.stringify({ what: "बर्फ़", meaning: "यह ४.८१ है", compare: "ठीक" }), allowed)).toBeNull();
    expect(parseExplanation("```json\n" + good + "\n```", allowed)).not.toBeNull();
  });
});

describe("explainApod", () => {
  const apod = { date: "2026-12-19", title: "Pinhole Panorama Solargraph", explanation: "A solargraph compresses 354 days of the Sun's path into one frame. It was made with pinholes.", credit: "Anna Milovanova", media_type: "image", image: null, page: "", alt: "" };
  it("accepts numbers from NASA's text and rejects others", async () => {
    const ok = JSON.stringify({ what: "A photo of the Sun's path over 354 days.", meaning: "Each line is one day of the Sun crossing the sky.", compare: "Like a long-exposure photo of car lights at night." });
    expect((await explainApod(apod, "en", { apiKey: "k", fetcher: gem(ok) })).source).toBe("ai");
    const bad = JSON.stringify({ what: "The Sun is 150 million km away.", meaning: "x y z", compare: "a b c" });
    expect((await explainApod(apod, "en", { apiKey: "k", fetcher: gem(bad) })).source).toBe("template");
  });
});
