// Validates generated and curated data. Exits non-zero on any failure.
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..');
const rd = (f) => JSON.parse(fs.readFileSync(path.join(root, 'public/data', f), 'utf8'));
const errors = []; const warns = [];
const fail = (m) => errors.push(m);

const c = rd('constitution.json');
const A = c.articles;
if (Object.keys(A).length < 450) fail(`constitution: only ${Object.keys(A).length} articles`);
for (const must of ['1', '14', '19', '21', '21A', '32', '51A', '124', '226', '243', '300A', '324', '356', '368', '370', '393']) if (!A[must]) fail(`constitution: missing Article ${must}`);
if (A['124A']?.legalFlag?.status !== 'struck-down') fail('constitution: 124A not flagged struck-down');
if (A['370']?.legalFlag?.status !== 'modified') fail('constitution: 370 not flagged modified');
for (const [no, a] of Object.entries(A)) {
  if (a.no !== no) fail(`constitution: key/no mismatch ${no}`);
  if (a.status === 'in-force' && (!a.text || a.text.length < 10)) fail(`constitution: Article ${no} in force but has no text`);
  for (const r of [...(a.refs ?? []), ...(a.citedBy ?? [])]) if (!A[r]) warns.push(`constitution: Article ${no} refs unknown Article ${r}`);
}
for (const p of c.parts) for (const n of p.articles) if (!A[n]) fail(`constitution: Part ${p.id} lists missing Article ${n}`);
if (c.schedules.length !== 12) fail(`constitution: ${c.schedules.length} schedules`);

const am = rd('amendments.json').amendments;
if (am.length !== 106) fail(`amendments: ${am.length} rows, expected 106`);
am.forEach((x, i) => { if (x.number !== i + 1) fail(`amendments: order broken at ${i + 1}`); });

const js = rd('judgments.json').judgments;
const ids = new Set();
for (const j of js) {
  if (ids.has(j.id)) fail(`judgments: duplicate id ${j.id}`); ids.add(j.id);
  for (const k of ['name', 'date', 'issue', 'holding', 'outcome', 'significance']) if (!j[k]) fail(`judgments: ${j.id} missing ${k}`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(j.date)) fail(`judgments: ${j.id} bad date`);
  for (const a of j.articles) if (!A[a] && !['31C', '329A'].includes(a)) warns.push(`judgments: ${j.id} cites Article ${a} not in dataset`);
}
const rights = rd('rights.json').topics;
if (rights.length !== 13) fail(`rights: ${rights.length} topics, expected 13`);
for (const t of rights) { for (const k of ['meaning', 'legal', 'steps', 'where', 'evidence', 'caution']) if (!t[k] || (Array.isArray(t[k]) && !t[k].length)) fail(`rights: ${t.id} missing ${k}`); for (const l of t.legal) if (l.case && !ids.has(l.case)) fail(`rights: ${t.id} cites unknown case ${l.case}`); }
for (const s of rd('scenarios.json').items) for (const k of s.cases) if (!ids.has(k)) fail(`scenarios: ${s.id} unknown case ${k}`);
const ex = rd('explanations.json').items;
for (const [no, e] of Object.entries(ex)) { if (!A[no]) fail(`explanations: Article ${no} not in dataset`); if (!e.simple) fail(`explanations: ${no} empty`); }
const qz = rd('quiz.json').questions;
for (const q of qz) { if (q.options.length < 2 || q.answer < 0 || q.answer >= q.options.length) fail(`quiz: ${q.id} bad answer index`); if (new Set(q.options).size !== q.options.length) fail(`quiz: ${q.id} duplicate options`); }
const corpus = rd('corpus.json').chunks;
const cid = new Set();
for (const ch of corpus) { if (cid.has(ch.id)) fail(`corpus: duplicate id ${ch.id}`); cid.add(ch.id); if (!ch.text?.trim()) fail(`corpus: empty ${ch.id}`); if (ch.text.length > 2200) fail(`corpus: chunk too long ${ch.id}`); }

const oh = rd('officeholders.json');
if (oh.people.length < 1000) fail(`officeholders: only ${oh.people.length}`);
const pid = new Set();
for (const p of oh.people) { if (pid.has(p.id)) fail(`officeholders: duplicate id ${p.id}`); pid.add(p.id); if (!p.name || !p.position || !p.source?.url || !p.retrievedAt) fail(`officeholders: incomplete ${p.id}`); if (/since\s+\d/.test(p.name)) fail(`officeholders: name contains date text: ${p.name}`); }
const ls = oh.people.filter((p) => p.position.startsWith('Member of Parliament (Lok')).length;
if (ls !== 543) warns.push(`officeholders: ${ls} Lok Sabha members (expected 543)`);

console.log(`validate-data: ${Object.keys(A).length} articles, ${am.length} amendments, ${js.length} judgments, ${rights.length} rights topics, ${qz.length} quiz questions, ${corpus.length} corpus chunks, ${oh.people.length} office holders`);
if (warns.length) console.log(`${warns.length} warning(s):\n  ` + warns.slice(0, 15).join('\n  ') + (warns.length > 15 ? '\n  …' : ''));
if (errors.length) { console.error(`${errors.length} ERROR(s):\n  ` + errors.join('\n  ')); process.exit(1); }
console.log('validate-data: OK');
