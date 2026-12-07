import { afterEach, describe, expect, it, vi } from "vitest";
import * as health from "../../functions/api/health";
import * as crops from "../../functions/api/crops/recommend";
import * as soil from "../../functions/api/soil/analyze";
import * as soilExtract from "../../functions/api/soil/extract";
import * as plant from "../../functions/api/plant/diagnose";
import * as weather from "../../functions/api/weather/index";
import * as geocode from "../../functions/api/weather/geocode";
import * as irrigation from "../../functions/api/irrigation/calculate";
import * as fert from "../../functions/api/fertilizer/calculate";
import * as market from "../../functions/api/market/prices";
import * as schemes from "../../functions/api/schemes/index";
import * as eligibility from "../../functions/api/schemes/check-eligibility";
import * as calendar from "../../functions/api/calendar/generate";
import * as chat from "../../functions/api/assistant/chat";
import * as economics from "../../functions/api/economics/calculate";
import * as reports from "../../functions/api/reports/generate";
import * as farm from "../../functions/api/farm/analyze";

type Handler = (ctx: any) => Promise<Response>;
let n = 0;
const ip = () => `10.1.0.${++n}`;
const KEY = { GEMINI_API_KEY: "test-key-0123456789" };
const area = { value: 1, unit: "hectare" };

async function post(h: Handler, body: unknown, env: Record<string, unknown> = {}, headers: Record<string, string> = {}) {
  const request = new Request("https://km.test/api/x", { method: "POST", headers: { "content-type": "application/json", "cf-connecting-ip": ip(), ...headers }, body: typeof body === "string" ? body : JSON.stringify(body) });
  const res = await h({ request, env });
  return { res, json: (await res.json()) as any };
}
async function get(h: Handler, qs: string, env: Record<string, unknown> = {}) {
  const res = await h({ request: new Request(`https://km.test/api/x?${qs}`, { headers: { "cf-connecting-ip": ip() } }), env });
  return { res, json: (await res.json()) as any };
}
function stubFetch(handler: (url: string, init?: any) => Response | Promise<Response>) {
  const calls: { url: string; init: any }[] = [];
  vi.stubGlobal("fetch", async (url: string, init: any) => { calls.push({ url, init }); return handler(url, init); });
  return calls;
}
const gemini = (reply: unknown) => stubFetch(() => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: typeof reply === "string" ? reply : JSON.stringify(reply) }] } }] }), { status: 200 }));
afterEach(() => vi.unstubAllGlobals());

const JPEG_B64 = btoa(String.fromCharCode(0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0, 1));

describe("health", () => {
  it("reports status without leaking secrets", async () => {
    const j = await ((health.onRequestGet as any)({ env: KEY }) as Promise<Response>).then((r) => r.json());
    expect(j).toMatchObject({ ok: true, service: "krishimitra", ai: { configured: true } });
    expect(JSON.stringify(j)).not.toContain("test-key");
    expect((await ((health.onRequestGet as any)({ env: {} }) as Promise<Response>).then((r) => r.json())).ai.configured).toBe(false);
  });
});

