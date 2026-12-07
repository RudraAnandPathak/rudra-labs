import { describe, expect, it, vi } from "vitest";
import { airQuality, co2Daily, fires, parseBbox, parseFirmsCsv, parseNoaaDaily, pointClimate } from "../../server/live";
import { cached, errorResponse, fetchUpstream, rateLimit, UpstreamError } from "../../server/http";
import { ValidationError } from "../../src/lib/shared/validation";

const ok = (body: string | object, type = "text/plain") => new Response(typeof body === "string" ? body : JSON.stringify(body), { status: 200, headers: { "content-type": type } });
const q = (s: string) => new URLSearchParams(s);

describe("upstream fetching", () => {
  it("retries once on 503 then succeeds", async () => {
    const f = vi.fn().mockResolvedValueOnce(new Response("", { status: 503 })).mockResolvedValueOnce(ok("fine"));
    const r = await fetchUpstream("https://x", { fetcher: f });
    expect(await r.text()).toBe("fine");
    expect(f).toHaveBeenCalledTimes(2);
  });
  it("does not retry 404 and reports the upstream name", async () => {
    const f = vi.fn().mockResolvedValue(new Response("", { status: 404 }));
    await expect(fetchUpstream("https://x", { fetcher: f, name: "NOAA" })).rejects.toThrow(/NOAA returned HTTP 404/);
    expect(f).toHaveBeenCalledTimes(1);
  });
  it("times out slow upstreams", async () => {
    const f = (_: unknown, init?: RequestInit) => new Promise<Response>((_r, rej) => init?.signal?.addEventListener("abort", () => rej(Object.assign(new Error("aborted"), { name: "AbortError" }))));
    await expect(fetchUpstream("https://x", { fetcher: f as never, timeoutMs: 20, retries: 0, name: "Slow" })).rejects.toThrow(/did not respond/);
  });
  it("maps errors to safe HTTP responses", async () => {
    expect(errorResponse(new ValidationError("bad")).status).toBe(400);
    expect(errorResponse(new UpstreamError("down", "x")).status).toBe(502);
    const r = errorResponse(new Error("secret internals"));
    expect(r.status).toBe(500);
    expect(await r.text()).not.toContain("secret");
  });
  it("rate limiter blocks bursts and refills over time", () => {
    const k = "test-" + Math.random();
    for (let i = 0; i < 3; i++) expect(rateLimit(k, 3, 60, 0)).toBe(true);
    expect(rateLimit(k, 3, 60, 0)).toBe(false);
    expect(rateLimit(k, 3, 60, 1000)).toBe(true); // 1 token per second
  });
  it("cache wrapper passes through when the Cache API is absent", async () => {
    const r = await cached(new Request("https://t.dev/api/x"), "k", 60, async () => ok("v"));
    expect(await r.text()).toBe("v");
    expect(r.headers.get("x-terrapulse-cache")).toBe("MISS");
  });
});

describe("NOAA daily CO₂", () => {
  const csv = "# header\n# more\n2026,11,20,2026.885,426.12\n2026,11,21,2026.888,-999.99\n2026,11,22,2026.891,426.40\n";
  it("parses and drops missing values", () => {
    expect(parseNoaaDaily(csv)).toEqual([{ date: "2026-11-20", value: 426.12 }, { date: "2026-11-22", value: 426.4 }]);
  });
  it("returns latest value with attribution", async () => {
    const d = await co2Daily(vi.fn().mockResolvedValue(ok(csv)));
    expect(d.latest).toEqual({ date: "2026-11-22", value: 426.4 });
    expect(d.kind).toBe("observed");
  });
  it("fails on an empty file", async () => {
    await expect(co2Daily(vi.fn().mockResolvedValue(ok("# nothing\n")))).rejects.toThrow(/no valid rows/);
  });
});

