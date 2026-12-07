export interface MoneyHit { amount: number; raw: string; index: number }
const UNIT: Record<string, number> = { lakh: 1e5, lakhs: 1e5, lac: 1e5, lacs: 1e5, crore: 1e7, crores: 1e7, cr: 1e7, million: 1e6, mn: 1e6 };
const NUM = String.raw`\d{1,3}(?:,\d{2,3})+(?:\.\d+)?|\d+(?:\.\d+)?`;
const RE = new RegExp(String.raw`(?:(Rs|INR|₹|Rupees)\.?\s*)?(${NUM})\s*(\/-|only)?\s*(lakhs?|lacs?|crores?|cr\b\.?|million|mn\b)?(?:\s*(?:\(?\s*(?:Rs|INR)\.?\s*\)?))?`, "gi");

/** Reads rupee amounts. A bare number counts only with a currency marker, "/-" or a unit (lakh, crore), so "3 years" is never read as money. */
export function parseMoney(text: string): MoneyHit[] {
  const hits: MoneyHit[] = [];
  for (const m of text.matchAll(RE)) {
    const [raw, cur, num, slash, unit] = m;
    const trailingCur = /(?:Rs|INR)\.?\s*\)?$/i.test(raw);
    if (!cur && !slash && !unit && !trailingCur) continue;
    if (!cur && !unit && !slash && trailingCur && num.length < 3) continue;
    const base = Number(num.replace(/,/g, ""));
    if (!Number.isFinite(base)) continue;
    const mult = unit ? (UNIT[unit.toLowerCase().replace(/\.$/, "")] ?? 1) : 1;
    hits.push({ amount: Math.round(base * mult * 100) / 100, raw: raw.trim(), index: m.index ?? 0 });
  }
  return hits;
}

export interface PctHit { pct: number; raw: string; index: number }
export function parsePct(text: string): PctHit[] {
  return [...text.matchAll(/(\d{1,3}(?:\.\d+)?)\s*(?:%|per\s*cent\b|percent\b)/gi)].map((m) => ({ pct: Number(m[1]), raw: m[0], index: m.index ?? 0 }));
}

const grp = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });
/** Indian digit grouping, for example ₹ 5,00,000. */
export const formatRupees = (n: number, ascii = false) => `${ascii ? "Rs. " : "₹ "}${grp.format(n)}`;
export function formatCompact(n: number, ascii = false): string {
  const p = ascii ? "Rs. " : "₹ ";
  if (n >= 1e7) return `${p}${grp.format(Math.round((n / 1e7) * 100) / 100)} Crore`;
  if (n >= 1e5) return `${p}${grp.format(Math.round((n / 1e5) * 100) / 100)} Lakh`;
  return `${p}${grp.format(n)}`;
}
