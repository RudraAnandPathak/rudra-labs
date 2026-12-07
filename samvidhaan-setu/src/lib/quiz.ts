export interface Q { id: string; q: string; options: string[]; answer: number; ref: string; category: string; generated?: boolean }
export interface QuizStats { played: number; best: number; lastScore: number; lastOf: number; missed: Record<string, number>; byCategory: Record<string, { right: number; total: number }> }
export const emptyStats = (): QuizStats => ({ played: 0, best: 0, lastScore: 0, lastOf: 0, missed: {}, byCategory: {} });

export function pick(qs: Q[], n: number, rnd: () => number = Math.random): Q[] {
  const a = [...qs];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, n);
}

export function record(stats: QuizStats, answers: { q: Q; chosen: number }[]): QuizStats {
  const s: QuizStats = JSON.parse(JSON.stringify(stats));
  let right = 0;
  for (const { q, chosen } of answers) {
    const ok = chosen === q.answer; if (ok) right++;
    const c = (s.byCategory[q.category] ??= { right: 0, total: 0 }); c.total++; if (ok) c.right++;
    if (!ok) s.missed[q.id] = (s.missed[q.id] ?? 0) + 1;
  }
  s.played++; s.lastScore = right; s.lastOf = answers.length; s.best = Math.max(s.best, answers.length ? Math.round((right / answers.length) * 100) : 0);
  return s;
}
