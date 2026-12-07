// Builds public/data/constitution.json from the raw text mirror of the Constitution of India.
// Raw inputs (not redistributed in the release zip, fetched by scripts/fetch-raw.sh):
//   data/raw/constitution-text/*.txt     (prince-mishra/the-constitution-of-india, text current to the 104th Amendment)
//   data/raw/COI.json                    (Yash-Handa/The_Constitution_Of_India, MIT; Preamble + Arts 1-35, used for cross-checking)
// Output carries provenance for every record. Nothing is invented: if a field cannot be derived it is null.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const RAW = path.join(ROOT, 'data/raw/constitution-text');
const OUT = path.join(ROOT, 'public/data/constitution.json');
const REPORT = path.join(ROOT, 'data/quality-report.json');

const PART_ORDER = ['01','02','03','04','04A','05','06','07','08','09','09A','09B','10','11','12','13','14','14A','15','16','17','18','19','20','21','22'];
const ROMAN = ['I','II','III','IV','IVA','V','VI','VII','VIII','IX','IXA','IXB','X','XI','XII','XIII','XIV','XIVA','XV','XVI','XVII','XVIII','XIX','XX','XXI','XXII'];

const read = f => fs.readFileSync(path.join(RAW, f), 'utf8').replace(/\r/g, '');

// ---------- vocabulary for repairing words split across lines by PDF extraction ----------
const allRaw = fs.readdirSync(RAW).filter(f => f.endsWith('.txt')).map(read).join('\n');
const vocab = new Map();
for (const w of allRaw.toLowerCase().match(/[a-z]{3,}/g) || []) vocab.set(w, (vocab.get(w) || 0) + 1);
const isWord = w => (vocab.get(w.toLowerCase()) || 0) >= 3;

let fusedCount = 0;
const suspicious = [];

const isNoise = l => /^\s*\d{1,4}\s*$/.test(l) || /^\s*THE CONSTITUTION OF INDIA\s*$/.test(l) || /^\s*_{3,}\s*$/.test(l);

// Normalise one raw file into logical lines (paragraph-ish), repairing words split across lines by PDF extraction.
// A break is repaired only when: the line is a full-width wrapped line, the trailing fragment is rare in the corpus,
// and trailing fragment + leading fragment of the next line forms a word that is frequent in the corpus.
const SHORT_OK = new Set(['a','an','as','at','be','by','do','go','he','if','in','is','it','me','my','no','of','on','or','so','to','up','us','we','i','am','ex','re']);
const cnt = w => vocab.get(w.toLowerCase()) || 0;
function logicalLines(txt) {
  const raw = txt.split('\n').map(l => l.replace(/\s+$/, '')).filter(l => !isNoise(l));
  const out = [];
  for (let i = 0; i < raw.length; i++) {
    let line = raw[i];
    if (!line.trim()) { out.push(''); continue; }
    const next = raw[i + 1];
    const lone = next && /^[a-z]{1,5}[.,;:)—]*$/.test(next.trim());
    if (next && next.trim() && (line.length >= 70 || lone) && /[A-Za-z]$/.test(line)) {
      const last = /([A-Za-z]+)$/.exec(line)[1];
      const lead = /^\s*([a-z]+)/.exec(next);
      if (lead && !/^\s*\(/.test(next)) {
        const fused = last + lead[1];
        const lastRare = last.length >= 3 ? cnt(last) <= Math.max(2, 0.15 * cnt(fused)) : !SHORT_OK.has(last.toLowerCase());
        const fusedFreq = cnt(fused) >= 3 && cnt(fused) >= 5 * Math.max(1, cnt(last));
        const leadRare = lead[1].length <= 3 || cnt(lead[1]) <= 2;
        if (lastRare && fusedFreq && leadRare) {
          // merge: remove the joint space
          raw[i + 1] = lead[1] + next.trim().slice(lead[1].length);
          line = line + '\u0000';
          fusedCount++;
        } else if (last.length >= 3 && cnt(last) <= 1 && !isWord(fused)) {
          suspicious.push({ before: line.slice(-30), fragment: next.trim().slice(0, 20) });
        }
      }
    }
    out.push(line);
  }
  // resolve markers: lines ending with \u0000 join with the next line without a space
  const merged = [];
  for (let i = 0; i < out.length; i++) {
    let l = out[i];
    while (l.endsWith('\u0000') && i + 1 < out.length) { l = l.slice(0, -1) + out[++i].trimStart(); }
    merged.push(l.replace(/\u0000/g, ''));
  }
  return merged;
}

