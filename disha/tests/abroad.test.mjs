import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import * as A from '../public/assets/js/abroad-engine.js';
const { colleges } = JSON.parse(readFileSync('public/data/abroad/colleges.json'));
const by = (n) => colleges.find((c) => c.n === n);
const brown = by('Brown University'), purdue = by('Purdue University-Main Campus');
assert.ok(brown && purdue);
// Under 15%: reach for everyone, even a perfect score
assert.equal(A.usBand({ sat: 1600, grades: 99 }, brown).band, 'reach');
// Purdue (~43%): strong scores → likely, weak → reach
assert.equal(A.usBand({ sat: 1500, grades: 95 }, purdue).band, 'likely');
assert.equal(A.usBand({ sat: 1100, grades: 75 }, purdue).band, 'reach');
assert.equal(A.usBand({ sat: 1350, grades: 88 }, purdue).band, 'target');
assert.equal(A.satPosition(1500, purdue), 'above');
assert.ok(A.usBand({ sat: 1500, grades: 95, needAid: true }, brown).reasons.some((r) => /Need-blind/.test(r)));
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