describe("calculator routes", () => {
  it("crops/recommend returns ranked crops", async () => {
    const { res, json } = await post(crops.onRequestPost as Handler, { season: "rabi", soilType: "alluvial", water: "assured", state: "Uttar Pradesh" });
    expect(res.status).toBe(200);
    expect(json.result.results.length).toBeGreaterThan(0);
  });
  it("validates input with 422 and a clear message", async () => {
    const { res, json } = await post(crops.onRequestPost as Handler, { season: "winter", soilType: "alluvial", water: "assured" });
    expect(res.status).toBe(422);
    expect(json.error.code).toBe("invalid_request");
    const bad = await post(crops.onRequestPost as Handler, { season: "rabi", soilType: "alluvial", water: "assured", ph: 40 });
    expect(bad.res.status).toBe(422);
    expect(bad.json.error.code).toBe("invalid_input");
  });
  it("rejects non-JSON, malformed JSON and oversize bodies", async () => {
    const h = crops.onRequestPost as Handler;
    const r1 = await h({ request: new Request("https://km.test/", { method: "POST", headers: { "content-type": "text/plain", "cf-connecting-ip": ip() }, body: "x" }), env: {} });
    expect(r1.status).toBe(415);
    expect((await post(h, "{not json")).res.status).toBe(400);
    expect((await post(h, { season: "rabi", soilType: "loam", water: "assured", state: "x".repeat(70_000) })).res.status).toBe(413);
  });
  it("answers non-POST methods with 405", async () => {
    const r = await (crops.onRequest as Handler)({ request: new Request("https://km.test/", { method: "GET" }), env: {} });
    expect(r.status).toBe(405);
  });
  it("soil/analyze reports missing values and range sources", async () => {
    const { json } = await post(soil.onRequestPost as Handler, { values: { ph: { value: 7.9 }, ec: { value: 1.4, unit: "dS/m" } }, cropIds: ["wheat"] });
    expect(json.result.results).toHaveLength(2);
    expect(json.result.missing.length).toBeGreaterThan(5);
    expect(json.result.cropNotes.length).toBeGreaterThan(0);
  });
  it("irrigation/calculate returns a labelled estimate and rejects bad input", async () => {
    const ok = await post(irrigation.onRequestPost as Handler, { cropId: "wheat", stage: "mid", soilType: "loam", area, method: "drip", et0MmPerDay: 3.5, et0Source: "user", periodDays: 7, rainfallMm: 0 });
    expect(ok.res.status).toBe(200);
    expect(ok.json.result.label.en.toLowerCase()).toContain("approximate");
    const bad = await post(irrigation.onRequestPost as Handler, { cropId: "wheat", stage: "mid", soilType: "loam", area, method: "drip", et0MmPerDay: 99, et0Source: "user", periodDays: 7, rainfallMm: 0 });
    expect(bad.res.status).toBe(422);
  });
  it("fertilizer/calculate never invents a dose", async () => {
    const ok = await post(fert.onRequestPost as Handler, { area, requirementKgPerHa: { n: 46 }, recommendationSource: "kvk_advice", products: [{ productId: "urea", covers: "n" }] });
    expect(ok.json.result.lines[0].kgPerHa).toBe(100);
    const none = await post(fert.onRequestPost as Handler, { area, requirementKgPerHa: {}, recommendationSource: "own_figure", products: [{ productId: "urea", covers: "n" }] });
    expect(none.res.status).toBe(422);
  });
  it("economics/calculate", async () => {
    const { json } = await post(economics.onRequestPost as Handler, { name: "Wheat", area, costs: { seed: 1000 }, expectedYieldQuintal: 10, pricePerQuintal: 2000 });
    expect(json.result.netRevenue).toBe(19000);
    expect((await post(economics.onRequestPost as Handler, { name: "x", area, costs: { seed: -5 }, expectedYieldQuintal: 1, pricePerQuintal: 1 })).res.status).toBe(422);
  });
  it("calendar/generate validates dates", async () => {
    expect((await post(calendar.onRequestPost as Handler, { cropId: "wheat", sowingDate: "2026-11-20" })).json.result.tasks.length).toBeGreaterThan(5);
    expect((await post(calendar.onRequestPost as Handler, { cropId: "wheat", sowingDate: "2026-13-40" })).res.status).toBe(422);
  });
  it("farm/analyze explains bigha and needs a custom value when asked", async () => {
    const ok = await post(farm.onRequestPost as Handler, { state: "Uttar Pradesh", area: { value: 2, unit: "bigha_up" }, soilType: "alluvial", water: "assured" });
    expect(ok.json.result.area.acre).toBeCloseTo(1.25, 1);
    expect(ok.json.result.regionTier).toBe("up");
    const bad = await post(farm.onRequestPost as Handler, { state: "Bihar", area: { value: 2, unit: "bigha_custom" }, soilType: "loam", water: "limited" });
    expect(bad.res.status).toBe(422);
  });
  it("schemes list and eligibility", async () => {
    const list = await get(schemes.onRequestGet as Handler, "q=kisan");
    expect(list.json.schemes.length).toBeGreaterThan(0);
    expect(list.json.note.en).toContain("not checked live");
    const el = await post(eligibility.onRequestPost as Handler, { ownsLand: "yes", tenantOrSharecropper: "no", hasBankAccount: "yes", hasAadhaar: "yes", isInstitutionalOrIncomeTaxPayer: "no", growsNotifiedCrop: "yes", hasInfrastructureProject: "no", interestedInMicroIrrigation: "no" });
    expect(el.json.result.disclaimer.en).toContain("not an official");
  });
});

