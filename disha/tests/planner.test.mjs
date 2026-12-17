import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { chapterList, blueprint, buildPlan } from '../public/assets/js/planner.js';
const idx = JSON.parse(readFileSync('public/data/cbse/index.json'));
let n = 0;
for (const cls of Object.keys(idx.classes)) for (const s of idx.classes[cls]) {
  const subj = JSON.parse(readFileSync(`public/data/cbse/${s.id}.json`));
  const unitSum = subj.units.reduce((a,u)=>a+u.marks,0);
  assert.equal(unitSum, subj.theory, `${s.id} units sum ${unitSum}`);
  const patSum = subj.pattern.reduce((a,p)=>a+p.count*p.marks,0);
  assert.equal(patSum, subj.theory, `${s.id} pattern sum ${patSum}`);
  const ch = chapterList(subj);
  assert.ok(Math.abs(ch.reduce((a,c)=>a+c.marks,0)-subj.theory) < 1, 'chapter marks ~ theory');
  const bp = blueprint(subj); assert.equal(bp.patternTotal, subj.theory);
  // all weak, tight time vs plenty of time
  const tight = buildPlan(subj, {}, 7, 1, subj.theory*0.9);
  const ample = buildPlan(subj, {}, 90, 3, subj.theory*0.9);
  assert.ok(ample.projectedEstimate.mid >= tight.projectedEstimate.mid);
  assert.ok(tight.projectedEstimate.mid >= tight.currentEstimate.mid);
  assert.ok(ample.projectedEstimate.mid <= subj.theory);
  const strong = buildPlan(subj, Object.fromEntries(ch.map(c=>[c.name,3])), 30, 2);
  assert.ok(strong.timeIsEnough);
  // allocation never exceeds learning hours
  const alloc = tight.chapters.reduce((a,c)=>a+c.allocated,0);
  assert.ok(alloc <= tight.totalHours - tight.revisionHours + 0.5, 'alloc within budget');
  n++;
  console.log(s.id.padEnd(14), 'Q', bp.questionCount, '| tight', tight.currentEstimate.mid,'->',tight.projectedEstimate.mid, '| ample ->', ample.projectedEstimate.mid, '| weeks', ample.schedule.weeks.length, '| target reachable(ample)', ample.target.reachable);
}
console.log('ok', n, 'subjects');
