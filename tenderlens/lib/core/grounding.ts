import { norm } from "./text";
import { parseDates } from "./dates";
import { parseMoney, parsePct } from "./money";
import type { Evidence, Page } from "./types";

export interface PageIndex { pages: { n: number; text: string }[]; all: string }
export const indexPages = (pages: Page[]): PageIndex => ({ pages: pages.map((p) => ({ n: p.n, text: norm(p.text) })), all: pages.map((p) => norm(p.text)).join("\n") });

/** Finds where a quote really occurs. A quote that is not in the document is rejected, wherever it came from. */
export function locateQuote(ix: PageIndex, quote: string, pageHint?: number): number | null {
  const q = norm(quote).replace(/…$/, "");
  if (q.length < 6) return null;
  const hinted = pageHint ? ix.pages.find((p) => p.n === pageHint) : undefined;
  if (hinted?.text.includes(q)) return hinted.n;
  return ix.pages.find((p) => p.text.includes(q))?.n ?? null;
}

const digits = (s: string) => s.replace(/,/g, "");
/** Every figure in `answer` must also appear in the supporting text. Used to catch invented numbers in AI replies. */
export function numbersGrounded(answer: string, support: string): { ok: boolean; unsupported: string[] } {
  const sup = digits(support.toLowerCase());
  const nums = [...answer.matchAll(/\d[\d,]*(?:\.\d+)?/g)].map((m) => digits(m[0])).filter((n) => n.replace(/\D/g, "").length >= 2 || /\./.test(n));
  const unsupported = [...new Set(nums.filter((n) => !sup.includes(n) && !sup.includes(String(Number(n)))))];
  return { ok: unsupported.length === 0, unsupported };
}

export interface ClaimedValue { amount?: number; pct?: number; iso?: string }
/** A claimed number or date must be readable from the verified quote itself. */
export function valuesMatchQuote(quote: string, v: ClaimedValue): boolean {
  if (v.amount !== undefined && !parseMoney(quote).some((m) => Math.abs(m.amount - v.amount!) < 1)) return false;
  if (v.pct !== undefined && !parsePct(quote).some((p) => p.pct === v.pct)) return false;
  if (v.iso !== undefined) { const d = parseDates(quote); if (!d.some((x) => x.iso === v.iso || (v.iso!.length === 10 && x.date === v.iso))) return false; }
  return true;
}
export const evidenceFor = (page: number, quote: string, section?: string): Evidence => ({ page, quote: quote.length > 420 ? quote.slice(0, 420) : quote, section });
