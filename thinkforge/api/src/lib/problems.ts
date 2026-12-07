import type { AnswerKeyRow, McqOption, ProblemRow } from '../types';
import { describeTolerance } from './answers';
import { DIFFICULTY_LEVELS, formatNumber } from './constants';

/** A problem is publicly visible when published and its publication time has passed. */
export const visible = (param = '?', alias = 'p') =>
  `${alias}.status = 'published' AND ${alias}.published_at IS NOT NULL AND ${alias}.published_at <= ${param}`;

export const PROBLEM_COLUMNS = `
  p.id, p.number, p.title, p.statement, p.category_id, c.slug AS category_slug, c.name AS category_name,
  p.difficulty, p.question_type, p.options_json, p.explanation, p.status, p.published_at, p.featured,
  p.attempts, p.correct, p.created_at, p.updated_at`;

export const SUMMARY_COLUMNS = `
  p.id, p.number, p.title, substr(p.statement, 1, 1200) AS statement, p.category_id,
  c.slug AS category_slug, c.name AS category_name, p.difficulty, p.question_type, p.status,
  p.published_at, p.featured, p.attempts, p.correct, p.created_at, p.updated_at`;

export const FROM_PROBLEMS = `FROM problems p JOIN categories c ON c.id = p.category_id`;

export function parseOptions(json: string | null): McqOption[] {
  if (!json) return [];
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

export function successRate(attempts: number, correct: number): number | null {
  return attempts > 0 ? Math.round((correct / attempts) * 1000) / 1000 : null;
}

/**
 * Short plain excerpt of a markdown statement, safe to render with the same
 * Markdown+KaTeX renderer: drops images/headings, never cuts inside $...$.
 */
export function excerpt(statement: string, max = 220): string {
  const paragraphs = statement
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/```[\s\S]*?```/g, '')
    // Short display equations become inline maths; long ones are elided.
    .replace(/\$\$([\s\S]*?)\$\$/g, (_m, tex: string) => {
      const t = tex.replace(/\s+/g, ' ').trim();
      return t.length <= 80 ? ` $${t}$ ` : ' … ';
    })
    .split(/\n\s*\n/)
    .map((p) =>
      p
        .replace(/^#+\s*/gm, '')
        .replace(/\s+/g, ' ')
        .trim(),
    )
    .filter((p) => p.length > 0);
  // Join paragraphs until there is enough text for a meaningful preview.
  let text = '';
  for (const p of paragraphs) {
    text = text ? `${text} ${p}` : p;
    if (text.length >= 90) break;
  }
  if (text.length <= max) return text;
  let cut = text.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  if (lastSpace > max * 0.6) cut = cut.slice(0, lastSpace);
  // Ensure an even number of unescaped `$` so inline math is never left open.
  const dollars = cut.match(/(?<!\\)\$/g)?.length ?? 0;
  if (dollars % 2 === 1) cut = cut.slice(0, cut.lastIndexOf('$')).trimEnd();
  return `${cut} …`;
}

export function difficultyLabel(level: number): string {
  return DIFFICULTY_LEVELS.find((d) => d.level === level)?.label ?? 'Unknown';
}

export type PublicSummary = ReturnType<typeof toSummary>;

export function toSummary(row: ProblemRow, extra: { my_result?: number | null } = {}) {
  return {
    number: row.number,
    number_label: formatNumber(row.number),
    title: row.title,
    excerpt: excerpt(row.statement),
    category: { slug: row.category_slug, name: row.category_name },
    difficulty: row.difficulty,
    difficulty_label: difficultyLabel(row.difficulty),
    question_type: row.question_type,
    published_at: row.published_at,
    featured: row.featured === 1,
    attempts: row.attempts,
    correct: row.correct,
    success_rate: successRate(row.attempts, row.correct),
    ...(extra.my_result === undefined
      ? {}
      : { my_status: extra.my_result === null ? 'unattempted' : extra.my_result === 1 ? 'solved' : 'incorrect' }),
  };
}

export function toPublicDetail(row: ProblemRow) {
  const summary = toSummary(row);
  return {
    ...summary,
    statement: row.statement,
    // Options are public; the correct option is NOT included.
    options: row.question_type === 'mcq' ? parseOptions(row.options_json).map((o) => ({ key: o.key, text: o.text })) : null,
    archived: row.status === 'archived',
  };
}

export function correctAnswerView(row: Pick<ProblemRow, 'question_type' | 'options_json'>, key: AnswerKeyRow) {
  if (row.question_type === 'mcq') {
    const opt = parseOptions(row.options_json).find((o) => o.key === key.correct_option);
    return { type: 'mcq' as const, option: key.correct_option, text: opt?.text ?? '' };
  }
  const mode = key.tolerance_mode ?? 'exact';
  const tol = key.tolerance ?? 0;
  return {
    type: 'numerical' as const,
    value: key.numeric_value,
    tolerance_mode: mode,
    tolerance: tol,
    tolerance_text: describeTolerance(mode, tol),
  };
}

export function displayState(row: Pick<ProblemRow, 'status' | 'published_at'>, now: string) {
  if (row.status === 'published' && row.published_at && row.published_at > now) return 'scheduled';
  return row.status;
}

/**
 * Case-insensitive substring match. Uses instr() rather than LIKE because D1
 * limits LIKE patterns to 50 bytes, and instr() needs no wildcard escaping.
 */
export const contains = (column: string, param = '?') => `instr(lower(${column}), lower(${param})) > 0`;
