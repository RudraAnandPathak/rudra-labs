/**
 * Preparation for a future AI economic analyst (not connected to any model in this version).
 * The analytical engine produces every number. A model would only be asked to write about a
 * `AnalystContext`, and its answer would be rejected if it contains a number that is not in the context.
 */
import type { Result } from './scenarios';

/** observation: published by a statistical source. derived: calculated by MacroVista from observations. assumption: set by the user or a labelled default. model: output of a simplified scenario calculation. */
export type FactOrigin = 'observation' | 'derived' | 'assumption' | 'model';
export interface ContextFact {
  id: string; label: string; value: number | string | null; unit: string; origin: FactOrigin; year?: number | null; source?: string;
  /** Facts in one group measure the same thing (same indicator and country, different years). Differences and percentage changes between them are accepted by the number check. */
  group?: string;
}
export interface SourceRef { label: string; url?: string }
export type ContextKind = 'scenario' | 'trade-profile' | 'indicator-comparison' | 'country-profile' | 'comparison' | 'risk' | 'indicator' | 'general';
export interface AnalystContext {
  kind: ContextKind;
  title: string;
  subject: string;
  facts: ContextFact[];
  formulas: string[];
  warnings: string[];
  rules: string[];
  /** The only sources the answer may name. */
  sources: SourceRef[];
  /** Plain statements about data that is NOT available for this question. */
  missing: string[];
}
export const ANALYST_RULES = [
  'Use only the numbers in `facts`. Do not add statistics, dates, source names or historical claims that are not in this context.',
  'Describe `model` values as results of a simplified calculation under the stated assumptions, never as forecasts.',
  'Say when a fact is missing (value is null) instead of estimating it.',
  'Keep observations, assumptions and model results distinct in the wording.',
  'Name only the sources listed in `sources`. Do not give web addresses.',
  'Keep units and observation years with every number you quote.',
  'Do not state causes, forecasts or predictions that the context does not contain. You may explain general economic concepts without numbers.',
];

export function scenarioContext(res: Result, country: string): AnalystContext {
  const facts: ContextFact[] = [];
  for (const r of res.rows) {
    facts.push({ id: `${r.key}.before`, label: `${r.label} (baseline)`, value: r.before, unit: r.unit, origin: r.before === 0 && r.after !== null && r.origin === 'model' ? 'model' : 'observation' });
    facts.push({ id: `${r.key}.after`, label: `${r.label} (scenario)`, value: r.after, unit: r.unit, origin: r.origin });
  }
  for (const a of res.assumptions) facts.push({ id: `assumption.${a.label}`, label: a.label, value: a.value, unit: '', origin: 'assumption' });
  return { kind: 'scenario', title: res.title, subject: country, facts, formulas: res.formulas, warnings: res.warnings, rules: ANALYST_RULES,
    sources: [{ label: 'MacroVista Economic Scenario Engine (simplified model, not a forecast)' }, { label: 'World Bank World Development Indicators' }, { label: 'World Bank WITS TradeStats (UN Comtrade data)' }], missing: [] };
}

/** A value written the way an analyst would say it: money in billions or trillions, shares to one decimal, counts in millions or billions. The number check accepts these roundings. */
export function readableValue(v: number, unit: string): string {
  const a = Math.abs(v), sign = v < 0 ? '-' : ''; const u = unit.toLowerCase();
  const group = (x: number, d = 0) => x.toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: d });
  if (/us\$|usd/.test(u) && !/%|index|per /.test(u.replace(/current us\$/, ''))) {
    if (a >= 1e12) return `${sign}$${(a / 1e12).toFixed(2)} trillion`; if (a >= 1e9) return `${sign}$${(a / 1e9).toFixed(1)} billion`; if (a >= 1e6) return `${sign}$${(a / 1e6).toFixed(1)} million`; return `${sign}$${group(a, a < 100 ? 1 : 0)}`;
  }
  if (u.includes('%') || u.includes('percent')) return `${sign}${a.toFixed(1)}`;
  if (/people|persons/.test(u) && a >= 1e6) return a >= 1e9 ? `${sign}${(a / 1e9).toFixed(2)} billion` : `${sign}${(a / 1e6).toFixed(1)} million`;
  if (a >= 1000) return `${sign}${group(a, 0)}`; if (a >= 100) return `${sign}${a.toFixed(1)}`; return `${sign}${Number(a.toPrecision(3))}`;
}

