import { describe, expect, it } from "vitest";
import { normalizeForecast, deriveAlerts, summarize } from "@/lib/weather";
import { normalizeRecord, normalizeApiRecords, parseMandiCsv, parseCsv, filterPrices, compareMarkets, history, trend, toIsoDate, MarketParseError } from "@/lib/market";
import { DiagnosisSchema, sanitizeAdvice, sanitizeDiagnosis, mustRefer, detectImageType, isSupportedCrop } from "@/lib/plant";
import { SoilExtractSchema, extractToInput } from "@/lib/soil-extract";

const raw = (over: Record<string, unknown> = {}) => ({
  latitude: 26.8, longitude: 80.9,
  daily: {
    time: ["2026-12-01", "2026-12-02", "2026-12-03"],
    temperature_2m_max: [24, 41, 22], temperature_2m_min: [3, 12, 9],
    precipitation_sum: [0, 70, 0], et0_fao_evapotranspiration: [2, 3, null], wind_speed_10m_max: [10, 45, 8], ...over,
  },
});

describe("weather", () => {
  it("normalises and keeps source and timestamp", () => {
    const f = normalizeForecast(raw(), "2026-12-01T06:00:00Z");
    expect(f.days).toHaveLength(3);
    expect(f.fetchedAt).toBe("2026-12-01T06:00:00Z");
    expect(f.source).toContain("Open-Meteo");
  });
  it("rejects malformed or inconsistent data", () => {
    expect(() => normalizeForecast({ latitude: 1 }, "x")).toThrow();
    expect(() => normalizeForecast(raw({ precipitation_sum: [0] }), "x")).toThrow();
  });
  it("derives alerts from documented thresholds", () => {
    const kinds = deriveAlerts(normalizeForecast(raw(), "x")).map((a) => a.kind).sort();
    expect(kinds).toEqual(["cold", "heat", "heavy_rain", "wind"]);
  });
  it("derives no alerts for calm weather and detects a dry spell", () => {
    const calm = raw({ temperature_2m_max: [25, 25, 25], temperature_2m_min: [10, 10, 10], precipitation_sum: [0, 0, 0], wind_speed_10m_max: [5, 5, 5] });
    expect(deriveAlerts(normalizeForecast(calm, "x"))).toHaveLength(0);
    const n = 8;
    const dry = { time: Array.from({ length: n }, (_, i) => `2026-12-0${i + 1}`), temperature_2m_max: Array(n).fill(25), temperature_2m_min: Array(n).fill(10), precipitation_sum: Array(n).fill(0), et0_fao_evapotranspiration: Array(n).fill(3), wind_speed_10m_max: Array(n).fill(5) };
    expect(deriveAlerts(normalizeForecast({ latitude: 1, longitude: 1, daily: dry }, "x")).map((a) => a.kind)).toEqual(["dry_spell"]);
  });
  it("summarises rain and mean ET0 ignoring missing values", () => {
    const s = summarize(normalizeForecast(raw(), "x"));
    expect(s.rainMm).toBe(70);
    expect(s.meanEt0).toBe(2.5);
    expect(s.et0Days).toBe(2);
  });
});

describe("market", () => {
  const rec = { State: "Uttar Pradesh", District: "Lucknow", Market: "Lucknow", Commodity: "Wheat", Variety: "Dara", Arrival_Date: "01/12/2026", Min_Price: "2400", Max_Price: "2600", Modal_Price: "2500" };
  it("normalises a data.gov.in style record", () => {
    const p = normalizeRecord(rec)!;
    expect(p).toMatchObject({ commodity: "Wheat", minPrice: 2400, maxPrice: 2600, modalPrice: 2500, date: "2026-12-01" });
  });
  it("rejects invalid rows rather than fixing them", () => {
    expect(normalizeRecord({ ...rec, Modal_Price: "3000" })).toBeNull();
    expect(normalizeRecord({ ...rec, Min_Price: "-1" })).toBeNull();
    expect(normalizeRecord({ ...rec, Arrival_Date: "31/02/2026" })).toBeNull();
    expect(normalizeRecord({ ...rec, Commodity: "" })).toBeNull();
    expect(normalizeRecord({ ...rec, Modal_Price: "" })).toBeNull();
  });
  it("parses API payloads and counts rejected rows", () => {
    const r = normalizeApiRecords({ records: [rec, { ...rec, Modal_Price: "x" }] });
    expect(r.prices).toHaveLength(1);
    expect(r.rejected).toBe(1);
    expect(() => normalizeApiRecords({ nope: 1 })).toThrow(MarketParseError);
  });
  it("parses CSV with quotes and CRLF", () => {
    expect(parseCsv('a,b\r\n"x,1","y ""q"""\r\n')).toEqual([["a", "b"], ["x,1", 'y "q"']]);
    const csv = "commodity,state,district,market,min price,max price,modal price,date\nWheat,Uttar Pradesh,Lucknow,Lucknow,2400,2600,2500,2026-12-01\nWheat,Uttar Pradesh,Kanpur,Kanpur,2300,2500,2400,2026-12-01\nbad,row\n";
    const r = parseMandiCsv(csv);
    expect(r.prices).toHaveLength(2);
    expect(r.rejected).toBe(1);
    expect(() => parseMandiCsv("a,b\n")).toThrow(MarketParseError);
    expect(() => parseMandiCsv("commodity,state\nx,y\n")).toThrow(MarketParseError);
  });
  it("converts dates strictly", () => {
    expect(toIsoDate("2026-12-01")).toBe("2026-12-01");
    expect(toIsoDate("1-2-2026")).toBe("2026-02-01");
    expect(toIsoDate("2026-13-01")).toBeNull();
    expect(toIsoDate("garbage")).toBeNull();
  });
  const mk = (market: string, date: string, modal: number) => ({ commodity: "Wheat", state: "UP", district: market, market, minPrice: modal - 100, maxPrice: modal + 100, modalPrice: modal, date });
  const data = [mk("A", "2026-11-28", 2400), mk("A", "2026-12-01", 2500), mk("B", "2026-12-01", 2600), { ...mk("C", "2026-12-01", 5000), commodity: "Rice" }];
  it("filters case-insensitively and by date range", () => {
    expect(filterPrices(data, { commodity: "wheat" })).toHaveLength(3);
    expect(filterPrices(data, { from: "2026-12-01" })).toHaveLength(3);
    expect(filterPrices(data, { commodity: "wheat", market: "a", to: "2026-11-30" })).toHaveLength(1);
  });
  it("compares latest price per market, highest first", () => {
    const c = compareMarkets(data, "Wheat");
    expect(c.map((x) => x.market)).toEqual(["B", "A"]);
    expect(c[1].modal).toBe(2500);
  });
  it("builds history and trend, and refuses a trend from one point", () => {
    const h = history(data, { commodity: "Wheat", market: "A" });
    expect(h.map((p) => p.date)).toEqual(["2026-11-28", "2026-12-01"]);
    const t = trend(h);
    expect(t.direction).toBe("up");
    expect(t.changePct).toBe(4.2);
    expect(trend(h.slice(0, 1)).direction).toBe("insufficient");
    expect(trend([{ date: "a", modal: 100, min: 90, max: 110 }, { date: "b", modal: 101, min: 90, max: 110 }]).direction).toBe("flat");
  });
});

