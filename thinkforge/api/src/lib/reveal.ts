import type { AnswerKeyRow, ProblemRow } from '../types';
import { DIFFICULTY_LEVELS } from './constants';
import { FROM_PROBLEMS, SUMMARY_COLUMNS, correctAnswerView, parseOptions, successRate, toSummary, visible } from './problems';

export async function loadAnswerKey(db: D1Database, problemId: number): Promise<AnswerKeyRow> {
  const key = await db.prepare('SELECT * FROM answer_keys WHERE problem_id = ?1').bind(problemId).first<AnswerKeyRow>();
  if (!key) throw new Error(`Problem ${problemId} has no answer key`);
  return key;
}

export async function problemStats(db: D1Database, row: ProblemRow) {
  const since = new Date(Date.now() - 29 * 86_400_000).toISOString().slice(0, 10);
  const { results } = await db
    .prepare(
      `SELECT substr(created_at, 1, 10) AS day, COUNT(*) AS attempts, SUM(is_correct) AS correct
       FROM submissions WHERE problem_id = ?1 AND created_at >= ?2 GROUP BY day ORDER BY day`,
    )
    .bind(row.id, since)
    .all<{ day: string; attempts: number; correct: number }>();
  return {
    attempts: row.attempts,
    correct: row.correct,
    incorrect: row.attempts - row.correct,
    success_rate: successRate(row.attempts, row.correct),
    timeline: results,
  };
}

/** Distribution of submitted answers. Only returned after the visitor has submitted. */
export async function answerDistribution(db: D1Database, row: ProblemRow) {
  if (row.question_type === 'mcq') {
    const { results } = await db
      .prepare('SELECT answer, COUNT(*) AS count FROM submissions WHERE problem_id = ?1 GROUP BY answer')
      .bind(row.id)
      .all<{ answer: string; count: number }>();
    const counts = new Map(results.map((r) => [r.answer, r.count]));
    return parseOptions(row.options_json).map((o) => ({ answer: o.key, count: counts.get(o.key) ?? 0 }));
  }
  const { results } = await db
    .prepare(
      `SELECT answer, COUNT(*) AS count FROM submissions WHERE problem_id = ?1
       GROUP BY answer ORDER BY count DESC, answer LIMIT 6`,
    )
    .bind(row.id)
    .all<{ answer: string; count: number }>();
  return results;
}

export async function relatedProblems(db: D1Database, row: ProblemRow, now: string) {
  const { results } = await db
    .prepare(
      `SELECT ${SUMMARY_COLUMNS} ${FROM_PROBLEMS}
       WHERE ${visible('?1')} AND p.id != ?2
       ORDER BY (p.category_id = ?3) DESC, ABS(p.difficulty - ?4) ASC, p.published_at DESC
       LIMIT 4`,
    )
    .bind(now, row.id, row.category_id, row.difficulty)
    .all<ProblemRow>();
  return results.map((r) => toSummary(r));
}

export type SubmissionRow = { answer: string; is_correct: number; created_at: string };

export async function buildReveal(db: D1Database, row: ProblemRow, submission: SubmissionRow, now: string) {
  const [key, stats, distribution, related] = await Promise.all([
    loadAnswerKey(db, row.id),
    problemStats(db, row),
    answerDistribution(db, row),
    relatedProblems(db, row, now),
  ]);
  const points = submission.is_correct ? (DIFFICULTY_LEVELS.find((d) => d.level === row.difficulty)?.points ?? 0) : 0;
  return {
    result: {
      is_correct: submission.is_correct === 1,
      submitted_answer: submission.answer,
      submitted_at: submission.created_at,
      points,
    },
    correct_answer: correctAnswerView(row, key),
    explanation: row.explanation,
    stats,
    answer_distribution: distribution,
    related,
  };
}
