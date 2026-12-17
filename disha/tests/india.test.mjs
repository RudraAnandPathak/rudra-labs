import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import * as E from '../public/assets/js/india-engine.js';
const ranks = JSON.parse(readFileSync('public/data/india/ranks.json'));
const josaa = JSON.parse(readFileSync('public/data/india/josaa.json'));
const mcc = JSON.parse(readFileSync('public/data/india/mcc.json'));

// Percentile -> rank follows NTA's definition
assert.equal(E.crlFromPercentile(99, 1538468), 15385);
assert.equal(E.crlFromPercentile(100, 1538468), 1);
// Marks bands are monotonic
let prev = -1;
for (const m of [0, 25, 50, 100, 150, 200, 250, 299]) { const p = E.percentileFromMarks(m, ranks.jeeMain.marksBands).mid; assert.ok(p > prev, `marks ${m}`); prev = p; }
// Category rank smaller than CRL
const prof = E.jeeProfile({ mode: 'percentile', percentile: 98.5, category: 'OBC-NCL' }, ranks);
assert.ok(prof.categoryRank.mid < prof.crl.mid);
console.log('98.5 pct OBC → CRL', prof.crl.mid, 'cat', prof.categoryRank.mid, 'qualifies', prof.qualifiesForAdvanced);
// Chance sanity: far better rank -> safe, far worse -> unlikely
assert.equal(E.band(E.chance({best:900,mid:1000,worst:1100}, 3000, 2900)), 'safe');
assert.equal(E.band(E.chance({best:9000,mid:10000,worst:11000}, 3000, 2900)), 'unlikely');
assert.ok(Math.abs(E.chance({best:3000,mid:3000,worst:3000}, 3000, 3000) - 0.5) < 0.01);

// End-to-end JEE: 99 pct General, UP, male
const p99 = E.jeeProfile({ mode: 'percentile', percentile: 99, category: 'OPEN' }, ranks);
const list = E.jeeChances(p99, { category: 'OPEN', female: false, homeState: 'Uttar Pradesh' }, josaa);
const bands = list.reduce((a, x) => (a[x.band] = (a[x.band] || 0) + 1, a), {});
console.log('99 pct OPEN UP:', bands);
console.log(list.filter(x=>x.band==='likely').slice(0,5).map(x => `${x.inst} | ${x.program} | ${x.quota} close ${x.close} p=${x.p.toFixed(2)}`).join('\n'));
assert.ok(!list.some(x => x.type === 'IIT'), 'no IIT rows without Advanced rank');
assert.ok(!list.some(x => x.quota === 'HS' && x.state !== 'Uttar Pradesh'));
assert.ok(!list.some(x => x.gender === 'F'));
// With Advanced rank, IITs appear
const pA = E.jeeProfile({ mode: 'percentile', percentile: 99.5, category: 'OPEN', advRank: 5000 }, ranks);
const la = E.jeeChances(pA, { category: 'OPEN', female: true, homeState: 'Bihar' }, josaa);
const iit = la.filter(x => x.type === 'IIT' && x.band !== 'unlikely');
console.log('Adv 5000 female: IIT options safe/likely/reach =', iit.length, iit.slice(0,3).map(x=>x.inst+' '+x.program+' '+x.gender+' '+x.close).join(' | '));
assert.ok(iit.length > 0);

// NEET
assert.equal(E.neetRankFromMarks(700, ranks.neet.anchors), 19);
let pr = 0;
for (const m of [700, 650, 600, 550, 500, 400, 300]) { const r = E.neetRankFromMarks(m, ranks.neet.anchors); assert.ok(r > pr); pr = r; }
const np = E.neetProfile({ mode: 'marks', physics: 150, chemistry: 160, biology: 340, category: 'OBC' }, ranks);
const nl = E.neetChances(np, { category: 'OBC', pwd: false, homeState: 'Uttar Pradesh', courses: ['MBBS'], deemed: false }, mcc);
const nb = nl.reduce((a, x) => (a[x.band] = (a[x.band] || 0) + 1, a), {});
console.log('NEET 650 OBC → AIR', np.air.mid, nb, nl.filter(x=>x.band==='likely').slice(0,3).map(x=>x.inst+' '+x.quota+' '+x.close).join(' | '));
assert.ok(!nl.some(x => x.quota === 'DEEMED'));
console.log('ok');
