import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { baseDocs, bm25, countryFactSheet, detectCountries, fallbackAnswer, retrieve, tokenize, type Doc } from "../../src/lib/shared/retrieval";
import { KNOWLEDGE } from "../../src/lib/shared/knowledge";
import type { Catalog, CountryInfo, Fact, Indicator } from "../../src/lib/shared/types";

const load = <T>(p: string): T => JSON.parse(readFileSync(`public/data/${p}`, "utf8"));
const countries = load<CountryInfo[]>("geo/countries-index.json");
const catalog = load<Catalog>("catalog.json");
const facts = load<Fact[]>("facts.json");

describe("assistant retrieval", () => {
  it("tokenises, removes stop words and light-stems plurals", () => {
    expect(tokenize("What are the forests of India?")).toEqual(["forest", "india"]);
  });

  it("BM25 ranks the methane explainer first for a methane question", () => {
    const top = bm25("what does methane concentration indicate", baseDocs(facts, catalog.sources), 3);
    expect(top[0].doc.id).toBe("k_methane");
  });

  it("detects countries by name and alias, preferring the longest match", () => {
    expect(detectCountries("Compare India and Brazil", countries).map(c => c.iso3).sort()).toEqual(["BRA", "IND"]);
    expect(detectCountries("forest loss in Nigeria", countries).map(c => c.iso3)).toEqual(["NGA"]);
    expect(detectCountries("wildfires in the USA", countries).map(c => c.iso3)).toEqual(["USA"]);
    expect(detectCountries("global methane", countries)).toEqual([]);
  });

  it("builds source-attributed country fact sheets from real snapshots", () => {
    const fs = load<Indicator>("indicators/forest_share.json");
    const india = countries.find(c => c.iso3 === "IND")!;
    const docs = countryFactSheet(india, { forest_share: fs }, catalog.sources);
    expect(docs).toHaveLength(1);
    const last = fs.data.IND[fs.data.IND.length - 1];
    expect(docs[0].text).toContain(String(last[0]));
    expect(docs[0].text).toContain(last[1].toFixed(2));
    expect(docs[0].source).toMatch(/Food and Agriculture/);
  });

  it("retrieves a balanced core set for general country comparisons", () => {
    const inds = Object.fromEntries(["temperature_anomaly", "forest_share", "pm25", "water_stress"].map(i => [i, load<Indicator>(`indicators/${i}.json`)]));
    const c = ["IND", "BRA"].map(i => countries.find(x => x.iso3 === i)!);
    const cd = c.flatMap(x => countryFactSheet(x, inds, catalog.sources));
    const docs = retrieve("Compare environmental indicators between India and Brazil", baseDocs(facts, catalog.sources), cd);
    const ids = docs.map(d => d.id);
    for (const i of ["IND_temperature_anomaly", "BRA_temperature_anomaly", "IND_forest_share", "BRA_pm25"]) expect(ids).toContain(i);
  });

  it("fallback answer separates data and explanations and cites every item", () => {
    const docs: Doc[] = [
      { id: "a", type: "data", title: "A", text: "Value is 5.", source: "S" },
      { id: "b", type: "explanation", title: "B", text: "Because physics. [keywords: x]", source: "T" },
    ];
    const a = fallbackAnswer("q", docs);
    expect(a).toMatch(/Retrieved data:\n• Value is 5\. \[1\]/);
    expect(a).toMatch(/Scientific background:\n• B: Because physics\. \[2\]/);
    expect(a).not.toMatch(/keywords/);
    expect(fallbackAnswer("zzz", [])).toMatch(/found no datasets/);
  });

  it("every knowledge note has a reference URL", () => {
    for (const k of KNOWLEDGE) expect(k.refUrl).toMatch(/^https:\/\//);
  });
});
