import type { QuizQ } from '../content/lessons';

export interface Graded { correct: number; total: number; pct: number; wrong: number[] }

export function gradeQuiz(qs: QuizQ[], picks: (number | null)[]): Graded {
  let correct = 0; const wrong: number[] = [];
  qs.forEach((q, i) => { if (picks[i] === q.answer) correct += 1; else wrong.push(i); });
  return { correct, total: qs.length, pct: qs.length ? Math.round((correct / qs.length) * 100) : 0, wrong };
}

/** A small deterministic shuffle so a quiz can be reproduced in tests. */
export function shuffled<T>(items: T[], seed: number): T[] {
  const a = [...items];
  let s = seed >>> 0 || 1;
  const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
