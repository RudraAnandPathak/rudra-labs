import type { Bi } from "./i18n";
import { b } from "./i18n";

export const M2_PER_ACRE = 4046.8564224;
export const M2_PER_HECTARE = 10000;
const M2_PER_SQ_YARD = 0.83612736;
const M2_PER_SQ_FT = 0.09290304;

export type AreaUnit = "acre" | "hectare" | "bigha_up" | "bigha_assam_wb" | "bigha_custom";

export interface AreaUnitInfo {
  id: AreaUnit;
  label: Bi;
  m2: number | null; // null means the user supplies it
  explain: Bi;
}

/**
 * Bigha is not a standard unit. It differs by state, and often by district and village. Only two commonly cited
 * values are offered as presets; anything else must be entered by the farmer in square metres.
 */
export const AREA_UNITS: AreaUnitInfo[] = [
  { id: "acre", label: b("Acre", "एकड़"), m2: M2_PER_ACRE, explain: b("1 acre = 4,046.86 square metres.", "1 एकड़ = 4,046.86 वर्ग मीटर।") },
  { id: "hectare", label: b("Hectare", "हेक्टेयर"), m2: M2_PER_HECTARE, explain: b("1 hectare = 10,000 square metres = 2.471 acres.", "1 हेक्टेयर = 10,000 वर्ग मीटर = 2.471 एकड़।") },
  {
    id: "bigha_up",
    label: b("Bigha (Uttar Pradesh, pucca)", "बीघा (उत्तर प्रदेश, पक्का)"),
    m2: 3025 * M2_PER_SQ_YARD,
    explain: b(
      "Commonly cited pucca bigha: 3,025 square yards (about 2,529 m², 0.625 acre). Kachcha bigha and village bigha are smaller or different. If your local bigha differs, choose 'Bigha (my own value)'.",
      "आम तौर पर बताया जाने वाला पक्का बीघा: 3,025 वर्ग गज (लगभग 2,529 वर्ग मीटर, 0.625 एकड़)। कच्चा बीघा या गाँव का बीघा अलग हो सकता है। अपना बीघा अलग हो तो 'बीघा (मेरा अपना मान)' चुनें।",
    ),
  },
  {
    id: "bigha_assam_wb",
    label: b("Bigha (Assam / West Bengal)", "बीघा (असम / पश्चिम बंगाल)"),
    m2: 14400 * M2_PER_SQ_FT,
    explain: b("Commonly cited value: 14,400 square feet (about 1,338 m²). It varies by district.", "आम तौर पर बताया जाने वाला मान: 14,400 वर्ग फुट (लगभग 1,338 वर्ग मीटर)। यह जिले के अनुसार बदलता है।"),
  },
  {
    id: "bigha_custom",
    label: b("Bigha (my own value)", "बीघा (मेरा अपना मान)"),
    m2: null,
    explain: b("Enter how many square metres one bigha is in your village. Ask the patwari or check your land record.", "अपने गाँव में एक बीघा कितने वर्ग मीटर का है, यह दर्ज करें। पटवारी से पूछें या अपना खसरा/खतौनी देखें।"),
  },
];

export interface Area {
  value: number;
  unit: AreaUnit;
  customBighaM2?: number | null;
}

export function unitM2(unit: AreaUnit, customBighaM2?: number | null): number {
  const u = AREA_UNITS.find((x) => x.id === unit);
  if (!u) throw new Error("unknown unit");
  if (u.m2 !== null) return u.m2;
  if (!customBighaM2 || !(customBighaM2 > 0)) throw new RangeError("custom_bigha_required");
  return customBighaM2;
}

export function areaToM2(a: Area): number {
  if (!Number.isFinite(a.value) || a.value <= 0) throw new RangeError("area_must_be_positive");
  return a.value * unitM2(a.unit, a.customBighaM2);
}

export const m2ToHectare = (m2: number) => m2 / M2_PER_HECTARE;
export const m2ToAcre = (m2: number) => m2 / M2_PER_ACRE;

export function areaInAll(a: Area) {
  const m2 = areaToM2(a);
  return { m2, hectare: m2ToHectare(m2), acre: m2ToAcre(m2) };
}

export function round(n: number, digits = 2): number {
  const f = 10 ** digits;
  return Math.round((n + Number.EPSILON) * f) / f;
}

export function fmt(n: number | null | undefined, digits = 2): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "—";
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: digits, minimumFractionDigits: 0 }).format(n);
}

export function fmtMoney(n: number | null | undefined, digits = 0): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "—";
  return "₹" + new Intl.NumberFormat("en-IN", { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(n);
}
