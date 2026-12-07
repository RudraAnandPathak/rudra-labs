// Builds derived data: merges curated files into public/data and builds the retrieval corpus.
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..');
const cur = (f) => JSON.parse(fs.readFileSync(path.join(root, 'data/curated', f), 'utf8'));
const pub = (f) => path.join(root, 'public/data', f);
const readPub = (f) => JSON.parse(fs.readFileSync(pub(f), 'utf8'));
const write = (f, o) => fs.writeFileSync(pub(f), JSON.stringify(o));
const TODAY = new Date().toISOString().slice(0, 10);

const CURATED_NOTE =
  'Educational summary written by the Rudra Labs team from the published judgment or statute. It is not the judgment text. Verify against the Supreme Court or India Code before relying on it.';

// ---- judgments ----
const judgments = cur('judgments.part1.json').sort((a, b) => a.date.localeCompare(b.date));
write('judgments.json', {
  meta: { dataClass: 'curated-summary', note: CURATED_NOTE, preparedOn: TODAY, count: judgments.length },
  judgments: judgments.map((j) => ({ ...j, source: { name: 'Supreme Court of India (judgment); summary by Rudra Labs', url: 'https://www.sci.gov.in' } })),
});

// ---- pass-through curated sets ----
const explanations = cur('explanations.json');
write('explanations.json', { meta: { dataClass: 'ai-free-curated', note: 'Plain-language explanations written by Rudra Labs. They simplify the text and are not part of it.', preparedOn: TODAY }, items: explanations });
write('rights.json', { meta: { dataClass: 'curated-summary', note: 'General information, not legal advice.', preparedOn: TODAY }, topics: cur('rights.json') });
write('glossary.json', { meta: { dataClass: 'curated-summary', preparedOn: TODAY }, terms: cur('glossary.json') });
write('institutions.json', { meta: { dataClass: 'curated-summary', preparedOn: TODAY }, items: cur('institutions.json') });
write('services.json', { meta: { dataClass: 'curated-summary', note: 'Links and helpline numbers were compiled from official portals; confirm before use.', preparedOn: TODAY }, items: cur('services.json') });
write('scenarios.json', { meta: { dataClass: 'curated-summary', note: 'Educational scenarios, not legal advice.', preparedOn: TODAY }, items: cur('scenarios.json') });
write('acts.json', { meta: { dataClass: 'curated-summary', note: 'Statute entries are pointers with short summaries. Read the Act on India Code for the authoritative text.', preparedOn: TODAY }, items: cur('acts.json') });
write('law-changes.json', cur('law-changes.json'));

// ---- module status (source of truth) -> public data + docs ----
const status = cur('module-status.json');
write('module-status.json', status);
const LABEL = { full: 'Fully implemented and tested', 'partial-tested': 'Implemented but partially tested', partial: 'Partially implemented', none: 'Not implemented' };
let md = `# Module status\n\nPrepared ${status.preparedOn}. Generated from \`data/curated/module-status.json\` by \`npm run build:data\`. A module is "fully tested" only if its logic and its user-facing behaviour were exercised by tests that were actually run.\n`;
for (const lv of Object.keys(LABEL)) {
  const ms = status.modules.filter((m) => m.level === lv);
  md += `\n## ${LABEL[lv]} (${ms.length})\n\n`;
  if (!ms.length) { md += 'None.\n'; continue; }
  md += '| Module | Notes | Tests run |\n|---|---|---|\n' + ms.map((m) => `| ${m.name} | ${m.note.replace(/\|/g, '/')} | ${m.tests.replace(/\|/g, '/')} |`).join('\n') + '\n';
}
fs.mkdirSync(path.join(root, 'docs'), { recursive: true });
fs.writeFileSync(path.join(root, 'docs/MODULE_STATUS.md'), md);

// ---- quiz: curated + generated ----
const constitution = readPub('constitution.json');
const A = constitution.articles;
const quiz = cur('quiz.json');
const rights = Object.values(A).filter((a) => a.part === 'III' && a.status === 'in-force' && a.heading && a.heading.length < 60);
const gen = [];
let seed = 7;
const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
for (const a of rights.slice(0, 20)) {
  const others = rights.filter((x) => x.no !== a.no);
  const opts = [a.no];
  while (opts.length < 4) { const o = others[Math.floor(rnd() * others.length)].no; if (!opts.includes(o)) opts.push(o); }
  opts.sort(() => rnd() - 0.5);
  gen.push({ id: 'g' + a.no, q: `Which Article of Part III is headed "${a.heading}"?`, options: opts.map((n) => 'Article ' + n), answer: opts.indexOf(a.no), ref: a.no, category: 'Fundamental Rights', generated: true });
}
write('quiz.json', { meta: { note: 'Questions marked generated are derived mechanically from article headings.', preparedOn: TODAY }, questions: [...quiz, ...gen] });

