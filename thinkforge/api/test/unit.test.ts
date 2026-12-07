import { describe, expect, it } from 'vitest';
import { buildOptions, parseNumericInput, verifyMcq, verifyNumeric } from '../src/lib/answers';
import { issueAdminToken, verifyAdminToken } from '../src/lib/auth';
import { hashPassword, verifyPassword } from '../src/lib/crypto';
import { addDays, dayWindow, localDate, pickIndex } from '../src/lib/daily';
import { sniffImage, unsafeSvgReason } from '../src/lib/images';
import { excerpt } from '../src/lib/problems';

describe('parseNumericInput', () => {
  it.each([
    ['42', 42, '42'],
    ['-7', -7, '-7'],
    ['+3', 3, '3'],
    ['3.14', 3.14, '3.14'],
    ['.5', 0.5, '0.5'],
    ['-0.25', -0.25, '-0.25'],
    ['6.02e23', 6.02e23, '6.02e+23'],
    ['1E-9', 1e-9, '1e-9'],
    ['6.02×10^23', 6.02e23, '6.02e+23'],
    ['6.02 x 10^-3', 6.02e-3, '0.00602'],
    ['2*10^(5)', 2e5, '200000'],
    ['1,000,000', 1e6, '1000000'],
    ['1 000 000', 1e6, '1000000'],
    ['1_000', 1000, '1000'],
    ['−5', -5, '-5'],
  ])('accepts %s', (input, value, canonical) => {
    const r = parseNumericInput(input);
    expect(r).not.toBeNull();
    expect(r!.value).toBeCloseTo(value, 12);
    expect(r!.canonical).toBe(canonical);
  });

  it.each(['', 'abc', '1/2', '2+2', 'NaN', 'Infinity', '1,00', '1.2.3', '--1', '1e', 'e5', '1'.repeat(65)])('rejects %j', (input) => {
    expect(parseNumericInput(input)).toBeNull();
  });

  it('keeps arbitrary precision for large integers', () => {
    const r = parseNumericInput('12345678901234567890123');
    expect(r!.bigint).toBe(12345678901234567890123n);
    expect(r!.canonical).toBe('12345678901234567890123');
  });
});

describe('verifyNumeric', () => {
  it('exact integers compare with full precision', () => {
    const key = { value: '12345678901234567890123', mode: 'exact' as const, tolerance: 0 };
    expect(verifyNumeric(key, '12345678901234567890123')!.correct).toBe(true);
    expect(verifyNumeric(key, '12345678901234567890124')!.correct).toBe(false);
  });
  it('exact decimals', () => {
    const key = { value: '0.3', mode: 'exact' as const, tolerance: 0 };
    expect(verifyNumeric(key, '0.30')!.correct).toBe(true);
    expect(verifyNumeric(key, '3e-1')!.correct).toBe(true);
    expect(verifyNumeric(key, '0.31')!.correct).toBe(false);
  });
  it('absolute tolerance is inclusive', () => {
    const key = { value: '3.14159', mode: 'absolute' as const, tolerance: 0.001 };
    expect(verifyNumeric(key, '3.1416')!.correct).toBe(true);
    expect(verifyNumeric(key, '3.14059')!.correct).toBe(true);
    expect(verifyNumeric(key, '3.1431')!.correct).toBe(false);
  });
  it('relative tolerance', () => {
    const key = { value: '6.02e23', mode: 'relative' as const, tolerance: 0.01 };
    expect(verifyNumeric(key, '6.05e23')!.correct).toBe(true);
    expect(verifyNumeric(key, '6.1e23')!.correct).toBe(false);
  });
  it('negative values', () => {
    const key = { value: '-273.15', mode: 'absolute' as const, tolerance: 0.5 };
    expect(verifyNumeric(key, '-273')!.correct).toBe(true);
    expect(verifyNumeric(key, '273.15')!.correct).toBe(false);
  });
  it('returns null for unparseable input', () => {
    expect(verifyNumeric({ value: '1', mode: 'exact', tolerance: 0 }, 'one')).toBeNull();
  });
});