describe("NASA POWER point climate", () => {
  const body = { geometry: { coordinates: [77.2, 28.6, 206] }, header: { fill_value: -999 },
    parameters: { T2M: { units: "C", longname: "Temperature at 2 Meters" }, PRECTOTCORR: { units: "mm/day", longname: "Precipitation Corrected" } },
    properties: { parameter: { T2M: { "202301": 12.4, "202302": -999, "202313": 24.7 }, PRECTOTCORR: { "202301": 0.9, "202313": 2.4 } } } };
  it("parses monthly and annual values, dropping fill values, and builds the right URL", async () => {
    const f = vi.fn().mockResolvedValue(ok(body, "application/json"));
    const d = await pointClimate(q("lat=28.6&lon=77.2"), f, new Date("2026-06-01T00:00:00Z"));
    expect(f.mock.calls[0][0]).toContain("start=2023&end=2025");
    expect(d.parameters.T2M.monthly).toEqual([["2023-01", 12.4]]);
    expect(d.parameters.T2M.annual).toEqual([[2023, 24.7]]);
    expect(d.location.elevation_m).toBe(206);
  });
  it("validates coordinates before any upstream call", async () => {
    const f = vi.fn();
    await expect(pointClimate(q("lat=95&lon=0"), f)).rejects.toThrow(ValidationError);
    expect(f).not.toHaveBeenCalled();
  });
});

describe("CAMS air quality", () => {
  it("maps variables and marks missing values as null", async () => {
    const f = vi.fn().mockResolvedValue(ok({ current: { time: "2026-11-26T12:00", pm2_5: 79.6, pm10: null, nitrogen_dioxide: 30, ozone: 50, carbon_monoxide: 600, sulphur_dioxide: 9 }, current_units: { pm2_5: "μg/m³" } }, "application/json"));
    const d = await airQuality(q("lat=28.6&lon=77.2"), f);
    expect(d.values.pm2_5.value).toBe(79.6);
    expect(d.values.pm10.value).toBeNull();
    expect(d.kind).toBe("modelled");
    expect(f.mock.calls[0][0]).toContain("domains=cams_global");
  });
});

describe("NASA FIRMS", () => {
  const csv = "latitude,longitude,bright_ti4,scan,track,acq_date,acq_time,satellite,instrument,confidence,version,bright_ti5,frp,daynight\n" +
    "-25.1,135.2,330.1,0.4,0.4,2026-11-25,0412,N20,VIIRS,n,2.0NRT,290.1,5.2,D\n" +
    "-25.2,135.3,340.1,0.4,0.4,2026-11-26,0412,N20,VIIRS,h,2.0NRT,291.1,12.0,D\n" +
    "999,135.3,340.1,0.4,0.4,2026-11-26,0412,N20,VIIRS,h,2.0NRT,291.1,12.0,D\n";
  it("validates bounding boxes", () => {
    expect(parseBbox("68,6,97,36")).toEqual([68, 6, 97, 36]);
    expect(() => parseBbox(null)).toThrow(/required/);
    expect(() => parseBbox("10,0,5,5")).toThrow(/west < east/);
    expect(() => parseBbox("-180,-90,180,90")).toThrow(/too large/);
    expect(() => parseBbox("a,b,c,d")).toThrow(/four numbers/);
  });
  it("parses detections, drops invalid coordinates and aggregates", () => {
    const d = parseFirmsCsv(csv);
    expect(d.count).toBe(2);
    expect(d.by_day).toEqual({ "2026-11-25": 1, "2026-11-26": 1 });
    expect(d.by_confidence).toEqual({ nominal: 1, high: 1 });
    expect(parseFirmsCsv("").count).toBe(0);
    expect(() => parseFirmsCsv("Invalid MAP_KEY.")).toThrow(/FIRMS rejected/);
  });
  it("reports awaiting_credentials without calling FIRMS when no key is configured", async () => {
    const f = vi.fn();
    const d = await fires(q("bbox=68,6,97,36&days=2"), undefined, f);
    expect(d.status).toBe("awaiting_credentials");
    expect(f).not.toHaveBeenCalled();
  });
  it("queries FIRMS with the key and caps days at 5", async () => {
    const f = vi.fn().mockResolvedValue(ok(csv));
    const d = await fires(q("bbox=130,-30,140,-20&days=3"), "KEY123", f);
    expect(f.mock.calls[0][0]).toBe("https://firms.modaps.eosdis.nasa.gov/api/area/csv/KEY123/VIIRS_NOAA20_NRT/130,-30,140,-20/3");
    expect(d.count).toBe(2);
    await expect(fires(q("bbox=130,-30,140,-20&days=9"), "KEY123", f)).rejects.toThrow(/between 1 and 5/);
  });
});
