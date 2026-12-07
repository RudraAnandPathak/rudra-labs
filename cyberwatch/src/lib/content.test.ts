import { describe, expect, it } from 'vitest';
import { GLOSSARY, findTerm } from '../content/glossary';
import { GUIDES, genericSteps, guideFor } from '../content/defence';
import { LESSONS } from '../content/lessons';
import { gradeQuiz, shuffled } from './quiz';

describe('lessons', () => {
  it('has well-formed quizzes: answer index inside the options, explanations present', () => {
    expect(LESSONS.length).toBeGreaterThanOrEqual(10);
    for (const l of LESSONS) {
      expect(l.quiz.length, l.id).toBeGreaterThanOrEqual(2); expect(l.sources.length, l.id).toBeGreaterThan(0); expect(l.actions.length, l.id).toBeGreaterThan(2);
      for (const q of l.quiz) { expect(q.options.length).toBeGreaterThanOrEqual(2); expect(q.answer).toBeGreaterThanOrEqual(0); expect(q.answer).toBeLessThan(q.options.length); expect(q.why.length).toBeGreaterThan(20); }
      for (const s of l.sources) expect(s.url).toMatch(/^https:\/\//);
    }
  });
  it('lesson ids are unique', () => { expect(new Set(LESSONS.map((l) => l.id)).size).toBe(LESSONS.length); });
  it('the correct answer is not always the same position', () => {
    const pos = new Set(LESSONS.flatMap((l) => l.quiz.map((q) => q.answer)));
    expect(pos.size).toBeGreaterThan(1);
  });
});

describe('glossary', () => {
  it('has at least 60 unique terms, each with a definition', () => {
    expect(GLOSSARY.length).toBeGreaterThanOrEqual(60);
    expect(new Set(GLOSSARY.map((t) => t.term.toLowerCase())).size).toBe(GLOSSARY.length);
    for (const t of GLOSSARY) expect(t.def.length, t.term).toBeGreaterThan(30);
  });
  it('finds a term by name or alias, case-insensitively, and returns null otherwise', () => {
    expect(findTerm('Phishing')?.term).toBe('Phishing'); expect(findTerm('2fa')?.term).toBe('Multi-factor authentication'); expect(findTerm('CISA KEV')?.term).toBe('KEV'); expect(findTerm('banana')).toBeNull();
  });
});

describe('defensive guidance', () => {
  it('describes defence only: no payloads or attack steps', () => {
    const text = JSON.stringify(GUIDES).toLowerCase();
    for (const bad of ['payload', '<script', "' or 1=1", 'union select', 'jndi:']) expect(text.includes(bad), bad).toBe(false);
  });
  it('gives builders and users at least one step each', () => { for (const g of Object.values(GUIDES)) { expect(g.users.length).toBeGreaterThan(0); expect(g.builders.length).toBeGreaterThan(0); } });
  it('looks guidance up by CWE and ignores unknown ones', () => { expect(guideFor(['CWE-89', 'CWE-0'])).toHaveLength(1); });
  it('puts the urgent step first for an exploited vulnerability', () => { expect(genericSteps({ kev: true, scored: true })[0]).toMatch(/urgent/i); expect(genericSteps({ kev: false, scored: true })[0]).not.toMatch(/urgent/i); });
});

describe('quiz helpers', () => {
  const qs = LESSONS[0].quiz;
  it('grades answers and lists the wrong ones', () => {
    const g = gradeQuiz(qs, qs.map((q) => q.answer)); expect(g).toMatchObject({ correct: qs.length, total: qs.length, pct: 100, wrong: [] });
    const h = gradeQuiz(qs, qs.map(() => null)); expect(h.correct).toBe(0); expect(h.wrong).toHaveLength(qs.length);
  });
  it('the shuffle is a deterministic permutation', () => {
    const a = [1, 2, 3, 4, 5, 6, 7, 8]; expect(shuffled(a, 5)).toEqual(shuffled(a, 5)); expect([...shuffled(a, 5)].sort()).toEqual(a); expect(a).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });
});
