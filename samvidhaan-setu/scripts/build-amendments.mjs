// Builds public/data/amendments.json (enacted Constitution amendments 1..N) from Wikipedia's maintained list (CC BY-SA),
// then resolves each Act's official short title year from the amendment's own page. Provenance is recorded per record.
import fs from 'node:fs';
import path from 'node:path';
import * as cheerio from 'cheerio';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'public/data/amendments.json');
const UA = { 'User-Agent': 'SamvidhaanSetu/0.1 (Rudra Labs educational civic project; contact via repository)' };
const api = async (params) => (await fetch('https://en.wikipedia.org/w/api.php?' + new URLSearchParams({ format: 'json', formatversion: '2', ...params }), { headers: UA })).json();

const ONES = ['', 'First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth', 'Eleventh', 'Twelfth', 'Thirteenth', 'Fourteenth', 'Fifteenth', 'Sixteenth', 'Seventeenth', 'Eighteenth', 'Nineteenth'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
const TENS_ORD = ['', '', 'Twentieth', 'Thirtieth', 'Fortieth', 'Fiftieth', 'Sixtieth', 'Seventieth', 'Eightieth', 'Ninetieth'];
function ordinal(n) {
  if (n < 20) return ONES[n];
  if (n < 100) { const t = Math.floor(n / 10), o = n % 10; return o ? `${TENS[t]}-${ONES[o].toLowerCase()}` : TENS_ORD[t]; }
  if (n === 100) return 'One Hundredth';
  const r = n - 100; return `One Hundred and ${ordinal(r)}`;
}

const page = await api({ action: 'parse', page: 'List of amendments of the Constitution of India', prop: 'text' });
const $ = cheerio.load(page.parse.text);
const clean = t => t.replace(/\[\d+\]/g, '').replace(/\[[a-z]\]/g, '').replace(/\s+/g, ' ').trim();
const rows = [];
$('table.wikitable').first().find('tr').slice(1).each((_, tr) => {
  const c = $(tr).find('th,td').map((__, el) => $(el)).get();
  if (c.length < 5) return;
  const no = parseInt(clean(c[0].text()), 10);
  if (!no) return;
  // keep line breaks between provisions affected
  c[2].find('br').replaceWith(' ; ');
  rows.push({
    number: no,
    introducedText: clean(c[1].text()),
    introducedYear: (/\b(1[89]\d\d|20\d\d)\b/.exec(clean(c[1].text())) || [])[1] ? parseInt(/\b(1[89]\d\d|20\d\d)\b/.exec(clean(c[1].text()))[1], 10) : null,
    provisionsAffected: clean(c[2].text()).replace(/(\.)(?=[A-Z])/g, '$1 '),
    enforcedSince: clean(c[3].text()),
    objectives: clean(c[4].text()),
    primeMinister: c[5] ? clean(c[5].text()) : null
  });
});

// Resolve the Act title year from each amendment page's lead sentence.
const titles = rows.map(r => `${ordinal(r.number)} Amendment of the Constitution of India`);
const actYear = new Map();
for (let i = 0; i < titles.length; i += 20) {
  const res = await api({ action: 'query', prop: 'extracts', exintro: '1', explaintext: '1', exlimit: 'max', titles: titles.slice(i, i + 20).join('|'), redirects: '1' });
  for (const p of res.query.pages || []) {
    const m = /Constitution \(([^)]*?) Amendment\) Act,?\s*(\d{4})/i.exec(p.extract || '');
    if (m) {
      const n = rows.findIndex(r => ordinal(r.number).toLowerCase().replace(/-/g, ' ') === m[1].toLowerCase().replace(/-/g, ' '));
      if (n >= 0) actYear.set(rows[n].number, parseInt(m[2], 10));
    }
  }
}
// Second pass: Wikipedia redirect titles of the form "Constitution (Fourth Amendment) Act, 1955" carry the year.
for (const r of rows) {
  if (actYear.has(r.number)) continue;
  const q = `Constitution (${ordinal(r.number)} Amendment) Act`;
  try {
    const res = await (await fetch('https://en.wikipedia.org/w/api.php?' + new URLSearchParams({ action: 'opensearch', search: q, limit: '5', namespace: '0', format: 'json' }), { headers: UA })).json();
    const hit = (res[1] || []).map(t => new RegExp('^' + q.replace(/[()]/g, '\\$&') + ',?\\s*(\\d{4})$', 'i').exec(t)).find(Boolean);
    if (hit) actYear.set(r.number, parseInt(hit[1], 10));
  } catch { /* leave unresolved */ }
}
for (const r of rows) {
  r.actYear = actYear.get(r.number) ?? null;
  r.officialTitle = r.actYear ? `The Constitution (${ordinal(r.number)} Amendment) Act, ${r.actYear}` : `The Constitution (${ordinal(r.number)} Amendment) Act`;
  r.titleVerified = r.actYear != null;
  r.status = 'enacted';
  if (r.number === 106) r.note = 'Assent 28 September 2023. The reservation provisions take effect only after a delimitation exercise undertaken following the first census taken after the Act commenced; see the Act text.';
  r.dataClass = 'verified-secondary';
  r.source = { name: 'Wikipedia: List of amendments of the Constitution of India', url: 'https://en.wikipedia.org/wiki/List_of_amendments_of_the_Constitution_of_India' };
  r.officialSource = { name: 'Legislative Department — Constitution Amendment Acts', url: 'https://legislative.gov.in/constitution-of-india/' };
}
const out = { meta: { retrievedAt: new Date().toISOString().slice(0, 10), count: rows.length, note: 'Enacted amendments only. Pending bills and proposals are listed separately in law-changes.json.', limitations: 'Objectives and provision lists are secondary summaries; the Act text on India Code / legislative.gov.in is authoritative.' }, amendments: rows };
fs.writeFileSync(OUT, JSON.stringify(out));
console.log('amendments', rows.length, 'titleYearResolved', actYear.size, 'last', rows.at(-1).number, rows.at(-1).enforcedSince);
console.log(rows.filter(r => !r.titleVerified).map(r => r.number).join(','));
