import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import * as A from '../public/assets/js/abroad-engine.js';
const { colleges } = JSON.parse(readFileSync('public/data/abroad/colleges.json'));
const by = (n) => colleges.find((c) => c.n === n);
const brown = by('Brown University'), purdue = by('Purdue University-Main Campus');
assert.ok(brown && purdue);
// Estimated chance: odds-based, every factor transparent
const e = A.estimateChance({ sat: 1600, grades: 99, ecTier: 1 }, brown);
assert.equal(e.multiplier, 4);
assert.ok(Math.abs(e.pct - 21) <= 1, `Brown stellar ≈21%, got ${e.pct}`);
assert.ok(e.low < e.pct && e.pct < e.high);
// Bands follow the estimate: Likely ≥50, Target 20–50, Reach <20
assert.equal(A.usBand({ sat: 1600, grades: 99, ecTier: 1 }, brown).band, 'target');           // stellar profile → Brown Target
assert.equal(A.usBand({ sat: 1500, grades: 95, ecTier: 1 }, brown).sub, 'competitive');        // ≈12%
assert.equal(A.usBand({ sat: 1500, grades: 95, ecTier: 4 }, brown).sub, 'long shot');
assert.equal(A.usBand({ sat: 1600, grades: 99, ecTier: 1 }, by('Stanford University')).band, 'reach'); // 3.8% stays Reach
const umich = by('University of Michigan-Ann Arbor'), uw = by('University of Washington-Seattle Campus');
assert.equal(A.usBand({ sat: 1450, grades: 92 }, umich).band, 'reach');
assert.equal(A.usBand({ sat: 1450, grades: 92, ecTier: 2 }, umich).band, 'target');
assert.equal(A.usBand({ sat: 1500, grades: 95 }, purdue).band, 'likely');
assert.equal(A.usBand({ sat: 1100, grades: 75 }, purdue).band, 'reach');
assert.equal(A.usBand({ sat: 1350, grades: 88 }, purdue).band, 'target');
assert.equal(A.usBand({ sat: 1350, grades: 85, ecTier: 2 }, purdue).band, 'likely');
assert.equal(A.usBand({ sat: 1350, grades: 85, ecTier: 4 }, purdue).band, 'target');
// Guardrail: under 25% admit is never Likely
const synth = { n: 'Test College', admit: 24, sat25: 1300, sat75: 1400, ctl: 'private' };
assert.ok(A.estimateChance({ sat: 1500, grades: 95, ecTier: 1 }, synth).pct >= 50);
assert.equal(A.usBand({ sat: 1500, grades: 95, ecTier: 1 }, synth).band, 'target');
// Need-aware private + needs aid lowers odds; need-blind does not
assert.ok(A.estimateChance({ sat: 1500, grades: 95, needAid: true }, by('Columbia University in the City of New York')).multiplier < A.estimateChance({ sat: 1500, grades: 95 }, by('Columbia University in the City of New York')).multiplier);
assert.equal(A.estimateChance({ sat: 1500, grades: 95, needAid: true }, brown).multiplier, A.estimateChance({ sat: 1500, grades: 95 }, brown).multiplier);
assert.ok(A.usBand({ sat: 1500, grades: 95, needAid: true }, brown).reasons.some((r) => /Need-blind/.test(r)));
// Aid risk only for public universities when aid is needed
assert.equal(A.usBand({ sat: 1500, grades: 95, needAid: true }, uw).aidRisk, true);
assert.equal(A.usBand({ sat: 1500, grades: 95, needAid: true }, brown).aidRisk, false);
assert.equal(A.usBand({ sat: 1500, grades: 95, needAid: false }, uw).aidRisk, false);
// Levers are computed and point upward
assert.ok(A.nextLevers({ sat: 1450, grades: 85, ecTier: 3 }, brown).length >= 1);
// Essay stats
const s = A.essayStats("Ever since I was a child, I loved robots. I built one.\n\nIt broke. I fixed it at 2 a.m. with my grandmother's sewing kit.", 650);
assert.equal(s.paragraphs, 2);
assert.ok(s.cliches.includes('ever since i was'));
assert.ok(!s.overLimit && s.underUsed);
// Overall score is a fixed formula
assert.equal(A.overallScore({ insight: 7, specificity: 7, voice: 7, structure: 7, promptFit: 7, mechanics: 7 }), 100);
assert.equal(A.overallScore({ insight: 1, specificity: 1, voice: 1, structure: 1, promptFit: 1, mechanics: 1 }), 0);
assert.equal(A.overallScore({ insight: 4, specificity: 4, voice: 4, structure: 4, promptFit: 4, mechanics: 4 }), 50);
assert.equal(A.RUBRIC.reduce((a, r) => a + r.weight, 0), 100);
console.log('colleges', colleges.length, '| Brown', brown.admit + '%', brown.sat25 + '-' + brown.sat75, '| Purdue', purdue.admit + '%');
console.log('ok');