describe("rate limiting", () => {
  it("returns 429 after the limit for one address", async () => {
    const same = "10.9.9.9";
    let last = 0;
    for (let i = 0; i < 125; i++) { const r = await (crops.onRequestPost as Handler)({ request: new Request("https://km.test/", { method: "POST", headers: { "content-type": "application/json", "cf-connecting-ip": same }, body: JSON.stringify({ season: "rabi", soilType: "loam", water: "assured" }) }), env: {} }); last = r.status; if (last === 429) break; }
    expect(last).toBe(429);
  });
});

describe("weather", () => {
  const upstream = { latitude: 26.8, longitude: 80.9, daily: { time: ["2026-12-01", "2026-12-02"], temperature_2m_max: [24, 25], temperature_2m_min: [9, 10], precipitation_sum: [0, 2], precipitation_probability_max: [5, 30], et0_fao_evapotranspiration: [2, 2.2], wind_speed_10m_max: [8, 9] } };
  it("returns a forecast with source, fetch time and alerts", async () => {
    const calls = stubFetch(() => new Response(JSON.stringify(upstream), { status: 200 }));
    const { res, json } = await get(weather.onRequestGet as Handler, "lat=26.85&lon=80.95&days=2&place=Lucknow");
    expect(res.status).toBe(200);
    expect(json.forecast.source).toContain("Open-Meteo");
    expect(new Date(json.forecast.fetchedAt).getTime()).toBeGreaterThan(0);
    expect(json.summary.rainMm).toBe(2);
    expect(calls[0].url).toContain("api.open-meteo.com/v1/forecast");
    expect(calls[0].url).toContain("et0_fao_evapotranspiration");
  });
  it("fails honestly when the service is down, with no fabricated data", async () => {
    stubFetch(() => new Response("oops", { status: 503 }));
    const { res, json } = await get(weather.onRequestGet as Handler, "lat=26.85&lon=80.95");
    expect(res.status).toBe(502);
    expect(json.error.code).toBe("weather_unavailable");
    expect(json.forecast).toBeUndefined();
  });
  it("rejects bad coordinates and bad upstream formats", async () => {
    expect((await get(weather.onRequestGet as Handler, "lat=200&lon=1")).res.status).toBe(422);
    stubFetch(() => new Response(JSON.stringify({ hello: 1 }), { status: 200 }));
    expect((await get(weather.onRequestGet as Handler, "lat=26&lon=80")).res.status).toBe(502);
  });
  it("geocodes place names", async () => {
    stubFetch(() => new Response(JSON.stringify({ results: [{ name: "Lucknow", latitude: 26.84, longitude: 80.94, admin1: "Uttar Pradesh", admin2: "Lucknow" }] }), { status: 200 }));
    const { json } = await get(geocode.onRequestGet as Handler, "q=Lucknow");
    expect(json.places[0]).toMatchObject({ name: "Lucknow", state: "Uttar Pradesh" });
    expect((await get(geocode.onRequestGet as Handler, "q=a")).res.status).toBe(422);
  });
});

