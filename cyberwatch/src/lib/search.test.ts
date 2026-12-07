import { describe, expect, it } from 'vitest';
import { Index, tokenize, type Doc } from './search';

const d = (id: string, title: string, text: string, kind: Doc['kind'] = 'cve'): Doc => ({ id, kind, title, text, url: 'u', source: 's', date: null, retrieved: null, verification: 'OFFICIAL', confidence: 'HIGH' });

describe('tokenize', () => {
  it('keeps CVE and CWE identifiers whole, drops stop words, lower-cases', () => {
    expect(tokenize('What is CVE-2021-44228 in the Log4j library?')).toEqual(['cve-2021-44228', 'log4j', 'library']);
    expect(tokenize('CWE-79 cross-site scripting')).toContain('cwe-79');
  });
});

describe('BM25 index', () => {
  const idx = new Index([
    d('a', 'CVE-2021-44228 Log4Shell', 'Remote code execution in Apache Log4j2 via JNDI lookups'),
    d('b', 'CVE-2022-0001', 'Information disclosure in a router'),
    d('c', 'Ransomware', 'Malware that encrypts files and demands payment', 'term'),
  ]);
  it('ranks an exact identifier first', () => { expect(idx.search('CVE-2021-44228')[0].doc.id).toBe('a'); });
  it('finds by topic words and respects the kind filter', () => {
    expect(idx.search('malware encrypts files')[0].doc.id).toBe('c');
    expect(idx.search('router', 5, (x) => x.kind === 'term')).toHaveLength(0);
  });
  it('returns nothing when no word matches, rather than the nearest random thing', () => { expect(idx.search('zzzzqq')).toEqual([]); });
  it('weights title words above body words', () => {
    const i2 = new Index([d('t', 'Widget overflow', 'nothing'), d('x', 'Other', 'widget overflow widget overflow')]);
    expect(i2.search('widget overflow')[0].doc.id).toBe('t');
  });
});
