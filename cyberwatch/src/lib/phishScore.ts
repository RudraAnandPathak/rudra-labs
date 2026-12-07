import type { Scenario } from '../content/phishing';

export interface Round { verdict: boolean; flagged: string[] }
export interface RoundResult { verdictOk: boolean; found: string[]; missed: string[]; falseFlags: string[]; points: number; max: number }

export const MAX_PER_ROUND = 5;

/** Clue ids in a scenario, in the order they appear. */
export function clueIds(s: Scenario): string[] {
  const ids: string[] = [];
  for (const p of s.parts) for (const seg of p.segs) if (seg.c && !ids.includes(seg.c)) ids.push(seg.c);
  return ids;
}

/**
 * Three points for the right verdict. Two more for evidence: the share of real clues found,
 * less half a point for each thing flagged that was not a clue (never below zero).
 * A genuine message earns the two evidence points for flagging nothing.
 */
export function scoreRound(s: Scenario, r: Round): RoundResult {
  const ids = clueIds(s);
  const found = r.flagged.filter((f) => ids.includes(f));
  const falseFlags = r.flagged.filter((f) => !ids.includes(f));
  const missed = ids.filter((i) => !found.includes(i));
  const verdictOk = r.verdict === s.phish;
  const evidence = ids.length === 0 ? 2 : 2 * (new Set(found).size / ids.length);
  const pts = (verdictOk ? 3 : 0) + Math.max(0, evidence - 0.5 * falseFlags.length);
  return { verdictOk, found, missed, falseFlags, points: Math.round(pts * 100) / 100, max: MAX_PER_ROUND };
}

export function tier(pct: number): { name: string; text: string } {
  if (pct >= 90) return { name: 'Sharp eye', text: 'You catch both the obvious and the subtle signs, and you do not cry wolf on genuine messages.' };
  if (pct >= 70) return { name: 'Good instincts', text: 'You spot most scams. Review the clues you missed, especially in the genuine messages.' };
  if (pct >= 50) return { name: 'Getting there', text: 'You catch the obvious ones. Practise checking the real web address and asking whether a request makes sense.' };
  return { name: 'Worth another go', text: 'Scammers rely on speed. Try again slowly, and read the explanations for each message.' };
}
