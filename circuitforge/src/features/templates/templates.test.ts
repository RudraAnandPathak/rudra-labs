import { describe, expect, it } from 'vitest';
import { TEMPLATES } from './templates';
import { simulate } from '../../sim/solver';
import { runErc } from '../../sim/erc';
import { projectSchema } from '../../lib/validate';
import { newProject } from '../../store/projects';

describe('templates', () => {
  for (const t of TEMPLATES) {
    it(`${t.id} builds, validates and simulates without errors`, () => {
      const c = t.build();
      const p = newProject(t.name, t.category, t.summary, c, t.id);
      expect(projectSchema.safeParse(p).success).toBe(true);
      expect(runErc(c).filter((m) => m.level === 'error')).toEqual([]);
      const r = simulate(c);
      expect(r.messages.filter((m) => m.level === 'error')).toEqual([]);
    });
  }
  it('env monitor ECHO is protected by the divider', () => {
    const c = TEMPLATES.find((t) => t.id === 'env-monitor')!.build();
    expect(runErc(c).some((m) => m.text.includes('ECHO'))).toBe(false);
    const r = simulate(c);
    expect(r.netV[r.netlist.netOf('r1', 'A')]).toBeCloseTo(0, 1); // ECHO idle low → 0 V
    expect(newProject('x', 'IoT', '', c).board.primaryBoard).toBe('u1');
  });
  it('uno LED current is within the pin limit', () => {
    const r = simulate(TEMPLATES[0].build());
    expect(r.parts.d1.i!).toBeGreaterThan(0.011);
    expect(r.parts.d1.i!).toBeLessThan(0.02);
  });
});

describe('ERC false positives', () => {
  it('no warnings on any template', () => {
    for (const t of TEMPLATES) expect(runErc(t.build()).map((m) => `${t.id}: ${m.text}`)).toEqual([]);
  });
});
