import { describe, it, expect } from 'vitest';
import { analyse, annotate, MAX_CHARS } from '../src/lib/explain';
import { draftRti } from '../src/lib/rti';
import { emptyStats, pick, record, type Q } from '../src/lib/quiz';
import { artSort, csvEscape } from '../src/lib/data';

const G = [{ term: 'Bail', plain: 'Temporary release', category: 'x' }, { term: 'Habeas corpus', plain: 'Produce the body', category: 'x' }, { term: 'Cause of action', plain: 'Facts giving a right to sue', category: 'x' }];

describe('document analysis', () => {
  const doc = 'The Tenant shall pay rent of Rs. 25,000 on or before 5th April 2025. The Landlord may terminate this agreement within 30 days of notice. Reference is made to Article 21 and Article 19(1)(a). The tenant waives all claims. Bail is not relevant here.';
  const a = analyse(doc, G);
  it('finds articles, money, dates and deadlines', () => {
    expect(a.articles).toEqual(['21', '19']);
    expect(a.findings.some((f) => f.kind === 'money' && /25,000/.test(f.text))).toBe(true);
    expect(a.findings.some((f) => f.kind === 'date' && /April 2025/.test(f.text))).toBe(true);
    expect(a.findings.some((f) => f.kind === 'deadline' && /30 days/.test(f.text))).toBe(true);
  });
  it('separates obligations from risk wording', () => {
    expect(a.findings.some((f) => f.kind === 'obligation' && /shall pay/.test(f.text))).toBe(true);
    expect(a.findings.some((f) => f.kind === 'risk' && /terminate/.test(f.text))).toBe(true);
  });
  it('counts glossary terms', () => { expect(a.terms.find((t) => t.term === 'Bail')?.count).toBe(1); });
  it('truncates very long input and says so', () => { expect(analyse('x '.repeat(MAX_CHARS), G).truncated).toBe(true); });
  it('handles empty text', () => { expect(analyse('', G).words).toBe(0); });
  it('annotates terms case-insensitively without losing text', () => {
    const segs = annotate('The court issued HABEAS CORPUS and bail.', G);
    expect(segs.map((s) => s.text).join('')).toBe('The court issued HABEAS CORPUS and bail.');
    expect(segs.filter((s) => s.plain).map((s) => s.text)).toEqual(['HABEAS CORPUS', 'bail']);
  });
  it('does not treat regex characters in glossary as patterns', () => { expect(() => annotate('a (b) c', [{ term: 'a (b) c+', plain: 'p', category: 'x' }])).not.toThrow(); });
});

describe('RTI draft', () => {
  const base = { applicant: 'A Citizen', address: 'Addr', authority: 'Dept X', pioAddress: '', subject: 'Road works', items: 'Copy of the work order\nPayment details', period: '2024-25', place: 'Pune', bpl: false };
  it('numbers the items and cites Section 6(1)', () => {
    const t = draftRti(base, '1 January 2026');
    expect(t).toMatch(/Section 6\(1\)/); expect(t).toMatch(/1\. Copy of the work order/); expect(t).toMatch(/2\. Payment details/); expect(t).toMatch(/2024-25/);
  });
  it('mentions fee exemption only when BPL is ticked', () => {
    expect(draftRti(base, 'd')).not.toMatch(/Section 7\(5\)/);
    expect(draftRti({ ...base, bpl: true }, 'd')).toMatch(/Section 7\(5\)/);
  });
  it('leaves clear placeholders when fields are empty', () => {
    expect(draftRti({ ...base, items: '', authority: '' }, 'd')).toMatch(/\[Name of public authority\]/);
  });
});

describe('quiz logic', () => {
  const qs: Q[] = Array.from({ length: 12 }, (_, i) => ({ id: 'q' + i, q: 'Q' + i, options: ['a', 'b', 'c'], answer: i % 3, ref: '21', category: i < 6 ? 'Rights' : 'Courts' }));
  it('picks the requested count without duplicates', () => { const p = pick(qs, 10); expect(p).toHaveLength(10); expect(new Set(p.map((x) => x.id)).size).toBe(10); });
  it('records scores, misses and categories', () => {
    const s = record(emptyStats(), [{ q: qs[0], chosen: 0 }, { q: qs[1], chosen: 0 }, { q: qs[7], chosen: 1 }]);
    expect(s.lastScore).toBe(2); expect(s.lastOf).toBe(3); expect(s.best).toBe(67); expect(s.missed['q1']).toBe(1); expect(s.byCategory['Rights']).toEqual({ right: 1, total: 2 });
  });
  it('does not mutate the previous stats', () => { const s0 = emptyStats(); record(s0, [{ q: qs[0], chosen: 1 }]); expect(s0.played).toBe(0); });
});

describe('helpers', () => {
  it('sorts article numbers naturally', () => { expect(['21A', '3', '21', '124A', '14'].sort(artSort)).toEqual(['3', '14', '21', '21A', '124A']); });
  it('escapes CSV fields', () => { expect(csvEscape('a,b')).toBe('"a,b"'); expect(csvEscape('say "hi"')).toBe('"say ""hi"""'); expect(csvEscape(null)).toBe(''); });
});