const ART_RE = /^\[?(\d{1,3}-?[A-Z]{0,2})\.\s+(.*)$/;
const cleanNo = s => s.replace('-', '');
const numOf = s => parseInt(s, 10);
const suffixRank = s => { const m = /^\d+([A-Z]*)$/.exec(s); return m ? m[1] : ''; };
const keyOf = s => numOf(s) * 100 + (suffixRank(s) ? (suffixRank(s).charCodeAt(0) - 64) : 0) * 1 + (suffixRank(s).length > 1 ? 0.5 : 0);

function shapeClauses(paragraphLines) {
  // paragraphLines: array of strings (already de-wrapped by logicalLines); decide where logical breaks are.
  const lines = [];
  for (const l of paragraphLines) {
    if (!l.trim()) continue;
    const t = l.trim();
    const startsNew = /^\((\d+[A-Z]?|[a-z]{1,3}|[ivxl]+|[A-Z])\)\s/.test(t) || /^(Explanation|Provided|Illustration)/.test(t) || /^\d+\[?\(/.test(t);
    if (startsNew || !lines.length) lines.push(t); else lines[lines.length - 1] += ' ' + t;
  }
  return lines.map(x => x.replace(/\s+/g, ' ').replace(/ ([,.;:])/g, '$1'));
}

const articles = {};
const parts = [];
let lastKey = 0;

for (let p = 0; p < PART_ORDER.length; p++) {
  const id = ROMAN[p];
  const file = `PART${PART_ORDER[p]}.txt`;
  const lines = logicalLines(read(file));
  // header: first non-empty lines "PART X" and the title
  let i = 0;
  while (i < lines.length && !lines[i].trim()) i++;
  i++; // PART X
  let title = '';
  while (i < lines.length && lines[i].trim() && !/^CHAPTER/i.test(lines[i]) && !ART_RE.test(lines[i])) { title += (title ? ' ' : '') + lines[i].trim(); i++; if (title.length > 3 && /[A-Z]$/.test(title) && lines[i] && !/^[A-Z\s,\-—.]+$/.test(lines[i])) break; }
  const part = { id, title: title.replace(/\s+/g, ' ').trim(), articles: [], headings: [] };

  let cur = null;
  let buf = [];
  let pendingHeads = [];
  const flush = () => {
    if (!cur) return;
    const para = shapeClauses(buf);
    const joined = para.join('\n');
    cur.body = joined;
    articles[cur.no] = cur; part.articles.push(cur.no);
    cur = null; buf = [];
  };
  for (; i < lines.length; i++) {
    const l = lines[i];
    const t = l.trim();
    const m = ART_RE.exec(t);
    if (m) {
      const no = cleanNo(m[1]);
      const key = keyOf(no);
      if (key >= lastKey && key - lastKey <= 2500) {
        flush();
        lastKey = key;
        cur = { no, part: id, rest: m[2] };
        buf = [m[2]];
        if (pendingHeads.length) { part.headings.push(...pendingHeads.map(h => ({ before: no, text: h }))); pendingHeads = []; }
        continue;
      }
      else if (process.env.DEBUG_ART) console.error('rejected', id, m[1], 'lastKey', lastKey);
    }
    // chapter / sub-heading detection: a short unpunctuated line that is followed (after blanks) by an article start
    if (t) {
      let j = i + 1; while (j < lines.length && !lines[j].trim()) j++;
      const nextIsArticle = j < lines.length && ART_RE.test(lines[j].trim()) && (() => { const mm = ART_RE.exec(lines[j].trim()); const k = keyOf(cleanNo(mm[1])); return k >= lastKey && k - lastKey <= 900; })();
      const looksHeading = t.length <= 90 && !/[.;,:—]$/.test(t) && !/^\(/.test(t) && !/^\d/.test(t);
      const isChapter = /^(CHAPTER|Chapter)\s/.test(t) || /^[A-Z][A-Z\s,\-—.’']+$/.test(t) && t.length > 3;
      if ((looksHeading && nextIsArticle) || (isChapter && t.length < 140 && !cur?.rest?.startsWith?.('['))) {
        if (cur) { flush(); }
        pendingHeads.push(t);
        continue;
      }
    }
    if (cur) buf.push(l);
  }
  flush();
  parts.push(part);
}

// ---------- final pass: fuse leftover fragment pairs ("priva te" -> "private") ----------
function fuseFragments(text) {
  return text.replace(/\b([A-Za-z]{2,9})([ ])([a-z]{1,5})\b/g, (m, A, sp, B) => {
    const fused = A + B;
    if (cnt(A) <= 1 && cnt(B) <= 3 && cnt(fused) >= 3 && cnt(fused) >= 4 * Math.max(1, cnt(A))) { fusedCount++; return fused; }
    return m;
  });
}
for (const a of Object.values(articles)) a.body = fuseFragments(a.body);

// Official headings (from the Constitution as published) for articles whose headings the mirror dropped.
const MANUAL_HEADINGS = {
  '124A': 'National Judicial Appointments Commission',
  '124B': 'Functions of Commission',
  '124C': 'Power of Parliament to make law',
  '269A': 'Levy and collection of goods and services tax in course of inter-State trade or commerce',
  '338B': 'National Commission for Backward Classes',
  '371J': 'Special provisions with respect to the State of Karnataka',
  '246A': 'Special provision with respect to goods and services tax',
  '279A': 'Goods and services tax Council',
  '342A': 'Power of President to specify the socially and educationally backward classes'
};
// Word repairs confirmed by reading the context (PDF extraction split these words).
const MANUAL_TEXT_FIXES = [
  ['place of arres t to', 'place of arrest to'], ['subcl ause', 'subclause'], ['he becam e an', 'he became an'],
  ['applica ble', 'applicable'], ['dea l with', 'deal with'], ['sch emes', 'schemes'], ['desirabil ity', 'desirability'],
  ['re lating', 'relating'], ['admissib le', 'admissible'], ['riverva lley', 'river valley'], ['improvi ng', 'improving'],
  ['priva te', 'private'], ['nonagricultu ral', 'non-agricultural'], ['rea ppointment', 'reappointment'],
  ['subclau ses', 'subclauses'], ['i ts procedure', 'its procedure'], ['varie s ', 'varies '], ['discover ed', 'discovered'],
  ['a ct in accordance', 'act in accordance']
];
// Articles whose operation was altered by a court or an order; shown as a flag in the UI, never silently.
const LEGAL_FLAGS = {
  '124A': { status: 'struck-down', note: 'Inserted by the Constitution (Ninety-ninth Amendment) Act, 2014. The Supreme Court declared that Amendment and the NJAC Act, 2014 unconstitutional and void on 16 October 2015 (Supreme Court Advocates-on-Record Association v. Union of India). The collegium system continues.' },
  '124B': { status: 'struck-down', note: 'Inserted by the 99th Amendment, struck down on 16 October 2015 together with the NJAC Act, 2014.' },
  '124C': { status: 'struck-down', note: 'Inserted by the 99th Amendment, struck down on 16 October 2015 together with the NJAC Act, 2014.' },
  '370': { status: 'modified', note: 'Article 370 remains in the Constitution but its operation was changed by Presidential Orders C.O. 272 and C.O. 273 (August 2019) and the Jammu and Kashmir Reorganisation Act, 2019. The Supreme Court upheld the 2019 steps on 11 December 2023 (In re: Article 370 of the Constitution).' }
};
// Articles touched by amendments that postdate this text snapshot (105th and 106th Amendments).
const POST_SNAPSHOT = {
  '338B': '105th Amendment (2021) amended this article.',
  '342A': '105th Amendment (2021) amended this article.',
  '366': '105th Amendment (2021) amended clause (26C).',
  '239AA': '106th Amendment (2023) amended this article (women\'s reservation in the Delhi Legislative Assembly).',
  '330A': '106th Amendment (2023) inserted this article (reservation of seats for women in the House of the People); the text is not merged in this snapshot.',
  '332A': '106th Amendment (2023) inserted this article (reservation of seats for women in State Legislative Assemblies); the text is not merged in this snapshot.',
  '334A': '106th Amendment (2023) inserted this article (commencement of the women\'s reservation provisions); the text is not merged in this snapshot.',
  '334': '106th Amendment (2023) amended this article.'
};

// ---------- split headings from bodies, detect status ----------
for (const a of Object.values(articles)) {
  let body = a.body;
  let heading = '', text = body, status = 'in-force', note = null;
  const bracketHead = /^\[([^\]]+)\]\s*(.*)$/s.exec(body);
  if (!(bracketHead && /^[—–\-\s]*(Rep\.|Omitted|Repealed)/i.test(bracketHead[2]))) body = body.replace(/^\[/, '');
  const sepM = /\.\s*[—–]|\.-(?=[A-Z(])|[—–](?=\(1\))/.exec(body);
  const sep = sepM ? sepM.index : -1;
  if (bracketHead && /^[—–\-\s]*(Rep\.|Omitted|Repealed)/i.test(bracketHead[2])) {
    heading = bracketHead[1].replace(/\.$/, '');
    status = /Rep\./.test(bracketHead[2]) ? 'repealed' : 'omitted';
    bracketHead[2] = bracketHead[2].replace(/^[—–\-\s]+/, '');
    note = bracketHead[2].replace(/\s+/g, ' ').trim();
    text = '';
  } else if (sep > 0 && sep < 260) {
    heading = body.slice(0, sep).replace(/\s+/g, ' ').trim();
    text = body.slice(sep + sepM[0].length).trim();
  } else {
    // Articles inserted by amendments often carry no heading in the mirror: use the official heading, keep the whole body as text.
    heading = MANUAL_HEADINGS[a.no] || '';
    text = body.trim();
  }
  heading = heading.replace(/^\[|\]$/g, '').replace(/\.$/, '');
  a.heading = heading; a.text = text; a.status = status; a.note = note;
  delete a.body; delete a.rest;
}

for (const a of Object.values(articles)) {
  for (const [f, r] of MANUAL_TEXT_FIXES) { a.text = a.text.split(f).join(r); }
  if (LEGAL_FLAGS[a.no]) { a.legalFlag = LEGAL_FLAGS[a.no]; }
  if (POST_SNAPSHOT[a.no]) a.postSnapshotNote = POST_SNAPSHOT[a.no];
}

// ---------- cross-references (article N / articles N and M) derived from the real text ----------
const REF_RE = /\barticles?\s+((?:\d{1,3}[A-Z]{0,2})(?:\s*(?:,|and|or|to)\s*\d{1,3}[A-Z]{0,2})*)/gi;
for (const a of Object.values(articles)) {
  const refs = new Set();
  for (const m of (a.text || '').matchAll(REF_RE)) {
    for (const n of m[1].match(/\d{1,3}[A-Z]{0,2}/g) || []) if (articles[n] && n !== a.no) refs.add(n);
  }
  a.refs = [...refs];
}
for (const a of Object.values(articles)) a.citedBy = [];
for (const a of Object.values(articles)) for (const r of a.refs) articles[r].citedBy.push(a.no);

// ---------- sub-headings for Part III from the independent JSON (Right to Equality etc.) ----------
let yash = null;
const yashPath = path.join(ROOT, 'data/raw/COI.json');
if (fs.existsSync(yashPath)) yash = JSON.parse(fs.readFileSync(yashPath, 'utf8'));
const norm = s => (s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
function yashText(x) {
  if (x.ArtDesc) return x.ArtDesc;
  const parts = [];
  for (const c of x.Clauses || []) {
    parts.push((c.ClauseDesc || '') + ' ' + (c.SubClauses || []).map(s => s.SubClauseDesc).join(' '));
  }
  for (const e of x.Explanations || []) parts.push(e.Explanation);
  return parts.join(' ');
}
function dice(a, b) {
  const bg = s => { const m = new Map(); for (let i = 0; i < s.length - 1; i++) { const g = s.slice(i, i + 2); m.set(g, (m.get(g) || 0) + 1); } return m; };
  const A = bg(a), B = bg(b); let inter = 0;
  for (const [g, n] of A) inter += Math.min(n, B.get(g) || 0);
  return (2 * inter) / Math.max(1, (a.length - 1) + (b.length - 1));
}
const crossCheck = [];
if (yash) {
  for (const x of yash[0]) {
    if (x.ArtNo === '0') continue;
    const mine = articles[x.ArtNo];
    if (!mine) { crossCheck.push({ art: x.ArtNo, issue: 'missing in primary parse' }); continue; }
    if (x.SubHeading) mine.subheading = x.SubHeading;
    const a = norm(mine.text), b = norm(yashText(x));
    if (!a && !b) continue;
    const score = dice(a.replace(/ /g, ''), b.replace(/ /g, ''));
    crossCheck.push({ art: x.ArtNo, similarity: Math.round(score * 1000) / 1000 });
  }
}

// ---------- schedules ----------
const schedules = [];
const SCHED_FILES = fs.readdirSync(RAW).filter(f => /^SCHEDULE\d+\.txt$/.test(f)).sort();
const ORD = ['FIRST','SECOND','THIRD','FOURTH','FIFTH','SIXTH','SEVENTH','EIGHTH','NINTH','TENTH','ELEVENTH','TWELFTH'];
SCHED_FILES.forEach((f, idx) => {
  const lines = logicalLines(read(f));
  const clean = lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  const firstLines = clean.split('\n').slice(0, 4).join(' ');
  const m = /(\[?\s*(?:Articles?|article)[^\n]*)/i.exec(clean);
  schedules.push({ no: idx + 1, ordinal: ORD[idx], title: `${ORD[idx]} SCHEDULE`, intro: (m ? m[1] : firstLines).slice(0, 200), text: clean });
});

// ---------- preamble ----------
const pre = logicalLines(read('Preamble.txt')).join('\n').replace(/P REAMBLE/, 'PREAMBLE').replace(/^THE CONSTITUTION OF INDIA\s*/i, '').replace(/^PREAMBLE\s*/i, '').replace(/\n{2,}/g, '\n').replace(/\n(?=[a-z])/g, ' ').trim();

const retrievedAt = new Date().toISOString().slice(0, 10);
const doc = {
  meta: {
    title: 'The Constitution of India',
    asOf: 'Text current to the Constitution (104th Amendment) Act, 2019 (in force 25 Jan 2020). The 105th and 106th Amendments (2021, 2023) are listed in the tracker and flagged on affected articles; their text is NOT merged here.',
    dataClass: 'verified-secondary',
    source: { name: 'prince-mishra/the-constitution-of-india (GitHub mirror of the official text)', url: 'https://github.com/prince-mishra/the-constitution-of-india' },
    crossCheckSource: { name: 'Yash-Handa/The_Constitution_Of_India (MIT)', url: 'https://github.com/Yash-Handa/The_Constitution_Of_India' },
    officialSource: { name: 'Legislative Department, Ministry of Law and Justice', url: 'https://legislative.gov.in/constitution-of-india/' },
    retrievedAt,
    limitations: 'Machine-parsed from PDF-derived text. Residual extraction errors are possible; always confirm against the official publication before relying on exact wording.'
  },
  preamble: { text: pre },
  parts,
  articles,
  schedules
};
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(doc));

const arts = Object.values(articles);
const report = {
  generatedAt: new Date().toISOString(),
  articlesParsed: arts.length,
  inForce: arts.filter(a => a.status === 'in-force').length,
  omittedOrRepealed: arts.filter(a => a.status !== 'in-force').length,
  emptyText: arts.filter(a => a.status === 'in-force' && !a.text).map(a => a.no),
  noHeading: arts.filter(a => !a.heading).map(a => a.no),
  fusedSplitWords: fusedCount,
  stillSuspiciousBreaks: suspicious.slice(0, 40),
  schedules: schedules.length,
  parts: parts.map(p => ({ id: p.id, title: p.title, n: p.articles.length })),
  crossCheck: { compared: crossCheck.filter(c => c.similarity != null).length, below95: crossCheck.filter(c => c.similarity != null && c.similarity < 0.95), minSimilarity: Math.min(...crossCheck.filter(c => c.similarity != null).map(c => c.similarity)) }
};
fs.writeFileSync(REPORT, JSON.stringify(report, null, 2));
console.log(JSON.stringify({ ...report, stillSuspiciousBreaks: report.stillSuspiciousBreaks.length, parts: report.parts.length }, null, 2));
