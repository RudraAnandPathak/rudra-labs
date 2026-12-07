import { z } from "zod";
import type { Bi } from "./i18n";
import { b } from "./i18n";
import { round } from "./units";

export interface MandiPrice {
  commodity: string; variety?: string; state: string; district: string; market: string;
  minPrice: number; maxPrice: number; modalPrice: number; /** Rs per quintal */
  date: string; // YYYY-MM-DD
}
export interface MarketData { prices: MandiPrice[]; source: string; sourceUrl: string; fetchedAt: string; kind: "api" | "csv_import" }
export class MarketParseError extends Error {}

const num = (v: unknown): number | null => { if (v === null || v === undefined || v === "") return null; const n = Number(String(v).replace(/,/g, "")); return Number.isFinite(n) ? n : null; };
export function toIsoDate(s: string): string | null {
  const t = s.trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t);
  if (m) return valid(+m[1], +m[2], +m[3]);
  m = /^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/.exec(t);
  if (m) return valid(+m[3], +m[2], +m[1]);
  return null;
}
function valid(y: number, mo: number, d: number): string | null {
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return dt.toISOString().slice(0, 10);
}

/** data.gov.in "Current daily price of various commodities from various markets (Mandi)" record shape. Field names are normalised case-insensitively. */
const Rec = z.record(z.string(), z.unknown());
export function normalizeRecord(rec: Record<string, unknown>): MandiPrice | null {
  const g = (...keys: string[]) => { for (const k of Object.keys(rec)) if (keys.includes(k.toLowerCase().replace(/[\s_-]/g, ""))) return rec[k]; return undefined; };
  const commodity = String(g("commodity") ?? "").trim();
  const state = String(g("state") ?? "").trim();
  const district = String(g("district") ?? "").trim();
  const market = String(g("market", "mandi") ?? "").trim();
  const min = num(g("minprice", "minpricersquintal", "min"));
  const max = num(g("maxprice", "maxpricersquintal", "max"));
  const modal = num(g("modalprice", "modalpricersquintal", "modal"));
  const date = toIsoDate(String(g("arrivaldate", "date", "pricedate") ?? ""));
  if (!commodity || !market || min === null || max === null || modal === null || !date) return null;
  if (min < 0 || max < 0 || modal < 0 || min > max || modal < min || modal > max) return null;
  const variety = String(g("variety") ?? "").trim();
  return { commodity, variety: variety || undefined, state, district, market, minPrice: min, maxPrice: max, modalPrice: modal, date };
}
export function normalizeApiRecords(raw: unknown): { prices: MandiPrice[]; rejected: number } {
  const root = z.object({ records: z.array(Rec) }).safeParse(raw);
  if (!root.success) throw new MarketParseError("The price service returned an unexpected response.");
  const prices: MandiPrice[] = [];
  let rejected = 0;
  for (const r of root.data.records) { const p = normalizeRecord(r); if (p) prices.push(p); else rejected++; }
  return { prices, rejected };
}

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cell); cell = ""; if (row.some((x) => x.trim() !== "")) rows.push(row); row = []; }
    else cell += c;
  }
  row.push(cell); if (row.some((x) => x.trim() !== "")) rows.push(row);
  return rows;
}
export function parseMandiCsv(text: string, maxRows = 20000): { prices: MandiPrice[]; rejected: number } {
  const rows = parseCsv(text);
  if (rows.length < 2) throw new MarketParseError("The CSV needs a header row and at least one data row.");
  if (rows.length - 1 > maxRows) throw new MarketParseError(`The CSV has more than ${maxRows} rows.`);
  const head = rows[0].map((h) => h.trim());
  const prices: MandiPrice[] = [];
  let rejected = 0;
  for (const r of rows.slice(1)) { const rec: Record<string, unknown> = {}; head.forEach((h, i) => (rec[h] = r[i])); const p = normalizeRecord(rec); if (p) prices.push(p); else rejected++; }
  if (prices.length === 0) throw new MarketParseError("No valid price rows found. Expected columns: commodity, state, district, market, min price, max price, modal price, date.");
  return { prices, rejected };
}

