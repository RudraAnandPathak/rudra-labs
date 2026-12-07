// Answer parsing and verification. Pure functions: unit-tested in test/answers.test.ts.
import type { McqOption, ToleranceMode } from '../types';

export type ParsedNumber = {
  value: number;
  /** Canonical text, e.g. "-1.5e-7" or "76576500" */
  canonical: string;
  /** Present when the input is an exact integer (arbitrary precision). */
  bigint: bigint | null;
};

const MAX_INPUT = 64;

/**
 * Parse a user-entered number. Accepts:
 *   integers ("42", "-7", "+3"), decimals ("3.14", ".5", "-0.25"),
 *   scientific notation ("6.02e23", "1E-9", "6.02×10^23", "6.02*10^23", "6.02 x 10^-3"),
 *   digit grouping with spaces, underscores, thin spaces or well-formed commas ("1,000,000").
 * Rejects anything else (fractions, expressions, NaN, Infinity).
 */
export function parseNumericInput(raw: string): ParsedNumber | null {
  if (typeof raw !== 'string') return null;
  let s = raw.trim();
  if (s.length === 0 || s.length > MAX_INPUT) return null;

  // Normalise unicode minus and multiplication signs.
  s = s.replace(/[−‒–]/g, '-').replace(/[×⋅·]/g, 'x');

  // "a x 10^b" / "a*10^b" / "a·10^b" -> "aeb"
  s = s.replace(/\s*[x*]\s*10\s*\^\s*\(?\s*([+-]?\d+)\s*\)?\s*$/i, 'e$1');

  // Digit grouping: thin/normal spaces and underscores anywhere inside digits.
  s = s.replace(/(\d)[\s_  ]+(?=\d)/g, '$1');

  // Commas are only accepted as strict thousands separators in the integer part.
  if (s.includes(',')) {
    const m = /^([+-]?)(\d{1,3}(?:,\d{3})+)(\.\d+)?([eE][+-]?\d+)?$/.exec(s);
    if (!m) return null;
    s = `${m[1]}${m[2]!.replace(/,/g, '')}${m[3] ?? ''}${m[4] ?? ''}`;
  }

  if (!/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(s)) return null;

  const value = Number(s);
  if (!Number.isFinite(value)) return null;

  let bigint: bigint | null = null;
  if (/^[+-]?\d+$/.test(s)) {
    bigint = BigInt(s);
  }

  const canonical = bigint !== null ? bigint.toString() : normaliseFloat(value);
  return { value, canonical, bigint };
}

function normaliseFloat(v: number): string {
  if (Object.is(v, -0)) return '0';
  const abs = Math.abs(v);
  if (abs !== 0 && (abs >= 1e21 || abs < 1e-6)) return v.toExponential();
  return String(v);
}

export type NumericKey = { value: string; mode: ToleranceMode; tolerance: number };

export function verifyNumeric(key: NumericKey, input: string): { correct: boolean; parsed: ParsedNumber } | null {
  const parsed = parseNumericInput(input);
  if (!parsed) return null;
  const expected = parseNumericInput(key.value);
  if (!expected) throw new Error('Stored numeric answer is not a valid number');

  let correct: boolean;
  switch (key.mode) {
    case 'exact':
      if (expected.bigint !== null && parsed.bigint !== null) {
        correct = expected.bigint === parsed.bigint;
      } else {
        // Exact comparison for non-integers: compare as doubles, allowing representation noise only.
        correct = parsed.value === expected.value || nearlyEqual(parsed.value, expected.value, 1e-12);
      }
      break;
    case 'absolute':
      correct = Math.abs(parsed.value - expected.value) <= key.tolerance + 1e-12 * Math.max(1, Math.abs(expected.value));
      break;
    case 'relative': {
      const denom = Math.abs(expected.value);
      correct =
        denom === 0 ? Math.abs(parsed.value) <= key.tolerance : Math.abs(parsed.value - expected.value) / denom <= key.tolerance + 1e-12;
      break;
    }
    default:
      correct = false;
  }
  return { correct, parsed };
}

function nearlyEqual(a: number, b: number, relTol: number): boolean {
  const scale = Math.max(Math.abs(a), Math.abs(b));
  return scale === 0 ? a === b : Math.abs(a - b) / scale <= relTol;
}

export function verifyMcq(options: McqOption[], correctKey: string, input: string): { correct: boolean } | null {
  const key = input.trim().toUpperCase();
  if (!options.some((o) => o.key === key)) return null;
  return { correct: key === correctKey };
}

export const OPTION_KEYS = ['A', 'B', 'C', 'D', 'E'] as const;

export function buildOptions(texts: string[]): McqOption[] {
  return texts.map((text, i) => ({ key: OPTION_KEYS[i]!, text }));
}

export function describeTolerance(mode: ToleranceMode, tolerance: number): string {
  if (mode === 'exact') return 'Exact value required';
  if (mode === 'absolute') return `Accepted within ±${tolerance}`;
  return `Accepted within ${+(tolerance * 100).toPrecision(6)}% relative error`;
}
