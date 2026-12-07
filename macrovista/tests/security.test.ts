// @vitest-environment node
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? (f === 'data' ? [] : walk(p)) : [p]; });
const KEY = /x-goog-api-key|GEMINI_API_KEY|generativelanguage|AIza[0-9A-Za-z_-]{20,}/;

describe('secret handling', () => {
  it('no browser-side source, shared module or public file refers to the Gemini key, header or host', () => {
    for (const f of [...walk('src'), ...walk('public'), ...walk('shared').filter((x) => !/analyst-context|context-build/.test(x))]) if (/\.(ts|tsx|js|json|html|svg|css)$/.test(f) || f.endsWith('_headers')) expect(readFileSync(f, 'utf8'), f).not.toMatch(KEY);
  });
  it('the built bundle (when present) contains no key, header or Gemini host', () => {
    if (!existsSync('dist/assets')) return; for (const f of readdirSync('dist/assets').filter((x) => x.endsWith('.js'))) expect(readFileSync(join('dist/assets', f), 'utf8'), f).not.toMatch(KEY);
  });
  it('the key is read only from the Pages Function environment and sent only in a header', () => {
    const s = readFileSync('functions/api/analyst.ts', 'utf8'); expect(s).toMatch(/env\.GEMINI_API_KEY/); expect(s).not.toMatch(/\?key=|key=\$\{/); expect(s).toMatch(/x-goog-api-key/);
  });
  it('local secret files are ignored by git and not shipped', () => { const g = readFileSync('.gitignore', 'utf8'); expect(g).toMatch(/\.dev\.vars/); expect(g).toMatch(/^\.env/m); expect(existsSync('.dev.vars')).toBe(false); expect(existsSync('.env')).toBe(false); });
  it('the CSP blocks third-party scripts, connections and framing', () => {
    const h = readFileSync('public/_headers', 'utf8'); expect(h).toMatch(/default-src 'self'/); expect(h).toMatch(/connect-src 'self'/); expect(h).toMatch(/frame-ancestors 'none'/); expect(h).not.toMatch(/unsafe-eval|script-src[^;]*unsafe-inline|https?:\/\//);
  });
  it('report previews run in a sandboxed frame without scripts', () => { const s = readFileSync('src/pages/Reports.tsx', 'utf8'); expect(s).toMatch(/sandbox=""/); expect(s).not.toMatch(/dangerouslySetInnerHTML/); });
  it('no component inserts raw HTML', () => { for (const f of walk('src').filter((x) => x.endsWith('.tsx'))) expect(readFileSync(f, 'utf8'), f).not.toMatch(/dangerouslySetInnerHTML|innerHTML\s*=/); });
});