describe('verifyMcq', () => {
  const options = buildOptions(['a', 'b', 'c']);
  it('assigns keys A..', () => expect(options.map((o) => o.key)).toEqual(['A', 'B', 'C']));
  it('checks correctness case-insensitively', () => {
    expect(verifyMcq(options, 'B', 'b')!.correct).toBe(true);
    expect(verifyMcq(options, 'B', 'A')!.correct).toBe(false);
  });
  it('rejects options that do not exist', () => expect(verifyMcq(options, 'B', 'D')).toBeNull());
});

describe('passwords and admin tokens', () => {
  it('round-trips PBKDF2 hashes', async () => {
    const hash = await hashPassword('correct horse battery staple', 20_000);
    expect(await verifyPassword('correct horse battery staple', hash)).toBe(true);
    expect(await verifyPassword('wrong', hash)).toBe(false);
    expect(await verifyPassword('x', 'garbage')).toBe(false);
  });
  it('signs and verifies tokens, honouring the session epoch', async () => {
    const secret = 'x'.repeat(40);
    const { token } = await issueAdminToken(secret, 3);
    expect(await verifyAdminToken(secret, token, 3)).not.toBeNull();
    expect(await verifyAdminToken(secret, token, 4)).toBeNull();
    expect(await verifyAdminToken('y'.repeat(40), token, 3)).toBeNull();
    const [body, sig] = token.split('.');
    expect(await verifyAdminToken(secret, `${body}x.${sig}`, 3)).toBeNull();
  });
});

describe('daily helpers', () => {
  it('computes local dates with an offset', () => {
    const at = Date.parse('2026-03-01T20:00:00Z');
    expect(localDate(0, at)).toBe('2026-03-01');
    expect(localDate(330, at)).toBe('2026-03-02');
    expect(localDate(-300, Date.parse('2026-03-01T03:00:00Z'))).toBe('2026-02-28');
  });
  it('computes day windows', () => {
    expect(dayWindow('2026-03-02', 330)).toEqual({ start: '2026-03-01T18:30:00.000Z', end: '2026-03-02T18:30:00.000Z' });
  });
  it('adds days across month ends', () => expect(addDays('2026-02-28', 1)).toBe('2026-03-01'));
  it('picks deterministic indices in range', () => {
    expect(pickIndex('2026-01-01', 7)).toBe(pickIndex('2026-01-01', 7));
    for (let i = 0; i < 50; i++) {
      const n = pickIndex(`d${i}`, 5);
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(5);
    }
    expect(pickIndex('x', 0)).toBe(-1);
  });
});

describe('image validation', () => {
  it('sniffs formats by magic bytes', () => {
    expect(sniffImage(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))?.mime).toBe('image/png');
    expect(sniffImage(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))?.mime).toBe('image/jpeg');
    expect(sniffImage(new TextEncoder().encode('GIF89a....'))?.mime).toBe('image/gif');
    expect(sniffImage(new TextEncoder().encode('<?xml version="1.0"?>\n<svg xmlns="x"></svg>'))?.mime).toBe('image/svg+xml');
    expect(sniffImage(new TextEncoder().encode('<html><script>'))).toBeNull();
  });
  it('rejects unsafe SVG content', () => {
    expect(unsafeSvgReason('<svg><script>alert(1)</script></svg>')).toBe('script elements');
    expect(unsafeSvgReason('<svg onload="x()"></svg>')).toBe('event handler attributes');
    expect(unsafeSvgReason('<svg><a href="https://e.com">x</a></svg>')).not.toBeNull();
    expect(unsafeSvgReason('<svg><path fill="url(#g)" d="M0 0"/></svg>')).toBeNull();
    expect(unsafeSvgReason('<svg><circle r="3"/></svg>')).toBeNull();
  });
});

describe('text helpers', () => {
  it('never leaves inline math open in excerpts', () => {
    const s = 'Let $x$ be a real number such that ' + 'word '.repeat(40) + '$x^2 + y^2 = z^2$ holds for all values.';
    const e = excerpt(s, 120);
    expect((e.match(/\$/g) ?? []).length % 2).toBe(0);
    expect(e.endsWith('…')).toBe(true);
  });
});