/** All numbers written in a text, normalised (thousands separators removed, minus signs unified, percent and currency symbols ignored). */
export function extractNumbers(text: string): number[] {
  const t = text.replace(/[−–]/g, '-').replace(/(\d),(?=\d{3}\b)/g, '$1');
  return (t.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
}
const near = (a: number, b: number) => Math.abs(a - b) <= Math.max(0.051, Math.abs(b) * 0.0051);   // allows rounding to 1–2 decimals or 3 significant figures
/** Numbers in `text` that cannot be matched to any fact (as-is, scaled to billions/millions/trillions, or as a difference of a before/after pair). */
export function unsupportedNumbers(text: string, ctx: AnalystContext, allowYears = true): number[] {
  const vals = new Set<number>();
  const byKey = new Map<string, { before?: number; after?: number }>();
  for (const f of ctx.facts) {
    const v = typeof f.value === 'number' ? f.value : null; if (v === null) continue;
    for (const s of [1, 1e3, 1e6, 1e9, 1e12]) { vals.add(v / s); vals.add(Math.abs(v) / s); }
    const [k, side] = f.id.split('.');
    if (side === 'before' || side === 'after') byKey.set(k, { ...byKey.get(k), [side]: v });
  }
  for (const f of ctx.facts) if (typeof f.value === 'string') for (const n of extractNumbers(f.value)) vals.add(n);
  for (const { before, after } of byKey.values()) if (before !== undefined && after !== undefined) for (const s of [1, 1e3, 1e6, 1e9, 1e12]) vals.add(Math.abs(after - before) / s);
  return extractNumbers(text).filter((n) => !(allowYears && Number.isInteger(n) && n >= 1900 && n <= 2100) && ![...vals].some((v) => near(Math.abs(n), v)));
}

// ------------------------------------------------------------------ answer validation
const DEVANAGARI = '०१२३४५६७८९';
/** Devanagari digits to ASCII so Hindi answers are checked the same way. */
export const asciiDigits = (t: string) => t.replace(/[०-९]/g, (d) => String(DEVANAGARI.indexOf(d)));
const SCALES = [1, 1e3, 1e5, 1e6, 1e7, 1e9, 1e12];           // thousand, lakh, million, crore, billion, trillion

interface Tok { n: number; strict: boolean }
/** Numbers in a text with a flag for whether they are a statistic (percent, money, scale word, decimal) rather than a small counting integer. */
export function numberTokens(text: string): Tok[] {
  const t = asciiDigits(text).replace(/[−–]/g, '-').replace(/(\d),(?=\d{3}\b)/g, '$1').replace(/^\s*\d+[.)]\s/gm, '');   // list markers are not statistics
  const out: Tok[] = [];
  const re = /-?\d+(?:\.\d+)?/g; let m: RegExpExecArray | null;
  while ((m = re.exec(t))) {
    const n = Number(m[0]); const after = t.slice(m.index + m[0].length, m.index + m[0].length + 14).toLowerCase(); const before = t.slice(Math.max(0, m.index - 2), m.index);
    const strict = m[0].includes('.') || !Number.isInteger(n) || Math.abs(n) > 10 ||
      /^\s?(%|pp\b|percent|per cent|percentage|प्रतिशत|billion|million|trillion|thousand|lakh|crore|अरब|करोड़|लाख|ट्रिलियन|बिलियन|मिलियन)/.test(after) || /[$€£₹]/.test(before);
    out.push({ n, strict });
  }
  return out;
}

/** Direct matches allow rounding to one decimal (±0.05); large values (1,000 or more, usually scaled money) also allow 0.5% relative rounding. */
const near2 = (a: number, b: number) => Math.abs(a - b) <= Math.max(0.051, Math.abs(b) >= 1000 ? Math.abs(b) * 0.0051 : 0);
/**
 * Every number that the context can legitimately produce: fact values, scaled forms (thousand, lakh, million, crore, billion, trillion),
 * and a deliberately SMALL set of derived numbers: for a group, latest vs first, latest vs previous, consecutive steps and max vs min (difference and percentage change);
 * for before/after pairs, their difference. A larger set would let invented numbers match by chance.
 */
export function allowedNumbers(ctx: AnalystContext, extra: number[] = []): number[] {
  const vals = new Set<number>(extra);
  const groups = new Map<string, number[]>();
  const pairs = new Map<string, { before?: number; after?: number }>();
  for (const f of ctx.facts) {
    if (typeof f.value === 'number') {
      for (const sc of SCALES) { vals.add(f.value / sc); vals.add(Math.abs(f.value) / sc); }
      if (f.group) groups.set(f.group, [...(groups.get(f.group) ?? []), f.value]);
      const [k, side] = f.id.split('.');
      if (side === 'before' || side === 'after') pairs.set(k, { ...pairs.get(k), [side]: f.value });
    } else if (typeof f.value === 'string') for (const x of numberTokens(f.value)) vals.add(x.n);
    if (f.year) vals.add(f.year);
  }
  const diff = (a: number, b: number) => { for (const sc of SCALES) vals.add(Math.abs(b - a) / sc); if (a !== 0) vals.add(Math.abs(((b - a) / a) * 100)); };
  for (const { before, after } of pairs.values()) if (before !== undefined && after !== undefined) diff(before, after);
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    const n = g.length; diff(g[0], g[n - 1]); diff(g[n - 2], g[n - 1]); diff(Math.min(...g), Math.max(...g));
    for (let i = 1; i < n; i++) diff(g[i - 1], g[i]);
  }
  for (const f of ctx.facts) for (const x of numberTokens(f.label)) vals.add(x.n);
  return [...vals];
}

