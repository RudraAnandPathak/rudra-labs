import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { Index } from '../shared/retrieval';
import { answerQuestion, validate, extractJson, aiText } from '../shared/grounding';
import type { AiRunner, Chunk } from '../shared/types';

const corpus = JSON.parse(fs.readFileSync(path.join(__dirname, '../public/data/corpus.json'), 'utf8')).chunks as Chunk[];
const index = new Index(corpus);
const mock = (reply: unknown): AiRunner => ({ run: async () => ({ response: typeof reply === 'string' ? reply : JSON.stringify(reply) }) });

describe('retrieval', () => {
  it('finds Article 21 when asked about life and personal liberty', () => {
    const r = index.search('right to life and personal liberty', 6);
    expect(r.some((x) => x.chunk.id.startsWith('art:21'))).toBe(true);
  });
  it('boosts an explicitly named Article', () => {
    expect(index.search('what does Article 32 say', 3)[0].chunk.ref).toBe('32');
  });
  it('parses multiple article mentions', () => {
    expect(Index.articleMentions('Compare articles 14 and 15, and Art. 21A')).toEqual(['14', '15', '21A']);
  });
  it('finds the privacy judgment', () => {
    const r = index.search('is privacy a fundamental right', 6);
    expect(r.some((x) => x.chunk.id === 'case:puttaswamy-1')).toBe(true);
  });
  it('finds Article 22 for arrest rights', () => {
    expect(index.search('rights of an arrested person produced before magistrate', 6).some((x) => x.chunk.ref === '22')).toBe(true);
  });
});

describe('grounded answers', () => {
  const art21 = corpus.find((c) => c.id.startsWith('art:21') && c.ref === '21')!;
  const goodQuote = art21.text.slice(0, 60);

  it('accepts a verbatim-quoted, cited AI answer', async () => {
    const res = await answerQuestion('What does Article 21 protect?', { index, model: 'm', ai: mock({ answer: 'Article 21 protects life and personal liberty.', citations: [{ id: art21.id, quote: goodQuote }], insufficient: false }) });
    expect(res.mode).toBe('ai-grounded');
    expect(res.citations[0].id).toBe(art21.id);
    expect(res.disclaimer).toMatch(/not legal advice/);
  });
  it('rejects a fabricated quote and falls back to sources only', async () => {
    const res = await answerQuestion('What does Article 21 protect?', { index, model: 'm', ai: mock({ answer: 'Article 21 protects life.', citations: [{ id: art21.id, quote: 'This sentence is not in the Constitution at all.' }] }) });
    expect(res.mode).toBe('sources-only');
    expect(res.notices.join(' ')).toMatch(/quote-not-verbatim/);
  });
  it('rejects a citation to a source that was not retrieved', async () => {
    const res = await answerQuestion('What does Article 21 protect?', { index, model: 'm', ai: mock({ answer: 'x', citations: [{ id: 'art:99999', quote: 'whatever text here' }] }) });
    expect(res.mode).toBe('sources-only');
  });
  it('rejects an answer that names an Article not present in the sources', async () => {
    const res = await answerQuestion('What does Article 21 protect?', { index, model: 'm', ai: mock({ answer: 'Article 999 also protects this.', citations: [{ id: art21.id, quote: goodQuote }] }) });
    expect(res.mode).toBe('sources-only');
  });
  it('rejects an answer with no citations', async () => {
    const res = await answerQuestion('What does Article 21 protect?', { index, model: 'm', ai: mock({ answer: 'Life and liberty.', citations: [] }) });
    expect(res.mode).toBe('sources-only');
  });
  it('falls back when the model returns invalid JSON', async () => {
    const res = await answerQuestion('What does Article 21 protect?', { index, model: 'm', ai: mock('not json') });
    expect(res.mode).toBe('sources-only');
  });
  it('falls back when the AI call throws', async () => {
    const res = await answerQuestion('What does Article 21 protect?', { index, model: 'm', ai: { run: async () => { throw new Error('boom'); } } });
    expect(res.mode).toBe('sources-only');
    expect(res.notices[0]).toMatch(/did not respond/);
  });
  it('returns sources only with no AI binding', async () => {
    const res = await answerQuestion('What does Article 21 protect?', { index, model: 'm', ai: null });
    expect(res.mode).toBe('sources-only');
    expect(res.citations.length).toBeGreaterThan(0);
  });
  it('refuses when nothing relevant exists in the corpus', async () => {
    const res = await answerQuestion('best pizza toppings zxqv', { index, model: 'm', ai: mock({ answer: 'x', citations: [] }) });
    expect(res.mode).toBe('refused');
    expect(res.citations).toHaveLength(0);
  });
  it('refuses empty and over-long questions', async () => {
    expect((await answerQuestion('   ', { index, model: 'm', ai: null })).mode).toBe('refused');
    expect((await answerQuestion('a'.repeat(501), { index, model: 'm', ai: null })).mode).toBe('refused');
  });
  it('surfaces the struck-down flag for Article 124A', async () => {
    const res = await answerQuestion('What is Article 124A?', { index, model: 'm', ai: null });
    expect(res.notices.join(' ')).toMatch(/124A|NJAC|struck/i);
  });
});

describe('helpers', () => {
  it('extracts JSON embedded in prose', () => { expect(extractJson('Sure: {"a":1} done')).toEqual({ a: 1 }); });
  it('reads both Workers AI response shapes', () => {
    expect(aiText({ response: 'hi' })).toBe('hi');
    expect(aiText({ choices: [{ message: { content: 'yo' } }] })).toBe('yo');
  });
  it('validate rejects insufficient flag', () => { expect(validate({ answer: '', insufficient: true }, []).ok).toBe(false); });
});