// ---- corpus ----
const MAX = 1800;
function splitText(t) {
  if (t.length <= MAX) return [t];
  const parts = t.split(/(?=\n?\s*\(\d+[A-Za-z]?\)\s)/);
  const out = []; let cur = '';
  for (const p of parts) {
    if ((cur + p).length > MAX && cur) { out.push(cur.trim()); cur = ''; }
    if (p.length > MAX) { for (let i = 0; i < p.length; i += MAX) out.push(p.slice(i, i + MAX).trim()); } else cur += p;
  }
  if (cur.trim()) out.push(cur.trim());
  return out.filter(Boolean);
}
const corpus = [];
for (const a of Object.values(A)) {
  if (!a.text) continue;
  const pieces = splitText(a.text);
  pieces.forEach((p, i) => corpus.push({
    id: `art:${a.no}${pieces.length > 1 ? '#' + (i + 1) : ''}`, type: 'article', title: `Article ${a.no}${a.heading ? ' - ' + a.heading : ''}`,
    text: p, ref: a.no, status: a.status, legalFlag: a.legalFlag || null,
    source: 'Constitution of India (text to 104th Amendment)', url: `/constitution/article/${a.no}`,
  }));
}
for (const j of judgments) {
  corpus.push({
    id: `case:${j.id}`, type: 'judgment', title: `${j.name}${j.citation ? ', ' + j.citation : ''}`,
    text: [`Issue: ${j.issue}`, `Holding: ${j.holding}`, `Outcome: ${j.outcome}`, j.later ? `Later treatment: ${j.later}` : ''].filter(Boolean).join(' '),
    ref: j.id, date: j.date, articles: j.articles, source: 'Curated summary of a Supreme Court judgment', url: `/judgments/${j.id}`,
  });
}
const am = readPub('amendments.json');
for (const x of am.amendments) {
  corpus.push({
    id: `amd:${x.number}`, type: 'amendment', title: x.officialTitle || `Constitution (${x.number}) Amendment`,
    text: `${x.objectives || ''} Provisions affected: ${x.provisionsAffected || 'not stated'}. In force: ${x.enforcedSince || 'not stated'}.`.trim(),
    ref: String(x.number), source: 'Wikipedia list of amendments (secondary)', url: '/amendments',
  });
}
for (const a of cur('acts.json')) {
  corpus.push({ id: `act:${a.id}`, type: 'statute', title: a.name, text: `${a.summary} Status: ${a.status}.`, ref: a.id, source: 'Curated pointer to the Act', url: '/acts' });
}
for (const c of cur('law-changes.json').items) {
  corpus.push({ id: `chg:${c.id}`, type: 'law-change', title: c.title, text: `${c.detail} Status: ${c.status}.`, ref: c.id, source: c.source, url: '/law-changes' });
}
for (const t of cur('glossary.json')) {
  corpus.push({ id: `term:${t.term.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, type: 'term', title: `Legal term: ${t.term}`, text: t.plain, ref: t.term, source: 'Curated plain-language glossary (Rudra Labs)', url: '/dictionary' });
}
for (const r of cur('rights.json')) {
  const legal = (r.legal || []).map((l) => `${l.ref || l.case}: ${l.note || ''}`).join(' ');
  corpus.push({ id: `right:${r.id}`, type: 'right', title: `Rights guide: ${r.title}`, text: `${r.meaning} ${legal}`.slice(0, 1800), ref: r.id, source: 'Curated rights guide (Rudra Labs summary of cited provisions)', url: '/know-your-rights' });
}
for (const [no, e] of Object.entries(explanations)) {
  // explanations are NOT corpus sources for citation; they are shown separately.
}
fs.writeFileSync(pub('corpus.json'), JSON.stringify({ meta: { builtOn: TODAY, chunks: corpus.length, note: 'Retrieval corpus for Samvidhaan Says. Explanations are excluded; only source text and curated summaries are retrievable.' }, chunks: corpus }));
console.log(`build-all: ${judgments.length} judgments, ${quiz.length + gen.length} quiz questions, corpus ${corpus.length} chunks`);