export interface PriceFilter { commodity?: string; state?: string; district?: string; market?: string; from?: string; to?: string }
export function filterPrices(prices: MandiPrice[], f: PriceFilter): MandiPrice[] {
  const eq = (a: string, x?: string) => !x || a.toLowerCase() === x.toLowerCase();
  return prices.filter((p) => eq(p.commodity, f.commodity) && eq(p.state, f.state) && eq(p.district, f.district) && eq(p.market, f.market) && (!f.from || p.date >= f.from) && (!f.to || p.date <= f.to));
}
export interface MarketCompare { market: string; district: string; state: string; date: string; min: number; max: number; modal: number }
/** Latest price per market for one commodity, sorted by modal price descending. */
export function compareMarkets(prices: MandiPrice[], commodity: string): MarketCompare[] {
  const latest = new Map<string, MandiPrice>();
  for (const p of filterPrices(prices, { commodity })) { const k = `${p.state}|${p.district}|${p.market}`; const cur = latest.get(k); if (!cur || p.date > cur.date) latest.set(k, p); }
  return [...latest.values()].map((p) => ({ market: p.market, district: p.district, state: p.state, date: p.date, min: p.minPrice, max: p.maxPrice, modal: p.modalPrice })).sort((a, c) => c.modal - a.modal);
}
export interface TrendPoint { date: string; modal: number; min: number; max: number }
export function history(prices: MandiPrice[], f: PriceFilter): TrendPoint[] {
  const byDate = new Map<string, MandiPrice[]>();
  for (const p of filterPrices(prices, f)) (byDate.get(p.date) ?? byDate.set(p.date, []).get(p.date)!).push(p);
  return [...byDate.entries()].sort(([a], [c]) => a.localeCompare(c)).map(([date, ps]) => ({ date, modal: round(ps.reduce((s, x) => s + x.modalPrice, 0) / ps.length, 0), min: Math.min(...ps.map((x) => x.minPrice)), max: Math.max(...ps.map((x) => x.maxPrice)) }));
}
export interface Trend { direction: "up" | "down" | "flat" | "insufficient"; changePct: number | null; from?: TrendPoint; to?: TrendPoint; note: Bi }
export function trend(points: TrendPoint[], flatBandPct = 2): Trend {
  if (points.length < 2) return { direction: "insufficient", changePct: null, note: b("Not enough dated prices to show a trend.", "रुझान दिखाने के लिए पर्याप्त तारीख़वार भाव नहीं।") };
  const from = points[0], to = points[points.length - 1];
  const pct = from.modal === 0 ? null : round(((to.modal - from.modal) / from.modal) * 100, 1);
  const direction = pct === null ? "insufficient" : Math.abs(pct) <= flatBandPct ? "flat" : pct > 0 ? "up" : "down";
  return { direction, changePct: pct, from, to, note: b("Change in the average modal price between the first and last date available. Past prices do not predict future prices.", "उपलब्ध पहली और आख़िरी तारीख़ के बीच औसत मॉडल भाव में बदलाव। पिछले भाव आगे के भाव का अनुमान नहीं देते।") };
}
export function distinct(prices: MandiPrice[], key: "commodity" | "state" | "district" | "market"): string[] {
  return [...new Set(prices.map((p) => p[key]))].filter(Boolean).sort((a, c) => a.localeCompare(c));
}
export const MARKET_NOTE = b("Prices are reported by mandis and change daily. The date and source are shown with every price. Confirm at your mandi before you sell.", "भाव मंडियों से रिपोर्ट होते हैं और रोज़ बदलते हैं। हर भाव के साथ तारीख़ और स्रोत दिखाया गया है। बेचने से पहले अपनी मंडी में पुष्टि करें।");
