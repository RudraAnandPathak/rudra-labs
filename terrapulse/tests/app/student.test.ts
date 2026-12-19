import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { findTerm, GLOSSARY, segmentText } from "../../src/lib/glossary";
import {
  allowedNumbersFromFacts, apodTemplate, buildQuiz, fmtValue, numbersAreGrounded, seriesFacts, shuffle, templateExplanation, timeLabel,
} from "../../src/lib/shared/student";
import type { Series } from "../../src/lib/shared/types";
import { asteroidQuiz } from "../../src/lib/space";

const series = (id: string): Series => JSON.parse(readFileSync(`public/data/series/${id}.json`, "utf8"));
const ALL = ["gistemp_global", "gistemp_global_monthly", "co2_mlo", "co2_mlo_growth", "ch4_global", "n2o_global", "noaa_ocean", "noaa_land", "sea_level", "sea_ice_arctic", "ocean_ph"];

describe("seriesFacts", () => {
  it("reads first, latest and direction from the data", () => {
    const f = seriesFacts(series("sea_ice_arctic"), "National Snow and Ice Data Center");
    expect(f.first).toEqual({ t: 1979, v: 7.05 });
    expect(f.latest.v).toBe(4.81);
    expect(f.direction).toBe("down");
    expect(seriesFacts(series("co2_mlo")).direction).toBe("up");
  });
  it("formats values and times for students", () => {
    expect(fmtValue(426.71)).toBe("426.7");
    expect(fmtValue(1936.4)).toBe("1,936");
    expect(fmtValue(-0.172)).toBe("-0.17");
    expect(timeLabel("2026-10")).toBe("Oct 2026");
    expect(timeLabel("2020-Q4")).toBe("2020 Q4");
  });
});

describe("buildQuiz", () => {
  for (const id of ALL) for (const lang of ["en", "hi"] as const) {
    it(`${id} (${lang}) has three valid questions with the right answer marked`, () => {
      const s = series(id);
      const f = seriesFacts(s, "NOAA Global Monitoring Laboratory");
      const q = buildQuiz(f, lang);
      expect(q).toHaveLength(3);
      for (const x of q) {
        expect(x.options.length).toBeGreaterThanOrEqual(3);
        expect(new Set(x.options).size).toBe(x.options.length);
        expect(x.answer).toBeGreaterThanOrEqual(0);
        expect(x.answer).toBeLessThan(x.options.length);
      }
      expect(q[1].options[q[1].answer]).toBe(`${fmtValue(f.latest.v)} ${f.unit.replace(/\s*anomaly$/, "").replace(/\s*\(relative to[^)]*\)/, "").trim()}`);
      expect(q[2].options[q[2].answer]).toBe("NOAA Global Monitoring Laboratory");
      const dir = { up: lang === "hi" ? "बढ़ा है" : "It went up", down: lang === "hi" ? "घटा है" : "It went down", flat: lang === "hi" ? "लगभग उतना ही रहा" : "It stayed about the same" }[f.direction];
      expect(q[0].options[q[0].answer]).toBe(dir);
    });
  }
  it("is deterministic", () => {
    const f = seriesFacts(series("gistemp_global"), "NASA Goddard Institute for Space Studies");
    expect(buildQuiz(f, "en")).toEqual(buildQuiz(f, "en"));
  });
  it("shuffle keeps track of the correct option", () => {
    const r = shuffle(["a", "b", "c", "d"], 2, "seed");
    expect(r.options[r.answer]).toBe("c");
  });
});

describe("template explanations", () => {
  it("only mention numbers that are in the data, in both languages", () => {
    for (const id of ALL) for (const lang of ["en", "hi"] as const) {
      const f = seriesFacts(series(id));
      const e = templateExplanation(f, lang);
      for (const k of ["what", "meaning", "compare"] as const) {
        expect(e[k].length).toBeGreaterThan(20);
        expect(numbersAreGrounded(e[k], allowedNumbersFromFacts(f)), `${id} ${lang} ${k}: ${e[k]}`).toBe(true);
      }
    }
  });
  it("APOD fallback quotes NASA's first sentences", () => {
    const e = apodTemplate({ title: "Pinhole Panorama", credit: "Anna", explanation: "The Sun moves. It is captured here. More text." }, "en");
    expect(e.meaning).toContain("The Sun moves. It is captured here.");
  });
});

describe("number guard", () => {
  const f = seriesFacts(series("sea_ice_arctic"));
  const allowed = allowedNumbersFromFacts(f);
  it("accepts numbers from the data, rounded, and small counting numbers", () => {
    expect(numbersAreGrounded("It fell from 7.05 to 4.81 million km² between 1979 and 2026.", allowed)).toBe(true);
    expect(numbersAreGrounded("About 2.2 million km² less, over 3 seasons.", allowed)).toBe(true);
  });
  it("rejects invented numbers", () => {
    expect(numbersAreGrounded("Ice is shrinking 13% per decade.", allowed)).toBe(false);
    expect(numbersAreGrounded("By 2050 the Arctic will be ice-free.", allowed)).toBe(false);
  });
});

describe("glossary", () => {
  it("has a definition in both languages for every term", () => {
    for (const g of GLOSSARY) { expect(g.def.en.length).toBeGreaterThan(20); expect(g.def.hi.length).toBeGreaterThan(20); expect(g.term.hi).toBeTruthy(); }
    expect(new Set(GLOSSARY.map(g => g.id)).size).toBe(GLOSSARY.length);
  });
  it("marks each term once and keeps the text intact", () => {
    const text = "The anomaly is measured against a baseline. Another anomaly appears. CO2 is in ppm, not ppb.";
    const segs = segmentText(text);
    expect(segs.map(s => s.text).join("")).toBe(text);
    expect(segs.filter(s => s.termId).map(s => s.termId)).toEqual(["anomaly", "baseline", "co2", "ppm", "ppb"]);
  });
  it("does not match inside other words", () => {
    expect(segmentText("graph phone modelling").filter(s => s.termId)).toHaveLength(0);
    expect(findTerm("kp")?.term.en).toBe("Kp index");
  });
});

describe("asteroid quiz", () => {
  it("marks the closest asteroid as the answer", () => {
    const w = {
      period: { start: "2026-12-19", end: "2026-12-25" }, count: 3, hazardous: 0, closest: "b", biggest: "a", lunar_distance_km: 384400, source: "", source_url: "", note: "",
      asteroids: [
        { id: "a", name: "Far One", when: "", epoch: 1, miss_km: 4e7, miss_ld: 104, speed_kms: 20, size_min_m: 40, size_max_m: 90, hazardous: false, url: null },
        { id: "b", name: "Near One", when: "", epoch: 2, miss_km: 6.4e6, miss_ld: 16.7, speed_kms: 10, size_min_m: 10, size_max_m: 22, hazardous: false, url: null },
        { id: "c", name: "Mid One", when: "", epoch: 3, miss_km: 3e7, miss_ld: 80, speed_kms: 30, size_min_m: 300, size_max_m: 660, hazardous: true, url: null },
      ],
    };
    for (const lang of ["en", "hi"] as const) {
      const q = asteroidQuiz(w, lang);
      expect(q[0].options[q[0].answer]).toBe("Near One");
      expect(q[1].options[q[1].answer]).toMatch(/384,400|3,84,400/);
    }
  });
});