describe("plant health safety", () => {
  const diag = (over = {}) => ({ imageUsable: true, possibleCauses: [{ name: "Leaf rust", kind: "disease", confidence: "medium", why: "Orange pustules on leaves." }], visibleSymptoms: ["Orange spots"], nextSteps: ["Isolate affected plants", "Show to KVK"], needsExpert: false, uncertainty: "One photo only.", ...over });
  it("validates the structured reply", () => {
    expect(DiagnosisSchema.safeParse(diag()).success).toBe(true);
    expect(DiagnosisSchema.safeParse(diag({ possibleCauses: [{ name: "x", kind: "magic", confidence: "high", why: "" }] })).success).toBe(false);
    expect(DiagnosisSchema.safeParse({ imageUsable: true }).success).toBe(false);
  });
  it("removes doses and mixtures but keeps ordinary advice", () => {
    expect(sanitizeAdvice("Spray mancozeb at 2.5 g/L of water").removed).toBe(true);
    expect(sanitizeAdvice("Tank mix it with another fungicide").removed).toBe(true);
    expect(sanitizeAdvice("Apply carbendazim 500 g per acre").removed).toBe(true);
    expect(sanitizeAdvice("Remove badly affected leaves and keep the field drained").removed).toBe(false);
  });
  it("sanitises a whole diagnosis and reports the count", () => {
    const d = DiagnosisSchema.parse(diag({ nextSteps: ["Spray imidacloprid 0.5 ml/L", "Show to KVK"] }));
    const r = sanitizeDiagnosis(d);
    expect(r.removedCount).toBe(1);
    expect(r.diagnosis.nextSteps).toEqual(["Show to KVK"]);
  });
  it("refers to an expert when unsure", () => {
    expect(mustRefer(DiagnosisSchema.parse(diag()))).toBe(false);
    expect(mustRefer(DiagnosisSchema.parse(diag({ needsExpert: true })))).toBe(true);
    expect(mustRefer(DiagnosisSchema.parse(diag({ imageUsable: false })))).toBe(true);
    expect(mustRefer(DiagnosisSchema.parse(diag({ possibleCauses: [] })))).toBe(true);
    expect(mustRefer(DiagnosisSchema.parse(diag({ possibleCauses: [{ name: "?", kind: "disease", confidence: "low", why: "" }] })))).toBe(true);
  });
  it("detects image type from bytes, not the claimed type", () => {
    expect(detectImageType(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(detectImageType(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0]))).toBe("image/png");
    expect(detectImageType(new TextEncoder().encode("RIFF1234WEBPxxxx"))).toBe("image/webp");
    expect(detectImageType(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
  });
  it("knows the supported crops", () => {
    expect(isSupportedCrop("wheat")).toBe(true);
    expect(isSupportedCrop("banana")).toBe(false);
    expect(isSupportedCrop(null)).toBe(false);
  });
});

describe("soil extraction mapping", () => {
  it("keeps only values the report actually contained", () => {
    const values: Record<string, unknown> = { ph: { value: 7.8, unit: null }, ec: { value: null }, n: { value: 210, unit: "kg/ha" } };
    const e = SoilExtractSchema.parse({ isSoilReport: true, values });
    const input = extractToInput(e);
    expect(Object.keys(input).sort()).toEqual(["n", "ph"]);
    expect(input.ph?.value).toBe(7.8);
  });
  it("rejects non-numeric values", () => {
    expect(SoilExtractSchema.safeParse({ isSoilReport: true, values: { ph: { value: "high" } } }).success).toBe(false);
  });
});