describe("market", () => {
  const rec = { state: "Uttar Pradesh", district: "Lucknow", market: "Lucknow", commodity: "Wheat", variety: "Dara", arrival_date: "01/12/2026", min_price: "2400", max_price: "2600", modal_price: "2500" };
  it("says plainly that nothing is connected and returns no prices", async () => {
    const { res, json } = await get(market.onRequestGet as Handler, "commodity=Wheat", {});
    expect(res.status).toBe(200);
    expect(json.configured).toBe(false);
    expect(json.prices).toEqual([]);
    expect(json.message).toContain("MANDI_API_URL");
  });
  it("fetches, validates and labels prices when configured", async () => {
    const calls = stubFetch(() => new Response(JSON.stringify({ records: [rec, { ...rec, modal_price: "9999" }] }), { status: 200 }));
    const { json } = await get(market.onRequestGet as Handler, "commodity=Wheat&state=Uttar%20Pradesh", { MANDI_API_URL: "https://api.data.gov.in/resource/abc", MANDI_API_KEY: "secretkey123" });
    expect(json.prices).toHaveLength(1);
    expect(json.rejected).toBe(1);
    expect(json.source).toContain("AGMARKNET");
    expect(json.prices[0].date).toBe("2026-12-01");
    expect(calls[0].url).toContain("filters%5Bcommodity%5D=Wheat");
    expect(JSON.stringify(json)).not.toContain("secretkey123");
  });
  it("refuses a non data.gov.in endpoint", async () => {
    stubFetch(() => new Response("{}"));
    const { res } = await get(market.onRequestGet as Handler, "", { MANDI_API_URL: "https://evil.example.com/x", MANDI_API_KEY: "k12345678" });
    expect(res.status).toBe(500);
  });
  it("reports upstream failure instead of inventing prices", async () => {
    stubFetch(() => new Response("no", { status: 500 }));
    const { res, json } = await get(market.onRequestGet as Handler, "commodity=Wheat", { MANDI_API_URL: "https://api.data.gov.in/resource/abc", MANDI_API_KEY: "secretkey123" });
    expect(res.status).toBe(502);
    expect(json.prices).toBeUndefined();
  });
});

