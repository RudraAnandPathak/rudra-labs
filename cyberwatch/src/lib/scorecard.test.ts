import { describe, expect, it } from 'vitest';
import { DOMAINS, QUESTIONS } from '../content/scorecard';
import { scoreAnswers } from './scorecard';

describe('scorecard content', () => {
  it('has 18 questions in 6 domains of 3, and weights summing to 100', () => {
    expect(QUESTIONS).toHaveLength(18); expect(DOMAINS).toHaveLength(6);
    expect(DOMAINS.reduce((s, d) => s + d.weight, 0)).toBe(100);
    for (const d of DOMAINS) expect(QUESTIONS.filter((q) => q.domain === d.id)).toHaveLength(3);
  });
  it('every question offers a best answer worth 3 points and a worst worth 0', () => {
    for (const q of QUESTIONS) { const pts = q.options.map((o) => o.points); expect(Math.max(...pts)).toBe(3); expect(Math.min(...pts)).toBe(0); expect(q.fix.length).toBeGreaterThan(10); }
  });
  it('question ids are unique', () => { expect(new Set(QUESTIONS.map((q) => q.id)).size).toBe(QUESTIONS.length); });
});

describe('scoreAnswers', () => {
  const best = Object.fromEntries(QUESTIONS.map((q) => [q.id, q.options.findIndex((o) => o.points === 3)]));
  const worst = Object.fromEntries(QUESTIONS.map((q) => [q.id, q.options.findIndex((o) => o.points === 0)]));
  it('scores 100 for the best answers and 0 for the worst', () => {
    expect(scoreAnswers(best).overall).toBe(100); expect(scoreAnswers(best).tier.name).toBe('Strong');
    expect(scoreAnswers(worst).overall).toBe(0); expect(scoreAnswers(worst).tier.name).toBe('Needs attention');
  });
  it('proposes no actions when everything is best, and one per imperfect answer otherwise', () => {
    expect(scoreAnswers(best).actions).toHaveLength(0);
    expect(scoreAnswers(worst).actions).toHaveLength(18);
  });
  it('orders actions by score impact, so MFA gaps outrank backup gaps of equal size', () => {
    const r = scoreAnswers(worst);
    const impacts = r.actions.map((a) => a.impact);
    expect([...impacts].sort((a, b) => b - a)).toEqual(impacts);
    expect(r.actions[0].q.domain).toBe('mfa');
  });
  it('fixing the top action raises the score by about its stated impact', () => {
    const r = scoreAnswers(worst); const top = r.actions[0];
    const improved = { ...worst, [top.q.id]: top.q.options.findIndex((o) => o.points === 3) };
    expect(scoreAnswers(improved).overall - r.overall).toBeCloseTo(top.impact, 0);
  });
  it('flags an incomplete questionnaire and counts unanswered as zero', () => {
    const r = scoreAnswers({ [QUESTIONS[0].id]: 3 });
    expect(r.complete).toBe(false); expect(r.answered).toBe(1); expect(r.overall).toBeLessThan(10);
  });
  it('per-domain contributions add up to the overall score', () => {
    const mid = scoreAnswers(Object.fromEntries(QUESTIONS.map((q) => [q.id, 1])));
    expect(Math.round(mid.domains.reduce((s, d) => s + d.contribution, 0))).toBe(mid.overall);
  });
});
