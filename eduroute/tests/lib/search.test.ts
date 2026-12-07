import { describe, expect, it } from "vitest";
import { ix } from "../helpers";
import { autocomplete, completeness, DEFAULT_SCHOLARSHIP_FILTERS, DEFAULT_UNI_FILTERS, filterScholarships, filterUniversities, globalSearch, minAnnualTuition } from "../../src/lib/search";

const f = (o: object) => filterUniversities(ix, { ...DEFAULT_UNI_FILTERS, ...o });
describe("global search", () => {
  it("finds a university by name, ignoring case and accents", () => {
    expect(globalSearch(ix, "DELFT")[0]).toMatchObject({ kind: "university", id: "delft" });
    expect(globalSearch(ix, "sao paulo")[0]).toMatchObject({ id: "usp" });
    expect(globalSearch(ix, "montreal")[0]).toMatchObject({ id: "mcgill" });
  });
  it("finds a university by common abbreviation", () => {
    expect(globalSearch(ix, "TUM")[0]).toMatchObject({ kind: "university", id: "tum" });
    expect(globalSearch(ix, "mit")[0]).toMatchObject({ id: "mit" });
  });
  it("does not match a short token inside an unrelated word", () => {
    expect(globalSearch(ix, "tum").some((h) => /quantum/i.test(h.title))).toBe(false);
  });
  it("finds programmes and links them to their university", () => {
    const h = globalSearch(ix, "robotics").find((x) => x.kind === "program")!;
    expect(h.universityId).toBe("delft");
  });
  it("finds scholarships by name and provider", () => {
    expect(globalSearch(ix, "rhodes").some((h) => h.kind === "scholarship" && h.id === "rhodes")).toBe(true);
    expect(globalSearch(ix, "gates cambridge")[0]).toMatchObject({ kind: "scholarship", id: "gates-cambridge" });
  });
  it("requires every word to match and returns nothing for gibberish or blanks", () => {
    expect(globalSearch(ix, "zzqxv")).toEqual([]);
    expect(globalSearch(ix, "   ")).toEqual([]);
    expect(globalSearch(ix, "delft zzqxv")).toEqual([]);
  });
  it("autocomplete respects the limit and ranks name matches first", () => {
    const a = autocomplete(ix, "uni", 5); expect(a.length).toBeLessThanOrEqual(5);
    expect(autocomplete(ix, "toronto")[0].id).toBe("toronto");
  });
});
describe("university filters", () => {
  it("returns everything with default filters", () => expect(f({})).toHaveLength(ix.data.universities.length));
  it("filters by country (multiple)", () => {
    expect(f({ countries: ["NL"] }).map((u) => u.id)).toEqual(["delft", "amsterdam"]);
    expect(f({ countries: ["NL", "FI"] }).map((u) => u.id)).toEqual(expect.arrayContaining(["delft", "amsterdam", "aalto"]));
    expect(f({ countries: ["NL", "FI"] }).every((u) => ["NL", "FI"].includes(u.countryCode))).toBe(true);
  });
  it("filters by public/private using only recorded types", () => {
    expect(f({ type: "private" }).every((u) => u.type === "private")).toBe(true);
    expect(f({ type: "public" }).some((u) => u.id === "tum")).toBe(false); // TUM's type is unavailable, so it is not guessed
  });
  it("filters by degree level using any recorded fact for that level", () => {
    const m = f({ level: "masters" }).map((u) => u.id);
    expect(m).toContain("delft"); expect(m).toContain("cambridge"); expect(m).not.toContain("harvard");
    expect(f({ level: "doctoral" }).map((u) => u.id)).toEqual([]);
  });
  it("filters by derived subject area and level together", () => {
    const cs = f({ subject: "Computer Science & Data" }).map((u) => u.id);
    expect(cs).toEqual(expect.arrayContaining(["delft", "harvard", "cambridge"]));
    expect(f({ subject: "Computer Science & Data", level: "masters" }).map((u) => u.id)).toEqual(["delft"]);
  });
  it("filters by tuition cap in one currency and drops universities without tuition data", () => {
    const eur = f({ currency: "EUR", maxTuition: 30000 }).map((u) => u.id);
    expect(eur).toEqual(expect.arrayContaining(["tum", "aalto", "delft"]));
    expect(eur).not.toContain("mit"); expect(eur).not.toContain("oxford");
    expect(f({ currency: "EUR", maxTuition: 5000 }).map((u) => u.id)).toEqual(["tum"]); // semester fees counted x2: min 2000*2 = 4000
    expect(f({ currency: "EUR", maxTuition: 100 })).toEqual([]);
  });
  it("ignores the statutory (EU) rate when computing the international minimum", () => {
    expect(minAnnualTuition(ix, "delft", "EUR", "masters")).toBe(25633);
  });
  it("filters by linked scholarship", () => {
    const ids = f({ scholarshipOnly: true }).map((u) => u.id);
    expect(ids).toEqual(expect.arrayContaining(["oxford", "cambridge", "mit", "harvard"])); expect(ids).not.toContain("tum");
  });
  it("text search matches name, city, country and programme text", () => {
    expect(f({ q: "munich" }).map((u) => u.id)).toEqual(["tum"]);
    expect(f({ q: "neuroscience" }).map((u) => u.id)).toEqual(["harvard"]);
    expect(f({ q: "kingdom" }).length).toBeGreaterThanOrEqual(4);
  });
  it("sorts by name both ways", () => {
    const a = f({ sort: "name", dir: "asc" }).map((u) => u.name), d = f({ sort: "name", dir: "desc" }).map((u) => u.name);
    expect(a).toEqual([...a].sort((x, y) => x.localeCompare(y))); expect(d).toEqual([...a].reverse());
  });
  it("sorts by tuition with unknown tuition last in both directions", () => {
    for (const dir of ["asc", "desc"] as const) {
      const r = f({ sort: "tuition", dir, currency: "EUR" }); const vals = r.map((u) => minAnnualTuition(ix, u.id, "EUR"));
      const firstNull = vals.findIndex((v) => v === null); expect(vals.slice(firstNull).every((v) => v === null)).toBe(true);
      const known = vals.filter((v): v is number => v !== null); expect(known).toEqual([...known].sort((x, y) => (dir === "asc" ? x - y : y - x)));
    }
  });
  it("sorts by established year with unknown last", () => {
    const r = f({ sort: "established", dir: "asc" }); expect(r[0].established!).toBeLessThanOrEqual(r[1].established!);
  });
  it("sorts by record coverage", () => {
    const r = f({ sort: "completeness", dir: "desc" }); expect(completeness(ix, r[0]).score).toBeGreaterThanOrEqual(completeness(ix, r.at(-1)!).score);
  });
});
describe("completeness", () => {
  it("counts what is on file and lists what is missing", () => {
    const tum = completeness(ix, ix.universityById.get("tum")!); expect(tum.present).toEqual(expect.arrayContaining(["Tuition", "English requirements"]));
    expect(tum.missing).toContain("Programmes");
    const naked = completeness(ix, ix.universityById.get("metu")!); expect(naked.score).toBe(0);
  });
});
describe("scholarship filters", () => {
  const s = (o: object) => filterScholarships(ix, { ...DEFAULT_SCHOLARSHIP_FILTERS, ...o });
  it("defaults to all", () => { expect(s({}).length).toBeGreaterThanOrEqual(9); expect(s({}).map((x) => x.id)).toEqual(expect.arrayContaining(["rhodes", "erasmus-mundus", "harvard-financial-aid"])); });
  it("filters by category (all selected must match)", () => {
    expect(s({ categories: ["fully_funded"] }).map((x) => x.id)).toEqual(expect.arrayContaining(["erasmus-mundus", "gates-cambridge", "rhodes"]));
    const both = s({ categories: ["fully_funded", "government"] });
    expect(both.map((x) => x.id)).toContain("erasmus-mundus");
    expect(both.every((x) => x.categories.includes("fully_funded") && x.categories.includes("government"))).toBe(true);
  });
  it("filters by level, study country, university, need and merit", () => {
    expect(s({ level: "bachelors" }).map((x) => x.id)).toEqual(expect.arrayContaining(["mit-financial-aid", "ubc-international-scholars"]));
    expect(s({ level: "doctoral" }).map((x) => x.id)).toEqual(expect.arrayContaining(["gates-cambridge", "knight-hennessy", "rhodes"]));
    expect(s({ hostCountry: "GB" }).length).toBeGreaterThanOrEqual(3); expect(s({ universityId: "mit" })).toHaveLength(1);
    expect(s({ need: true }).map((x) => x.id)).toEqual(expect.arrayContaining(["harvard-financial-aid", "mit-financial-aid"])); expect(s({ merit: true }).map((x) => x.id)).toContain("aalto-tuition-waiver");
  });
  it("nationality only removes scholarships that explicitly exclude it", () => {
    expect(s({ nationality: "GB" }).map((x) => x.id)).not.toContain("gates-cambridge");
    expect(s({ nationality: "IN" }).map((x) => x.id)).toContain("gates-cambridge");
    expect(s({ nationality: "IN" })).toHaveLength(s({}).length);
  });
  it("searches names, providers and eligibility text", () => {
    expect(s({ q: "commonwealth" }).map((x) => x.id)).toEqual(["csc-commonwealth-masters"]); expect(s({ q: "mundus" })).toHaveLength(1); expect(s({ q: "nonexistentthing" })).toEqual([]);
  });
  it("sorts by deadline with unknown last", () => { const r = s({ sort: "deadline" }); expect(r[0].deadlineIso).not.toBeNull(); expect(r.at(-1)!.deadlineIso).toBeNull(); });
});
