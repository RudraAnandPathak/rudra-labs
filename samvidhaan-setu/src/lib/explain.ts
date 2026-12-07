// Rule-based, offline document analysis. Nothing here calls a network service.
export interface GlossaryTerm { term: string; plain: string; category: string }
export interface Finding { kind: 'article' | 'date' | 'money' | 'deadline' | 'obligation' | 'risk'; text: string }
export interface Analysis {
  words: number;
  truncated: boolean;
  articles: string[];
  terms: { term: string; plain: string; count: number }[];
  findings: Finding[];
}

export const MAX_CHARS = 300_000;

const OBLIGATION = /\b(shall|must|is required to|are required to|undertakes? to|agrees? to)\b/i;
const RISK = /\b(penalt(y|ies)|liquidated damages|forfeit(ure|ed)?|terminat(e|ion)|indemnif(y|ies|ication)|jurisdiction|arbitration|non-?compete|auto-?renew|waive[sr]?|irrevocabl[ey])\b/i;

export function sentences(text: string): string[] {
  return text.replace(/\s+/g, ' ').split(/(?<=[.;])\s+(?=[A-Z(0-9])/).map((s) => s.trim()).filter((s) => s.length > 20);
}

export function analyse(raw: string, glossary: GlossaryTerm[]): Analysis {
  const truncated = raw.length > MAX_CHARS;
  const text = truncated ? raw.slice(0, MAX_CHARS) : raw;
  const lower = text.toLowerCase();
  const articles = [...new Set([...text.matchAll(/\bArticles?\s+(\d{1,3}[A-Z]{0,2})(?:\((\w+)\))*/g)].map((m) => m[1]))];
  const terms = glossary
    .map((g) => ({ term: g.term, plain: g.plain, count: lower.split(g.term.toLowerCase().replace(/\s*\(.*\)/, '')).length - 1 }))
    .filter((t) => t.count > 0 && t.term.length > 3)
    .sort((a, b) => b.count - a.count);
  const findings: Finding[] = [];
  const add = (kind: Finding['kind'], t: string, cap = 12) => { if (findings.filter((f) => f.kind === kind).length < cap && !findings.some((f) => f.kind === kind && f.text === t)) findings.push({ kind, text: t }); };
  for (const m of text.matchAll(/\b(\d{1,2}(?:st|nd|rd|th)?\s+(?:January|February|March|April|May|June|July|August|September|October|November|December),?\s+\d{4}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4})\b/g)) add('date', m[0]);
  for (const m of text.matchAll(/(?:₹|Rs\.?|INR)\s?[\d,]+(?:\.\d+)?(?:\s?(?:lakh|crore|thousand))?/gi)) add('money', m[0]);
  for (const m of text.matchAll(/\bwithin\s+(?:\w+\s+)?\(?\d+\)?\s*(?:working\s+)?(?:days?|weeks?|months?|years?)\b[^.;]{0,60}/gi)) add('deadline', m[0].trim());
  for (const s of sentences(text)) {
    if (RISK.test(s)) add('risk', s.length > 260 ? s.slice(0, 257) + '…' : s, 10);
    else if (OBLIGATION.test(s)) add('obligation', s.length > 260 ? s.slice(0, 257) + '…' : s, 10);
  }
  return { words: (text.match(/\S+/g) ?? []).length, truncated, articles, terms, findings };
}

/** Splits text into plain and glossary-matched segments so the UI can annotate terms. */
export function annotate(text: string, glossary: GlossaryTerm[]): { text: string; plain?: string }[] {
  const base = glossary.map((g) => ({ key: g.term.replace(/\s*\(.*\)/, ''), plain: g.plain })).filter((g) => g.key.length > 3).sort((a, b) => b.key.length - a.key.length);
  if (!base.length) return [{ text }];
  const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`\\b(${base.map((b) => esc(b.key)).join('|')})\\b`, 'gi');
  const map = new Map(base.map((b) => [b.key.toLowerCase(), b.plain]));
  const out: { text: string; plain?: string }[] = [];
  let last = 0; let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push({ text: text.slice(last, m.index) });
    out.push({ text: m[0], plain: map.get(m[0].toLowerCase()) });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}
