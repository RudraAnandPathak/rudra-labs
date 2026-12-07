import { describe, expect, it } from 'vitest';
import { parseCve } from './nvdLive';
import sample from './__fixtures__/nvd-sample.json';
import expected from './__fixtures__/nvd-expected.json';

// The Python pipeline and the browser client parse NVD independently. They must agree on every field a reader sees.
describe('browser NVD parser matches the Python pipeline', () => {
  const raw = sample as unknown as Record<string, Parameters<typeof parseCve>[0]>;
  const exp = expected as Record<string, Record<string, unknown>>;
  for (const id of Object.keys(raw)) {
    it(id, () => {
      const c = parseCve(raw[id], '2026-11-25') as unknown as Record<string, unknown>;
      for (const k of ['id', 'published', 'modified', 'status', 'description', 'cvss', 'cwes', 'affected', 'references']) {
        expect(c[k], `${id}.${k}`).toEqual(exp[id][k]);
      }
    });
  }
  it('stamps provenance as NVD, official, high confidence', () => {
    const c = parseCve(raw[Object.keys(raw)[0]], '2026-11-25');
    expect(c.verification).toBe('OFFICIAL'); expect(c.confidence).toBe('HIGH'); expect(c.source).toMatch(/NVD|National Vulnerability/); expect(c.url).toMatch(/nvd\.nist\.gov/);
  });
});
