// Parser smoke tests in Node. They exercise the same libraries as the Document Explainer (mammoth, pdfjs-dist)
// but via their Node entry points, so they do not prove the browser bundle works.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { analyse } from '../src/lib/explain';

const fx = (f: string) => fs.readFileSync(path.join(__dirname, 'fixtures', f));
const G = [{ term: 'Bail', plain: 'Temporary release', category: 'x' }];

describe('document parsers', () => {
  it('reads a DOCX and analyses it', async () => {
    const mammoth = await import('mammoth');
    const buf = fx('sample.docx');
    const { value } = await mammoth.extractRawText({ buffer: buf });
    const a = analyse(value, G);
    expect(a.articles).toContain('21');
    expect(a.findings.some((f) => f.kind === 'money')).toBe(true);
    expect(a.terms[0]?.term).toBe('Bail');
  });
  it('reads a PDF and analyses it', async () => {
    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const doc = await pdfjs.getDocument({ data: new Uint8Array(fx('sample.pdf')), useSystemFonts: true }).promise;
    const page = await doc.getPage(1);
    const text = (await page.getTextContent()).items.map((i) => ('str' in i ? i.str : '')).join(' ');
    const a = analyse(text, G);
    expect(a.articles).toContain('21');
    expect(a.findings.some((f) => f.kind === 'deadline')).toBe(true);
  });
});
