import { describe, expect, it } from 'vitest';
import { buildSystemPrompt, parseGeminiResponse, parseMessages, toGeminiContents, MAX_CHARS, MAX_MESSAGES } from '../functions/api/_chat-lib';

const ctx = {
  site: { name: 'Rudra Labs', tagline: 'T', description: 'D', url: 'https://x.test' },
  projects: [
    { number: 1, name: 'Alpha', tagline: 'a', category: 'c', status: 'Completed', domains: ['AI'], liveUrl: 'https://a.test', intro: 'Intro A' },
    { number: 2, name: 'Beta', tagline: 'b', category: 'c', status: 'In Development', domains: [], intro: 'Intro B' },
  ],
};

describe('parseMessages', () => {
  it('accepts a valid history ending with a user turn', () => {
    const r = parseMessages({ messages: [{ role: 'user', content: 'hi' }, { role: 'assistant', content: 'yo' }, { role: 'user', content: 'more' }] });
    expect(r.ok && r.messages.length).toBe(3);
  });
  it('rejects empty, malformed and assistant-last input', () => {
    expect(parseMessages({}).ok).toBe(false);
    expect(parseMessages({ messages: [] }).ok).toBe(false);
    expect(parseMessages({ messages: [{ role: 'system', content: 'x' }] }).ok).toBe(false);
    expect(parseMessages({ messages: [{ role: 'user', content: 5 }] }).ok).toBe(false);
    expect(parseMessages({ messages: [{ role: 'user', content: 'a' }, { role: 'assistant', content: 'b' }] }).ok).toBe(false);
    expect(parseMessages({ messages: [{ role: 'user', content: '   ' }] }).ok).toBe(false);
  });
  it('truncates long messages and caps history length', () => {
    const long = 'x'.repeat(MAX_CHARS + 500);
    const r = parseMessages({ messages: [{ role: 'user', content: long }] });
    expect(r.ok && r.messages[0].content.length).toBe(MAX_CHARS);
    const many = Array.from({ length: 40 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: `m${i}` }));
    many.push({ role: 'user', content: 'last' });
    const r2 = parseMessages({ messages: many });
    expect(r2.ok && r2.messages.length).toBeLessThanOrEqual(MAX_MESSAGES);
    expect(r2.ok && r2.messages[0].role).toBe('user');
  });
});

describe('toGeminiContents', () => {
  it('maps assistant to the model role', () => {
    expect(toGeminiContents([{ role: 'user', content: 'a' }, { role: 'assistant', content: 'b' }]).map((c) => c.role)).toEqual(['user', 'model']);
  });
});

describe('buildSystemPrompt', () => {
  it('includes every project and flags a missing live link honestly', () => {
    const p = buildSystemPrompt(ctx);
    expect(p).toContain('Alpha');
    expect(p).toContain('https://a.test');
    expect(p).toContain('Beta');
    expect(p).toContain('no public live link yet');
    expect(p).toContain('Projects (2)');
    expect(p).toMatch(/Never invent/);
  });
  it('still works without context', () => {
    expect(buildSystemPrompt(null)).toContain('Rudra Labs');
  });
});

describe('parseGeminiResponse', () => {
  it('joins text parts and skips thought parts', () => {
    const r = parseGeminiResponse({ candidates: [{ content: { parts: [{ text: 'hidden', thought: true }, { text: 'Hello ' }, { text: 'world' }] } }] });
    expect(r).toEqual({ text: 'Hello world', blocked: false });
  });
  it('detects a blocked prompt', () => {
    expect(parseGeminiResponse({ promptFeedback: { blockReason: 'SAFETY' } })).toEqual({ text: '', blocked: true });
  });
  it('handles garbage', () => {
    expect(parseGeminiResponse(null)).toEqual({ text: '', blocked: false });
    expect(parseGeminiResponse({})).toEqual({ text: '', blocked: false });
  });
});
