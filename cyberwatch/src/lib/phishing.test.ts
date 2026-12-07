import { describe, expect, it } from 'vitest';
import { SCENARIOS } from '../content/phishing';
import { MAX_PER_ROUND, clueIds, scoreRound, tier } from './phishScore';

describe('scenario integrity', () => {
  it('has a mix of phishing and genuine messages', () => {
    expect(SCENARIOS.length).toBeGreaterThanOrEqual(12);
    expect(SCENARIOS.filter((s) => !s.phish).length).toBeGreaterThanOrEqual(3);
    expect(SCENARIOS.filter((s) => s.phish).length).toBeGreaterThanOrEqual(8);
  });
  it('every clue used in a message is explained, and every explained clue is used', () => {
    for (const s of SCENARIOS) {
      const used = clueIds(s);
      expect(Object.keys(s.clues).sort(), s.id).toEqual([...used].sort());
      for (const c of Object.values(s.clues)) { expect(c.label.length).toBeGreaterThan(3); expect(c.why.length).toBeGreaterThan(30); }
    }
  });
  it('genuine messages have no clues; phishing messages have at least two', () => {
    for (const s of SCENARIOS) { if (s.phish) expect(clueIds(s).length, s.id).toBeGreaterThanOrEqual(2); else expect(clueIds(s), s.id).toEqual([]); }
  });
  it('is entirely fictional: only .example domains, and no real brand names', () => {
    const text = JSON.stringify(SCENARIOS);
    const hosts = [...text.matchAll(/(?:https?:\/\/|@)([a-z0-9.-]+\.[a-z]{2,})/gi)].map((m) => m[1].toLowerCase());
    for (const h of hosts) expect(h.endsWith('.example'), h).toBe(true);
    const bare = [...text.matchAll(/\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(com|net|org|in|io|co|gov|edu)\b/gi)].map((m) => m[0]).filter((h) => !h.endsWith('.example') && !/cybercrime\.gov\.in/.test(h));
    expect(bare).toEqual([]);
    for (const brand of ['sbi', 'hdfc', 'icici', 'paytm', 'phonepe', 'gpay', 'amazon', 'flipkart', 'netflix', 'microsoft', 'google', 'whatsapp', 'jio', 'airtel', 'fedex', 'dhl', 'paypal']) {
      expect(new RegExp(`\\b${brand}\\b`, 'i').test(text.replace(/WhatsApp/g, '')), brand).toBe(false);
    }
  });
  it('ids are unique and each scenario has setup, verdict and action text', () => {
    expect(new Set(SCENARIOS.map((s) => s.id)).size).toBe(SCENARIOS.length);
    for (const s of SCENARIOS) { expect(s.setup.length).toBeGreaterThan(20); expect(s.verdict.length).toBeGreaterThan(20); expect(s.action.length).toBeGreaterThan(20); }
  });
});

describe('scoreRound', () => {
  const phish = SCENARIOS.find((s) => s.id === 'bank-suspend')!;
  const genuine = SCENARIOS.find((s) => s.id === 'signin-alert')!;
  const ids = clueIds(phish);
  it('gives full marks for the right verdict and every clue', () => { expect(scoreRound(phish, { verdict: true, flagged: ids }).points).toBe(MAX_PER_ROUND); });
  it('gives 3 for the right verdict with no clues found, and 0 for the wrong verdict with none', () => {
    expect(scoreRound(phish, { verdict: true, flagged: [] }).points).toBe(3); expect(scoreRound(phish, { verdict: false, flagged: [] }).points).toBe(0);
  });
  it('scales evidence points by the share of clues found', () => {
    const r = scoreRound(phish, { verdict: true, flagged: [ids[0]] });
    expect(r.points).toBeCloseTo(3 + 2 / ids.length, 1); expect(r.found).toEqual([ids[0]]); expect(r.missed).toHaveLength(ids.length - 1);
  });
  it('charges half a point per false flag, never going below zero', () => {
    expect(scoreRound(genuine, { verdict: false, flagged: ['x:0:0'] }).points).toBe(4.5);
    expect(scoreRound(genuine, { verdict: false, flagged: ['x:1', 'x:2', 'x:3', 'x:4', 'x:5'] }).points).toBe(3);
    expect(scoreRound(genuine, { verdict: true, flagged: ['x:1', 'x:2', 'x:3', 'x:4', 'x:5'] }).points).toBe(0);
  });
  it('a genuine message flagged clean and called genuine scores the maximum', () => { expect(scoreRound(genuine, { verdict: false, flagged: [] }).points).toBe(MAX_PER_ROUND); });
});

describe('tier', () => { it('maps percentages to the four tiers', () => { expect(tier(95).name).toBe('Sharp eye'); expect(tier(75).name).toBe('Good instincts'); expect(tier(55).name).toBe('Getting there'); expect(tier(10).name).toBe('Worth another go'); }); });
