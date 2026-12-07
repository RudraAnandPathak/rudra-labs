import { describe, expect, it } from 'vitest';
import { bandOf, parseVector, plainSummary } from './cvss';

describe('bandOf', () => {
  it('uses the FIRST CVSS v3 bands at their boundaries', () => {
    expect(bandOf(10)).toBe('CRITICAL'); expect(bandOf(9)).toBe('CRITICAL'); expect(bandOf(8.9)).toBe('HIGH'); expect(bandOf(7)).toBe('HIGH');
    expect(bandOf(6.9)).toBe('MEDIUM'); expect(bandOf(4)).toBe('MEDIUM'); expect(bandOf(3.9)).toBe('LOW'); expect(bandOf(0.1)).toBe('LOW');
    expect(bandOf(0)).toBe('NONE'); expect(bandOf(null)).toBe('NONE'); expect(bandOf(undefined)).toBe('NONE');
  });
});

describe('parseVector', () => {
  it('decodes a v3.1 vector (Log4Shell)', () => {
    const p = parseVector('CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:C/C:H/I:H/A:H')!;
    expect(p.version).toBe('3.1');
    const by = Object.fromEntries(p.metrics.map((m) => [m.key, m.value]));
    expect(by.AV).toBe('Network'); expect(by.PR).toBe('None'); expect(by.UI).toBe('None'); expect(by.C).toBe('High');
  });
  it('decodes a v2 vector and a v4 vector', () => {
    expect(parseVector('AV:N/AC:L/Au:N/C:C/I:C/A:C')?.metrics.length).toBeGreaterThan(3);
    expect(parseVector('CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:N/VC:H/VI:H/VA:H/SC:N/SI:N/SA:N')?.version).toBe('4.0');
  });
  it('returns null for missing or garbage input instead of guessing', () => {
    expect(parseVector(null)).toBeNull(); expect(parseVector('')).toBeNull(); expect(parseVector('not a vector')).toBeNull();
    expect(plainSummary(undefined)).toBeNull();
  });
});

describe('plainSummary', () => {
  it('describes a remote, no-login, no-click, worst-case flaw in plain words', () => {
    const s = plainSummary('CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:C/C:H/I:H/A:H')!;
    expect(s).toMatch(/network/); expect(s).toMatch(/without needing to log in/); expect(s).toMatch(/without anyone having to click/);
    expect(s).toMatch(/expose data, change data and disrupt the service/);
  });
  it('says a user must act when UI is required, and does not claim impacts the vector lacks', () => {
    const s = plainSummary('CVSS:3.1/AV:L/AC:L/PR:N/UI:R/S:U/C:N/I:N/A:N')!;
    expect(s).toMatch(/local access/); expect(s).toMatch(/needs a user to do something/); expect(s).toMatch(/limited impact/);
    expect(s).not.toMatch(/expose data/);
  });
});
