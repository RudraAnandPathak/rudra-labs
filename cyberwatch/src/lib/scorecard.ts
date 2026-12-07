import { DOMAINS, QUESTIONS, TIERS, type DomainId, type Question } from '../content/scorecard';

export interface DomainScore { id: DomainId; name: string; weight: number; got: number; max: number; pct: number; contribution: number }
export interface Action { q: Question; gap: number; impact: number }
export interface Result { overall: number; tier: { name: string; text: string }; domains: DomainScore[]; actions: Action[]; complete: boolean; answered: number }

const MAX_POINTS = 3;

/** answers maps a question id to the index of the chosen option. Unanswered questions score nothing and mark the result incomplete. */
export function scoreAnswers(answers: Record<string, number>): Result {
  const domains: DomainScore[] = DOMAINS.map((d) => {
    const qs = QUESTIONS.filter((q) => q.domain === d.id);
    const got = qs.reduce((s, q) => s + (answers[q.id] != null ? q.options[answers[q.id]]?.points ?? 0 : 0), 0);
    const max = qs.length * MAX_POINTS;
    return { id: d.id, name: d.name, weight: d.weight, got, max, pct: max ? Math.round((got / max) * 100) : 0, contribution: max ? (d.weight * got) / max : 0 };
  });
  const overall = Math.round(domains.reduce((s, d) => s + d.contribution, 0));
  const answered = QUESTIONS.filter((q) => answers[q.id] != null).length;
  const actions: Action[] = QUESTIONS.filter((q) => answers[q.id] != null).map((q) => {
    const d = DOMAINS.find((x) => x.id === q.domain)!;
    const n = QUESTIONS.filter((x) => x.domain === q.domain).length;
    const gap = MAX_POINTS - (q.options[answers[q.id]]?.points ?? 0);
    return { q, gap, impact: (d.weight / n) * (gap / MAX_POINTS) };
  }).filter((a) => a.gap > 0).sort((a, b) => b.impact - a.impact || a.q.id.localeCompare(b.q.id));
  return { overall, tier: TIERS.find((t) => overall >= t.min)!, domains, actions, complete: answered === QUESTIONS.length, answered };
}