describe("AI routes", () => {
  const diagnosis = { imageUsable: true, possibleCauses: [{ name: "Leaf rust", kind: "disease", confidence: "medium", why: "Orange pustules." }], visibleSymptoms: ["Orange spots"], nextSteps: ["Spray mancozeb 2.5 g/L", "Show the plant to your KVK"], needsExpert: false, uncertainty: "One photo." };
  const plantBody = { consent: true, lang: "en", cropId: "wheat", mimeType: "image/jpeg", imageBase64: JPEG_B64 };
  it("plant: needs consent and a configured key", async () => {
    gemini(diagnosis);
    expect((await post(plant.onRequestPost as Handler, { ...plantBody, consent: false }, KEY)).json.error.code).toBe("consent_required");
    const nokey = await post(plant.onRequestPost as Handler, plantBody, {});
    expect(nokey.res.status).toBe(503);
    expect(nokey.json.error.code).toBe("ai_not_configured");
  });
  it("plant: strips doses, adds referral and discloses the upload", async () => {
    const calls = gemini(diagnosis);
    const { res, json } = await post(plant.onRequestPost as Handler, plantBody, KEY);
    expect(res.status).toBe(200);
    expect(json.diagnosis.nextSteps).toEqual(["Show the plant to your KVK"]);
    expect(json.removedUnsafeAdvice).toBe(1);
    expect(json.disclaimer.en).toContain("not definitive");
    expect(json.aiDisclosure).toContain("Gemini");
    expect(json.retained).toBe(false);
    expect(calls[0].init.headers["x-goog-api-key"]).toBe(KEY.GEMINI_API_KEY);
    expect(calls[0].url).not.toContain(KEY.GEMINI_API_KEY);
    expect(JSON.stringify(json)).not.toContain(KEY.GEMINI_API_KEY);
  });
  it("plant: rejects wrong file contents and mismatched types", async () => {
    gemini(diagnosis);
    const svg = btoa("<svg onload=alert(1)></svg>");
    expect((await post(plant.onRequestPost as Handler, { ...plantBody, imageBase64: svg }, KEY)).res.status).toBe(415);
    const png = btoa(String.fromCharCode(0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10));
    expect((await post(plant.onRequestPost as Handler, { ...plantBody, imageBase64: png }, KEY)).res.status).toBe(415);
    expect((await post(plant.onRequestPost as Handler, { ...plantBody, mimeType: "image/gif" }, KEY)).res.status).toBe(422);
  });
  it("plant: enforces the size limit", async () => {
    gemini(diagnosis);
    const big = btoa(String.fromCharCode(0xff, 0xd8, 0xff) + "a".repeat(2000));
    expect((await post(plant.onRequestPost as Handler, { ...plantBody, imageBase64: big }, { ...KEY, MAX_UPLOAD_BYTES: "1000" })).res.status).toBe(413);
  });
  it("plant: retries once on a bad reply, then fails honestly", async () => {
    stubFetch(() => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: "not json at all" }] } }] }), { status: 200 }));
    const r = await post(plant.onRequestPost as Handler, plantBody, KEY);
    expect(r.res.status).toBe(502);
    expect(r.json.error.code).toBe("ai_bad_output");
  });
  it("plant: maps upstream failure to a clean error", async () => {
    stubFetch(() => new Response("{}", { status: 500 }));
    const r = await post(plant.onRequestPost as Handler, plantBody, KEY);
    expect(r.res.status).toBe(502);
    expect(r.json.error.code).toBe("ai_unavailable");
  });
  const values = (v: Record<string, unknown>) => ({ isSoilReport: true, notes: null, values: v });
  it("soil/extract: maps values, leaves missing as missing", async () => {
    gemini(values({ ph: { value: 7.6, unit: null }, n: { value: 180, unit: "kg/ha" }, zn: { value: null } }));
    const { res, json } = await post(soilExtract.onRequestPost as Handler, { consent: true, lang: "en", kind: "text", text: "Soil Health Card pH 7.6 N 180 kg/ha" }, KEY);
    expect(res.status).toBe(200);
    expect(json.found.sort()).toEqual(["n", "ph"]);
    expect(json.reviewNotice).toContain("Check every value");
  });
  it("soil/extract: refuses non-reports and consent-less calls", async () => {
    gemini({ isSoilReport: false, values: {} });
    const r = await post(soilExtract.onRequestPost as Handler, { consent: true, lang: "en", kind: "text", text: "A recipe for tea with milk" }, KEY);
    expect(r.json.error.code).toBe("not_a_soil_report");
    expect((await post(soilExtract.onRequestPost as Handler, { consent: false, lang: "en", kind: "text", text: "something long enough" }, KEY)).json.error.code).toBe("consent_required");
  });
  it("assistant: sends only the provided context and cannot claim unused sources", async () => {
    const calls = gemini({ answer: "Wait for dry weather.", confidence: "medium", basis: ["weather_data", "market_data"], needsOfficialCheck: false });
    const { json } = await post(chat.onRequestPost as Handler, { consent: true, lang: "en", messages: [{ role: "user", content: "Should I irrigate?" }], context: { weather: { fetchedAt: "2026-12-01T06:00:00Z", source: "Open-Meteo", summary: "No rain for 5 days." } } }, KEY);
    expect(json.reply.basis).toEqual(["weather_data"]);
    expect(json.contextUsed).toEqual({ farm: false, weather: true, market: false });
    const sys = calls[0].init.body as string;
    expect(sys).toContain("No rain for 5 days.");
    expect(sys).toContain("NO live access");
  });
  it("assistant: validates messages and needs consent", async () => {
    gemini({ answer: "x", confidence: "low", basis: [], needsOfficialCheck: true });
    expect((await post(chat.onRequestPost as Handler, { consent: true, lang: "hi", messages: [] }, KEY)).res.status).toBe(422);
    expect((await post(chat.onRequestPost as Handler, { consent: false, lang: "hi", messages: [{ role: "user", content: "hi" }] }, KEY)).res.status).toBe(400);
    const ok = await post(chat.onRequestPost as Handler, { consent: true, lang: "hi", messages: [{ role: "user", content: "नमस्ते" }] }, KEY);
    expect(ok.json.reply.basis).toEqual(["general_knowledge"]);
  });
});

describe("reports/generate (CSV)", () => {
  it("builds a CSV and neutralises spreadsheet formulas", async () => {
    const request = new Request("https://km.test/", { method: "POST", headers: { "content-type": "application/json", "cf-connecting-ip": ip() }, body: JSON.stringify({ title: "Market prices", columns: ["Market", "Price"], rows: [["=HYPERLINK(\"http://x\")", 2500], ["Lucknow, UP", 2400]] }) });
    const res = await (reports.onRequestPost as Handler)({ request, env: {} });
    const text = await res.text();
    expect(res.headers.get("content-type")).toContain("text/csv");
    expect(text).toContain("'=HYPERLINK");
    expect(text).toContain('"Lucknow, UP"');
  });
});
