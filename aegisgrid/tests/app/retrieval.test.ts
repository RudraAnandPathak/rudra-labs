import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { baseDocs, bm25, countryDocs, detectCountries, fallbackAnswer, retrieve, tokenize } from "../../src/lib/shared/retrieval";
import { COUNTRY_INDICATORS as CLIENT } from "../../src/lib/assistantClient";
import { COUNTRY_INDICATORS as SERVER } from "../../server/assistant";
import type { Catalog, CountryIndex, Fact, Indicator, ProjectsFile } from "../../src/lib/shared/types";

const load = <T>(p: string): T => JSON.parse(readFileSync(`public/data/${p}`, "utf8"));
const countries = load<CountryIndex>("countries.json").countries;

describe("retrieval for the research assistant", () => {
  it("tokenises, removes stop words and light-stems plurals", () => {
    expect(tokenize("What are the Indicators for Power Plants?")).toEqual(["power", "plant"]);
  });
  it("detects countries by World Bank name, short name and alias", () => {
    const names = (q: string) => detectCountries(q, countries).map(c => c.iso3).sort();
    expect(names("Compare India and Nigeria")).toEqual(["IND", "NGA"]);
    expect(names("electricity in Egypt")).toEqual(["EGY"]);
    expect(names("Is the USA ahead of the UK?")).toEqual(["GBR", "USA"]);
    expect(names("Explain basic water services")).toEqual([]);
  });
  it("BM25 ranks the matching explainer first", () => {
    const docs = baseDocs([], []);
    expect(bm25("safely managed drinking water ladder", docs)[0].doc.id).toMatch(/water/);
  });
  it("country documents carry value, unit, year and source; gaps are reported", () => {
    const ken = countries.find(c => c.iso3 === "KEN")!;
    const inds = ["elec_access", "rail_km"].map(i => load<Indicator>(`indicators/${i}.json`));
    const docs = countryDocs(ken, inds, load<ProjectsFile>("projects.json").projects);
    const e = docs.find(d => d.id === "KEN_elec_access")!;
    expect(e.text).toMatch(/Kenya: Access to electricity was [\d.]+ % of population in 20\d\d\./);
    expect(e.source).toContain("World Bank");
    expect(docs.some(d => d.id === "KEN_projects")).toBe(true);
  });
  it("retrieve + fallback answer cites only retrieved evidence and works without AI", () => {
    const base = baseDocs(load<Fact[]>("facts.json"), load<Catalog>("catalog.json").sources);
    const ind = countries.find(c => c.iso3 === "IND")!;
    const cd = countryDocs(ind, ["elec_access", "internet_users"].map(i => load<Indicator>(`indicators/${i}.json`)));
    const docs = retrieve("electricity access in India", base, cd);
    expect(docs[0].id).toBe("IND_elec_access");
    const a = fallbackAnswer("electricity access in India", docs);
    const cites = [...a.matchAll(/\[(\d+)\]/g)].map(m => +m[1]);
    expect(cites.length).toBeGreaterThan(0);
    expect(Math.max(...cites)).toBeLessThanOrEqual(docs.length);
    expect(a).toContain("without AI interpretation");
  });
  it("report context is retrieved first when provided", () => {
    const docs = retrieve("summarise my report", baseDocs([], []), [], { id: "report", type: "report", title: "Report: X", text: "Alpha 70%", source: "AegisGrid" });
    expect(docs[0].id).toBe("report");
  });
  it("client and server load the same country indicators", () => { expect(CLIENT).toEqual(SERVER); });
});
