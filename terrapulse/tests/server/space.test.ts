import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { apodToday, asteroidWeek, htmlToText, kpToG, parseApod, parseKp, parseNeoFeed, parseScales, pickOmm, satellites, SATELLITES, spaceWeather } from "../../server/space";
import type { FetchLike } from "../../server/http";

const jsonRes = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json" } });
const neo = JSON.parse(readFileSync("tests/fixtures/neows.json", "utf8"));

describe("APOD", () => {
  const item = {
    date: "2026-12-19", title: "Pinhole Panorama Solargraph", media_type: "image",
    explanation: "<strong>Explanation:</strong> <a href=\"x\">The annual drift</a> of the Sun&#039;s arc. It spans 354 days.<br><br><strong>Tomorrow's picture: </strong>a year of sunsets",
    credit: "<a href=\"https://instagram.com/x\">Anna Milovanova</a>", alt: "Fisheye projection", permalink: "https://science.nasa.gov/image-article/apod-x/",
    hdurl: "http://assets.science.nasa.gov/content/dam/science/cds/apod/apod/2026/december/x.jpg",
  };
  it("cleans HTML and drops the 'Tomorrow's picture' teaser", () => {
    const a = parseApod(item);
    expect(a.explanation).toBe("The annual drift of the Sun's arc. It spans 354 days.");
    expect(a.credit).toBe("Anna Milovanova");
    expect(a.image).toMatch(/^https:\/\/assets\.science\.nasa\.gov\//);
  });
  it("has no image URL for videos and strips scripts", () => {
    expect(parseApod({ ...item, media_type: "video" }).image).toBeNull();
    expect(htmlToText("a<script>alert(1)</script>b &amp; c")).toBe("a b & c");
  });
  it("fetches the latest entry", async () => {
    const f: FetchLike = async url => { expect(String(url)).toContain("apod-basic?per_page=1"); return jsonRes([item]); };
    expect((await apodToday(f)).title).toBe("Pinhole Panorama Solargraph");
  });
});

describe("asteroids", () => {
  it("parses NeoWs, skips entries without an approach and sorts by time", () => {
    const list = parseNeoFeed(neo);
    expect(list.map(a => a.name)).toEqual(["2018 FQ4", "2014 XU6", "2015 MN116"]);
    expect(list[0].miss_ld).toBeCloseTo(16.67, 1);
    expect(list[1].url).toMatch(/^https:/);
  });
  it("summarises the week and hides the API key in errors", async () => {
    const f: FetchLike = async url => { expect(String(url)).toContain("start_date=2026-12-19&end_date=2026-12-25"); return jsonRes(neo); };
    const w = await asteroidWeek("SECRETKEY", f, new Date("2026-12-19T12:00:00Z"));
    expect(w.count).toBe(3);
    expect(w.closest).toBe("3802084");
    expect(w.biggest).toBe("3723816");
    expect(w.hazardous).toBe(1);
    const bad: FetchLike = async () => new Response("no", { status: 403 });
    await expect(asteroidWeek("SECRETKEY", bad)).rejects.not.toThrow(/SECRETKEY/);
  });
  it("uses DEMO_KEY when no key is set", async () => {
    let seen = "";
    await asteroidWeek(undefined, async url => { seen = String(url); return jsonRes(neo); });
    expect(seen).toContain("api_key=DEMO_KEY");
  });
});

describe("space weather", () => {
  it("maps Kp to NOAA G levels", () => {
    expect([0, 4.67, 5, 6.33, 7, 8, 9].map(kpToG)).toEqual([0, 0, 1, 2, 3, 4, 5]);
  });
  it("reads both SWPC Kp formats", () => {
    expect(parseKp([{ time_tag: "2026-12-19T12:00:00", Kp: 0.67, a_running: 3 }])).toEqual([{ time: "2026-12-19T12:00", kp: 0.67 }]);
    expect(parseKp([["time_tag", "Kp", "a_running"], ["2026-12-19 12:00:00.000", "2.33", "9"]])).toEqual([{ time: "2026-12-19T12:00", kp: 2.33 }]);
  });
  it("reads the NOAA scales and builds a summary", async () => {
    const scales = { "0": { DateStamp: "2026-12-19", G: { Scale: "0" }, S: { Scale: "0" }, R: { Scale: "0" } }, "1": { DateStamp: "2026-12-20", G: { Scale: "1" }, S: { Scale: null }, R: { Scale: null } }, "-1": { DateStamp: "2026-12-18", G: { Scale: "0" } } };
    expect(parseScales(scales).map(s => s.date)).toEqual(["2026-12-18", "2026-12-19", "2026-12-20"]);
    const kp = Array.from({ length: 70 }, (_, i) => ({ time_tag: `2026-12-${String(10 + Math.floor(i / 8)).padStart(2, "0")}T${String((i % 8) * 3).padStart(2, "0")}:00:00`, Kp: i === 65 ? 5.33 : 1 }));
    const f: FetchLike = async url => (String(url).includes("k-index") ? jsonRes(kp) : jsonRes(scales));
    const sw = await spaceWeather(f);
    expect(sw.kp).toHaveLength(56);
    expect(sw.max24).toBe(5.33);
    expect(sw.max24_g).toBe(1);
  });
});

describe("satellites", () => {
  const omm = (n: number) => [{ OBJECT_NAME: `SAT ${n}`, OBJECT_ID: "x", EPOCH: "2026-12-19T03:01:34.896576", MEAN_MOTION: 15.49, ECCENTRICITY: 0.0006, INCLINATION: 51.6, RA_OF_ASC_NODE: 104.7, ARG_OF_PERICENTER: 144, MEAN_ANOMALY: 216, NORAD_CAT_ID: n, BSTAR: 7e-5, MEAN_MOTION_DOT: 3e-5, MEAN_MOTION_DDOT: 0, EXTRA: "dropped" }];
  it("keeps only orbital element fields", () => {
    expect(pickOmm(omm(1)[0])).not.toHaveProperty("EXTRA");
    expect(pickOmm({} as Record<string, unknown>)).toBeNull();
  });
  it("uses group requests one at a time, fills gaps with single requests and lists the missing ones", async () => {
    const calls: string[] = [];
    const f: FetchLike = async url => {
      const q = new URL(String(url)).searchParams;
      calls.push(q.get("GROUP") ?? `CATNR=${q.get("CATNR")}`);
      if (q.get("GROUP") === "stations") return jsonRes(omm(25544));
      if (q.get("GROUP") === "weather") return jsonRes([...omm(43013), ...omm(37849), ...omm(99999)]);
      if (q.get("GROUP") === "resource") return new Response("busy", { status: 403 });
      const n = Number(q.get("CATNR"));
      return n === 25994 ? new Response("No GP data found", { status: 200 }) : jsonRes(omm(n));
    };
    const r = await satellites(f);
    expect(calls.slice(0, 3)).toEqual(["stations", "weather", "resource"]);
    expect(r.satellites).toHaveLength(SATELLITES.length - 1);
    expect(r.missing).toEqual(["Terra"]);
    expect(r.satellites.map(s => s.catnr)).not.toContain(99999);
  });
  it("explains the failure when nothing can be fetched", async () => {
    await expect(satellites(async () => new Response("no", { status: 403 }))).rejects.toThrow(/HTTP 403/);
  });
});
