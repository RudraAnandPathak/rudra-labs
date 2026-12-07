import { describe, expect, it } from 'vitest';
import { fmtRange, fmtYear, yearsBetween, overlap, activeAt, fmtLife } from './dates';
import { search, retrieve } from './search';
import { resolveSource } from './sources';
import { localToday } from '../features/today/Today';

describe('dates', () => {
  it('formats BCE/CE', () => {
    expect(fmtYear(-500)).toBe('500 BCE');
    expect(fmtYear(1526)).toBe('1526 CE');
    expect(fmtRange({ start: -2600, end: -1900, approx: true })).toBe('c. 2600–1900 BCE');
    expect(fmtRange({ start: -27, end: 476 })).toBe('27 BCE – 476 CE');
    expect(fmtRange({ start: 1526, md: '04-21' })).toBe('21 April 1526 CE');
    expect(fmtRange({ start: -600, precision: 'century', approx: true })).toBe('c. 6th century BCE');
    expect(fmtRange({ start: 1950, ongoing: true })).toBe('1950 CE – present');
    expect(fmtLife({ y: 1869, md: '10-02' })).toBe('2 October 1869 CE');
  });
  it('counts years across the BCE/CE boundary with no year 0', () => {
    expect(yearsBetween(-1, 1)).toBe(1);
    expect(yearsBetween(-322, -185)).toBe(137);
    expect(yearsBetween(-27, 14)).toBe(40);
  });
  it('overlap and activity', () => {
    expect(overlap({ start: -322, end: -185 }, { start: -27, end: 476 })).toBeNull();
    expect(overlap({ start: -206, end: 220 }, { start: -27, end: 476 })).toEqual([-27, 220]);
    expect(activeAt({ start: 1950, ongoing: true }, 2026)).toBe(true);
  });
});

describe('search', () => {
  it('finds entities by name and prefix', () => {
    expect(search('maurya')[0].doc.ref.id).toBe('maurya');
    expect(search('taj')[0].doc.ref.id).toBe('taj-mahal');
    expect(search('ashok').some((h) => h.doc.ref.id === 'ashoka')).toBe(true);
    expect(search('zzzz')).toHaveLength(0);
  });
  it('filters by type', () => {
    expect(search('constitution', { types: ['event'] }).every((h) => h.doc.ref.type === 'event')).toBe(true);
  });
  it('retrieves relevant records for the spec example questions', () => {
    const ids = (q: string) => retrieve(q, 6).map((d) => d.ref.id);
    expect(ids('Why did the Roman Empire decline?')).toContain('roman-empire');
    expect(ids('What distinguished the Mauryan and Gupta administrations?')).toEqual(expect.arrayContaining(['maurya', 'gupta']));
    expect(ids('How did the Indian Constitution develop?').some((i) => i.startsWith('constitution'))).toBe(true);
    expect(ids('What were the consequences of the Industrial Revolution?')).toContain('industrial-revolution');
  });
});

describe('sources & today', () => {
  it('resolves source shorthands', () => {
    expect(resolveSource('wp:Maurya_Empire').url).toBe('https://en.wikipedia.org/wiki/Maurya_Empire');
    expect(resolveSource('src:asi').type).toBe('secondary');
    expect(resolveSource('brit:Gupta dynasty').isSearch).toBe(true);
  });
  it('finds local records for Republic Day', () => {
    expect(localToday('01-26').some((x) => x.text.includes('republic'))).toBe(true);
    expect(localToday('10-02').some((x) => x.text.includes('Gandhi'))).toBe(true);
  });
});
