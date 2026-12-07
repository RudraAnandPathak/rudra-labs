import type { DocText, Evidence, Page } from "./types";

/** Collapse all whitespace so quotes can be compared regardless of line wrapping. */
export const collapse = (s: string) => s.replace(/\s+/g, " ").trim();
export const norm = (s: string) => collapse(s).toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, "-");

export interface Clause { page: number; section?: string; text: string; kv?: { key: string; value: string } }

const BULLET = /^\s*(?:[-•*▪●○◦■□]|\(?(?:\d{1,2}|[a-zA-Z]|[ivxIVX]{1,4})[.)])\s+/;
const NUM_HEADING = /^\s*(?:(?:section|part|chapter|annexure|annex|appendix|schedule|clause)\b[\s-]*[\dIVXA-Z]*[.:)]?\s*[-–:]?\s*|(?:\d{1,2}(?:\.\d{1,2}){0,2}|[IVX]{1,4})[.)]\s+)([A-Za-z][A-Za-z0-9 &/,'()\-–]{2,90})$/i;
const KV = /^\s*([A-Za-z][A-Za-z0-9 .&/()'\-–,]{1,70}?)\s*(?::|\||\t| {3,})\s*(\S.*)$/;
const ABBR = /\b(Rs|No|Nos|Sr|Dr|Mr|Ms|Mrs|Shri|Smt|M\/s|etc|viz|approx|Dt|dt|Govt|Dept|Ltd|Pvt|St|Ref|Regd|Addl|Dy|Asst|Exec|Engg|Co|Inc|vs|Fig|Sl)\./g;

export const isHeading = (line: string): boolean => {
  const t = line.trim();
  if (t.length < 4 || t.length > 90 || /[.;,]$/.test(t)) return false;
  if (NUM_HEADING.test(t)) return true;
  const letters = t.replace(/[^A-Za-z]/g, "");
  if (letters.length >= 4 && t === t.toUpperCase() && !/\d{4,}/.test(t) && !/[:|]\s*\S/.test(t)) return true;
  return false;
};
export const headingTitle = (line: string): string => collapse(line.trim().replace(/^(?:section|part|chapter|annexure|annex|appendix|schedule|clause)\b[\s-]*[\dIVXA-Z]*[.:)]?\s*[-–:]?\s*/i, "").replace(/^(?:\d{1,2}(?:\.\d{1,2}){0,2}|[IVX]{1,4})[.)]\s+/, "").replace(/:$/, ""));

export function splitSentences(text: string): string[] {
  const protectedText = text.replace(ABBR, (m) => m.replace(".", "\u0001")).replace(/\b(i\.e|e\.g)\./gi, (m) => m.replace(/\./g, "\u0001"));
  return protectedText.split(/(?<=[.;])\s+(?=[A-Z(\d])/).map((s) => s.replace(/\u0001/g, ".").trim()).filter(Boolean);
}

/**
 * Splits page text into clauses: one logical unit each (a key: value line, a bullet, a paragraph). Every clause keeps its page and nearest
 * heading, so any value derived from it can point back to the document. Long paragraphs are split into sentences.
 */
/** Lines that repeat on most pages (running headers, footers, page numbers) are not part of the tender's content. */
export function repeatedLines(pages: Page[]): Set<string> {
  const out = new Set<string>();
  if (pages.length < 3) return out;
  const counts = new Map<string, number>();
  for (const p of pages) for (const l of new Set(p.text.split(/\r?\n/).map((x) => norm(x)).filter((x) => x.length >= 6))) counts.set(l, (counts.get(l) ?? 0) + 1);
  const min = Math.max(3, Math.ceil(pages.length * 0.6));
  for (const [l, n] of counts) if (n >= min) out.add(l);
  return out;
}
const PAGE_NO = /^(?:page\s*)?\d+\s*(?:of|\/)\s*\d+$|^page\s*\d+$/i;

export function buildClauses(pages: Page[]): Clause[] {
  const out: Clause[] = [];
  let section: string | undefined;
  const repeated = repeatedLines(pages);
  for (const page of pages) {
    const lines = page.text.split(/\r?\n/).map((l) => l.replace(/\s+$/g, "")).filter((l) => !repeated.has(norm(l)) && !PAGE_NO.test(l.trim()));
    let cur: Clause | null = null;
    const flush = () => {
      if (!cur) return;
      const text = collapse(cur.text);
      if (text.length > 1) {
        if (text.length > 650 && !cur.kv) for (const s of splitSentences(text)) out.push({ page: cur.page, section: cur.section, text: s });
        else out.push({ ...cur, text });
      }
      cur = null;
    };
    for (const raw of lines) {
      const line = raw.trim();
      if (!line) { flush(); continue; }
      if (isHeading(line)) { flush(); section = headingTitle(line); out.push({ page: page.n, section, text: collapse(line) }); continue; }
      const kv = !BULLET.test(line) ? KV.exec(line) : null;
      if (kv && kv[1].trim().split(/\s+/).length <= 9) {
        flush();
        cur = { page: page.n, section, text: line, kv: { key: collapse(kv[1]), value: collapse(kv[2]) } };
        continue;
      }
      if (BULLET.test(line)) { flush(); cur = { page: page.n, section, text: line.replace(BULLET, "") }; continue; }
      if (cur) {
        const prev = cur.text.trimEnd();
        const continues = /^[a-z(0-9]/.test(line) || !/[.;:!?]$/.test(prev) && !cur.kv;
        const kvCont = cur.kv && /^[a-z(]/.test(line);
        if (continues || kvCont) { cur.text += " " + line; if (cur.kv) cur.kv.value = collapse(cur.kv.value + " " + line); continue; }
        flush();
      }
      cur = { page: page.n, section, text: line };
    }
    flush();
  }
  return out;
}

export const evidenceOf = (c: Clause, quote = c.text): Evidence => ({ page: c.page, section: c.section, quote: quote.length > 420 ? sentenceAround(quote) : quote });
function sentenceAround(t: string) { return splitSentences(t)[0]?.slice(0, 420) ?? t.slice(0, 420); }

export const pageLabel = (kind: DocText["kind"] | undefined, n: number) => (kind === "pdf" || !kind ? `Page ${n}` : `Part ${n}`);
export const refLabel = (e: Evidence, kind?: DocText["kind"]) => `${pageLabel(kind, e.page)}${e.section ? `, ${e.section}` : ""}`;

/** Splits a DOCX or TXT body into "parts" of roughly 3,000 characters on paragraph boundaries. */
export function partsFromText(text: string, target = 3000): Page[] {
  const paras = text.replace(/\r\n?/g, "\n").split(/\n{2,}/);
  const pages: Page[] = [];
  let cur = "";
  for (const p of paras) {
    if (cur && cur.length + p.length > target) { pages.push({ n: pages.length + 1, text: cur.trim() }); cur = ""; }
    cur += p + "\n\n";
  }
  if (cur.trim()) pages.push({ n: pages.length + 1, text: cur.trim() });
  return pages;
}

export const INJECTION = /\b(ignore|disregard|forget|override)\b[^.\n]{0,40}\b(previous|prior|above|earlier|all|system)\b[^.\n]{0,30}\b(instructions?|prompts?|rules?)\b|\bsystem prompt\b|\byou are (?:now|an?)\b[^.\n]{0,40}\b(assistant|ai|model|chatbot)\b|\bas an ai\b|\breveal (?:your|the) (?:prompt|instructions|api key)/i;
/** Flags passages that read like instructions aimed at an AI. They are still treated purely as data. */
export const looksLikeInjection = (t: string) => INJECTION.test(t);
export function findInjection(pages: Page[]): { page: number; quote: string }[] {
  const hits: { page: number; quote: string }[] = [];
  for (const c of buildClauses(pages)) if (INJECTION.test(c.text)) hits.push({ page: c.page, quote: c.text.slice(0, 200) });
  return hits.slice(0, 5);
}