export interface AnswerCheck {
  ok: boolean;
  unsupportedNumbers: number[]; unsupportedYears: number[]; unsupportedSources: string[]; unsupportedUrls: string[]; forecastWording: string[];
  empty: boolean;
}
const SOURCE_NAMES = ['IMF', 'International Monetary Fund', 'OECD', 'Eurostat', 'Federal Reserve', 'European Central Bank', 'ECB', 'UNCTAD', 'WTO', 'World Trade Organization', 'Comtrade', 'World Bank', 'WITS',
  'Bloomberg', 'Reuters', 'Statista', 'CIA World Factbook', 'Trading Economics', 'FRED', 'Bank for International Settlements', 'Asian Development Bank', 'Reserve Bank of India', 'RBI', 'Wikipedia', 'S&P', "Moody's", 'Fitch', 'PwC', 'McKinsey', 'Goldman'];
/**
 * Checks an answer against the context it was given. This catches numbers, years, source names, web addresses and forecast wording that are not supported by the context.
 * It does NOT prove an answer is right: a correct number can still be attached to the wrong country or year, and reasoning can still be wrong. Treat it as a filter, not a guarantee.
 */
export function validateAnswer(text: string, ctx: AnalystContext, question = ''): AnswerCheck {
  const empty = !text.trim();
  const qNums = numberTokens(question).map((x) => x.n);
  const allowed = allowedNumbers(ctx, qNums);
  // Years must match exactly: a year stated in a fact (observation year, or written in a label or id) or in the question. No rounding tolerance.
  const years = new Set<number>(qNums.filter((v) => v >= 1900 && v <= 2100));
  for (const f of ctx.facts) { if (f.year) years.add(f.year); for (const x of numberTokens(f.label + ' ' + f.id)) if (Number.isInteger(x.n) && x.n >= 1900 && x.n <= 2100) years.add(x.n); }
  const bad: number[] = []; const badYears: number[] = [];
  for (const { n, strict } of numberTokens(text)) {
    if (Number.isInteger(n) && n >= 1900 && n <= 2100) { if (!years.has(n)) badYears.push(n); continue; }
    if (!strict) continue;
    if (!allowed.some((a) => near2(Math.abs(n), Math.abs(a)))) bad.push(n);
  }
  const ctxText = (ctx.sources.map((s) => s.label).join(' ') + ' ' + ctx.title + ' ' + ctx.subject).toLowerCase() + ' ' + question.toLowerCase();
  const unsupportedSources = SOURCE_NAMES.filter((n) => new RegExp(`(^|[^A-Za-z])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^A-Za-z]|$)`).test(text) && !ctxText.includes(n.toLowerCase()));
  const urls = (text.match(/https?:\/\/[^\s)>\]]+|www\.[^\s)>\]]+/gi) ?? []);
  const unsupportedUrls = urls.filter((u) => !ctx.sources.some((s) => s.url && u.startsWith(s.url)));
  const forecastWording: string[] = [];
  const fr = /\b(forecasts?|forecasted|predict(?:s|ed|ion|ions)?|projected to)\b/gi; let m: RegExpExecArray | null;
  while ((m = fr.exec(text))) { const lead = text.slice(Math.max(0, m.index - 40), m.index).toLowerCase(); if (!/(not|no|isn't|is not|never|rather than|instead of|nor|neither)\b[^.]*$/.test(lead)) forecastWording.push(m[0]); }
  const ok = !empty && !bad.length && !badYears.length && !unsupportedSources.length && !unsupportedUrls.length && !forecastWording.length;
  return { ok, unsupportedNumbers: bad, unsupportedYears: badYears, unsupportedSources, unsupportedUrls, forecastWording, empty };
}
export function describeCheck(c: AnswerCheck): string {
  const p: string[] = [];
  if (c.empty) p.push('the answer was empty');
  if (c.unsupportedNumbers.length) p.push(`numbers not in the data: ${c.unsupportedNumbers.join(', ')}`);
  if (c.unsupportedYears.length) p.push(`years not in the data: ${c.unsupportedYears.join(', ')}`);
  if (c.unsupportedSources.length) p.push(`sources not provided: ${c.unsupportedSources.join(', ')}`);
  if (c.unsupportedUrls.length) p.push('web addresses that were not provided');
  if (c.forecastWording.length) p.push(`forecast wording: ${c.forecastWording.join(', ')}`);
  return p.join('; ');
}

/** Plain, deterministic summary of the context facts. Used when the model is unavailable or its answer cannot be verified. Contains only values from the context. */
export function factSheet(ctx: AnalystContext, max = 40): string {
  const rows = ctx.facts.filter((f) => f.value !== null).slice(0, max).map((f) => `- ${f.label}: ${typeof f.value === 'number' ? readableValue(f.value, f.unit) : f.value}${f.unit ? ' ' + f.unit : ''}${f.year ? ` (${f.year})` : ''} [${f.origin}]`);
  const miss = ctx.missing.map((m) => `- Not available: ${m}`);
  return [`${ctx.title}: ${ctx.subject}`, ...rows, ...miss, ...ctx.warnings.map((w) => `- Note: ${w}`)].join('\n');
}
