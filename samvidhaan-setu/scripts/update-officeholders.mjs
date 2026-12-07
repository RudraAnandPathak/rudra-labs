// Re-runnable updater for Janpratinidhi. Builds public/data/officeholders.json from Wikipedia's maintained lists
// (CC BY-SA 4.0), which are editor-maintained and track by-elections and cabinet changes closely.
//
//   npm run update:officeholders
//
// IMPORTANT: this is a *verified-secondary* source. Nothing here has been checked against the Election Commission,
// Digital Sansad or State gazettes. Every record carries its source URL and retrieval date; the UI says so.
// Quality gate: a State Assembly list is published only if the parsed seat count is within 85%..105% of the
// constitutionally sanctioned strength; otherwise the State is reported as "not available" instead of partial data.
import fs from 'node:fs';
import path from 'node:path';
import { api, pageHtml, tableToGrid, rowsWithHeader, col, txt } from './lib/wiki.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'public/data/officeholders.json');
const today = new Date().toISOString().slice(0, 10);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const slug = s => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const people = [];
const coverage = [];
const tidyName = (n) => String(n || '').replace(/\s*since\s+\d.*$/i, '').replace(/,\s*IAS$/i, '').trim();
const add = (p) => people.push({ ...p, name: tidyName(p.name), id: slug(`${p.position}-${p.jurisdiction}-${p.constituency || ''}-${tidyName(p.name)}`), retrievedAt: today });

// Sanctioned strength of State/UT Legislative Assemblies (elected seats; Puducherry has 30 elected + 3 nominated).
const ASSEMBLIES = {
  'Andhra Pradesh': 175, 'Arunachal Pradesh': 60, 'Assam': 126, 'Bihar': 243, 'Chhattisgarh': 90, 'Goa': 40, 'Gujarat': 182,
  'Haryana': 90, 'Himachal Pradesh': 68, 'Jharkhand': 81, 'Karnataka': 224, 'Kerala': 140, 'Madhya Pradesh': 230,
  'Maharashtra': 288, 'Manipur': 60, 'Meghalaya': 60, 'Mizoram': 40, 'Nagaland': 60, 'Odisha': 147, 'Punjab': 117,
  'Rajasthan': 200, 'Sikkim': 32, 'Tamil Nadu': 234, 'Telangana': 119, 'Tripura': 60, 'Uttar Pradesh': 403,
  'Uttarakhand': 70, 'West Bengal': 294, 'Delhi': 70, 'Jammu and Kashmir': 90, 'Puducherry': 30
};

const clean = s => (s || '').replace(/\s*\(.*?\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
const pickPartyCol = (headers, rows) => {
  const idxs = headers.map((h, i) => (/^party/.test(h) ? i : -1)).filter(i => i >= 0);
  let best = idxs[0] ?? -1, bestN = -1;
  for (const i of idxs) { const n = rows.filter(r => r[i]?.text).length; if (n > bestN) { best = i; bestN = n; } }
  return best;
};

// ---------- 1. Constitutional / Union offices (infobox "Incumbent") ----------
const OFFICES = [
  ['President of India', 'President of India', 'Union', 'constitutional'],
  ['Vice President of India', 'Vice-President of India (ex officio Chairman of the Rajya Sabha)', 'Union', 'constitutional'],
  ['Prime Minister of India', 'Prime Minister of India', 'Union', 'elected'],
  ['Speaker of the Lok Sabha', 'Speaker of the Lok Sabha', 'Union', 'elected'],
  ['Deputy Speaker of the Lok Sabha', 'Deputy Speaker of the Lok Sabha', 'Union', 'elected'],
  ['Deputy Chairman of the Rajya Sabha', 'Deputy Chairman of the Rajya Sabha', 'Union', 'elected'],
  ['Leader of the Opposition (India)', 'Leader of the Opposition in the Lok Sabha', 'Union', 'elected'],
  ['Chief Justice of India', 'Chief Justice of India', 'Union', 'constitutional'],
  ['Chief Election Commissioner of India', 'Chief Election Commissioner of India', 'Union', 'constitutional'],
  ['Comptroller and Auditor General of India', 'Comptroller and Auditor General of India', 'Union', 'constitutional'],
  ['Attorney General for India', 'Attorney General for India', 'Union', 'constitutional'],
  ['Solicitor General of India', 'Solicitor General of India', 'Union', 'appointed'],
  ['Cabinet Secretary (India)', 'Cabinet Secretary of India', 'Union', 'appointed']
];
for (const [title, position, jurisdiction, kind] of OFFICES) {
  try {
    const { $, url } = await pageHtml(title);
    let found = null;
    $('table.infobox td, table.infobox th').each((_, c) => {
      const cell = $(c); const t = txt(cell);
      if (!found && /^(incumbent|current holder)/i.test(t) && t.length > 12) {
        const rest = t.replace(/^(incumbent|current holder)(?:s(?=[\s:]))?:?\s*/i, '');
        const link = cell.find('a[href^="/wiki/"]').filter((__, a) => !/^(Incumbent|Special:|Wikipedia:)/i.test($(a).attr('title') || '')).first().attr('title');
        const name = (link || rest.split(/\s*since\s+\d/i)[0]).replace(/ \(.*?\)$/, '').trim();
        const since = /since\s+([0-9A-Za-z ,]+?\d{4})/i.exec(rest)?.[1] || null;
        found = { name, since, raw: rest.slice(0, 120) };
      }
    });
    if (found && found.name && !/^vacant/i.test(found.name)) {
      add({ name: found.name, position, level: 'national', jurisdiction, kind, since: found.since, source: { name: 'Wikipedia: ' + title, url } });
    } else coverage.push({ scope: position, status: 'not-found-or-vacant', detail: found?.raw || null });
  } catch (e) { coverage.push({ scope: position, status: 'error', detail: String(e.message).slice(0, 80) }); }
  await sleep(0);
}

// ---------- 2. Union Council of Ministers ----------
{
  const { $, url } = await pageHtml('Third Modi ministry');
  let n = 0;
  $('table.wikitable').each((i, tb) => {
    const rh = rowsWithHeader(tableToGrid($, tb)); if (!rh) return;
    const iP = col(rh.headers, /portfolio/), iM = col(rh.headers, /^minister/), iT = col(rh.headers, /took office/), iL = col(rh.headers, /left office/);
    if (iP < 0 || iM < 0) return;
    const iParty = pickPartyCol(rh.headers, rh.rows);
    const seen = new Set();
    for (const r of rh.rows) {
      const left = r[iL]?.text || '';
      if (left && !/incumbent|present/i.test(left)) continue;
      const name = clean(r[iM]?.text); const portfolio = (r[iP]?.text || '').replace(/([a-z])([A-Z])/g, '$1; $2');
      if (!name || !portfolio) continue;
      const key = name + portfolio; if (seen.has(key)) continue; seen.add(key);
      add({ name, position: portfolio, level: 'national', jurisdiction: 'Union', kind: 'elected', party: iParty >= 0 ? r[iParty]?.text || null : null, since: r[iT]?.text || null, source: { name: 'Wikipedia: Third Modi ministry', url } });
      n++;
    }
  });
  coverage.push({ scope: 'Union Council of Ministers', status: n ? 'listed' : 'not-found', count: n });
}

// ---------- 3. Members of Parliament ----------
const lsSeen = new Set();
async function members(title, kind) {
  const { $, url } = await pageHtml(title);
  let state = '', count = 0;
  $('h2, h3, h4, table.wikitable').each((_, el) => {
    if (/^h[234]$/i.test(el.tagName)) { state = txt($(el)).replace(/\[.*?\]/g, ''); return; }
    const rh = rowsWithHeader(tableToGrid($, el)); if (!rh) return;
    const iName = col(rh.headers, /^(name|member)$/); const iCons = col(rh.headers, /constituency/);
    const iPartyIdx = pickPartyCol(rh.headers, rh.rows);
    const iStart = col(rh.headers, /term start/), iEnd = col(rh.headers, /term end/);
    if (iName < 0) return;
    for (const r of rh.rows) {
      const name = clean(r[iName]?.text); if (!name || /^vacant/i.test(name)) continue;
      if (kind === 'ls' && iCons < 0) continue;
      if (kind === 'ls') { const ck = (state + '|' + clean(r[iCons]?.text)).toLowerCase(); if (lsSeen.has(ck)) continue; lsSeen.add(ck); }
      add({
        name, position: kind === 'ls' ? 'Member of Parliament (Lok Sabha)' : 'Member of Parliament (Rajya Sabha)',
        level: 'national', jurisdiction: state || 'Unknown', constituency: kind === 'ls' ? clean(r[iCons]?.text) : null,
        kind: 'elected', party: iPartyIdx >= 0 ? r[iPartyIdx]?.text || null : null,
        term: kind === 'rs' && iStart >= 0 ? `${r[iStart]?.text || ''} – ${r[iEnd]?.text || ''}` : null,
        source: { name: 'Wikipedia: ' + title, url }
      });
      count++;
    }
  });
  return count;
}
const ls = await members('List of members of the 18th Lok Sabha', 'ls');
coverage.push({ scope: 'Lok Sabha (18th) members', status: ls >= 500 ? 'listed' : 'partial', count: ls, expected: 543 });
await sleep(0);
const rs = await members('List of current members of the Rajya Sabha', 'rs');
coverage.push({ scope: 'Rajya Sabha members', status: rs >= 215 ? 'listed' : 'partial', count: rs, expected: 245 });

// ---------- 4. Governors, Lieutenant Governors, Chief Ministers, Deputy Chief Ministers ----------
{
  const { $, url } = await pageHtml('Governor (India)');
  let n = 0;
  $('table.wikitable').each((_, tb) => {
    const rh = rowsWithHeader(tableToGrid($, tb)); if (!rh) return;
    const iS = col(rh.headers, /^(state|union territories)/), iO = col(rh.headers, /officeholder/), iT = col(rh.headers, /(assumed|took) office/);
    if (iS < 0 || iO < 0) return;
    for (const r of rh.rows) {
      const jur = r[iS]?.text; const name = clean(r[iO]?.text);
      if (!jur || !name || jur === name || /Lieutenant Governors$/.test(jur)) continue;
      const isUT = /union territories/.test(rh.headers[iS]);
      add({ name, position: isUT ? 'Lieutenant Governor / Administrator' : 'Governor', level: 'state', jurisdiction: jur, kind: 'constitutional', since: (r[iT]?.text || '').replace(/\(.*$/, '').trim() || null, source: { name: 'Wikipedia: Governor (India)', url } });
      n++;
    }
  });
  coverage.push({ scope: 'Governors and Lieutenant Governors', status: n >= 30 ? 'listed' : 'partial', count: n });
}
{
  const { $, url } = await pageHtml('Chief minister (India)');
  let cm = 0, dcm = 0;
  $('table.wikitable').each((_, tb) => {
    const rh = rowsWithHeader(tableToGrid($, tb)); if (!rh) return;
    const iS = col(rh.headers, /^state/), iO = col(rh.headers, /officeholder/), iT = col(rh.headers, /took office/), iCons = col(rh.headers, /^constituency/);
    if (iS < 0 || iO < 0) return;
    const isDeputy = rh.headers.some(h => /^chief minister$/.test(h));
    const iParty = pickPartyCol(rh.headers, rh.rows);
    for (const r of rh.rows) {
      const jur = r[iS]?.text; const name = clean(r[iO]?.text); if (!jur || !name) continue;
      add({ name, position: isDeputy ? 'Deputy Chief Minister' : 'Chief Minister', level: 'state', jurisdiction: jur, kind: 'elected', constituency: iCons >= 0 ? r[iCons]?.text || null : null, party: iParty >= 0 ? r[iParty]?.text || null : null, since: (r[iT]?.text || '').replace(/\(?\d+ years.*$/, '').replace(/\(.*$/, '').trim() || null, source: { name: 'Wikipedia: Chief minister (India)', url } });
      isDeputy ? dcm++ : cm++;
    }
  });
  coverage.push({ scope: 'Chief Ministers', status: cm >= 28 ? 'listed' : 'partial', count: cm }, { scope: 'Deputy Chief Ministers', status: dcm ? 'listed' : 'not-found', count: dcm });
}

// ---------- 5. State / UT Legislative Assemblies (MLAs) ----------
const ordSuffix = n => (n % 100 >= 11 && n % 100 <= 13) ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th');
async function findAssemblyPage(state) {
  // Wikipedia names these pages "<N>th <State> Assembly"; find the highest N that exists (one batched lookup).
  const names = state === 'Jammu and Kashmir' ? ['Jammu and Kashmir', 'Jammu & Kashmir'] : [state];
  for (const nm of names) {
    const cands = []; for (let n = 24; n >= 1; n--) cands.push(`${n}${ordSuffix(n)} ${nm} Assembly`);
    const res = await api({ action: 'query', titles: cands.join('|'), redirects: '1' });
    const exist = (res.query?.pages || []).filter(p => !p.missing).map(p => p.title);
    const best = exist.map(t => ({ t, n: parseInt(t, 10) })).sort((x, y) => y.n - x.n)[0];
    if (best) return best.t;
  }
  return null;
}
for (const [state, seats] of Object.entries(ASSEMBLIES)) {
  const entry = { scope: `${state} Legislative Assembly`, expected: seats };
  try {
    const title = await findAssemblyPage(state);
    if (!title) { coverage.push({ ...entry, status: 'not-available', detail: 'no list page found' }); continue; }
    const { $, url } = await pageHtml(title);
    const rows = []; const seen = new Set(); // first occurrence per constituency wins (later tables are by-election / history lists)
    $('table.wikitable').each((_, tb) => {
      const rh = rowsWithHeader(tableToGrid($, tb)); if (!rh) return;
      const iCons = col(rh.headers, /constituency/);
      const iName = rh.headers.findIndex((h, i) => i !== iCons && /^(member|name|mla|elected member|elected mla|winner|member of legislative assembly|member of the legislative assembly)/.test(h));
      if (iCons < 0 || iName < 0) return;
      const iParty = pickPartyCol(rh.headers, rh.rows);
      for (const r of rh.rows) {
        const cons = clean(r[iCons]?.text); const name = clean(r[iName]?.text);
        if (!cons || !name || /^vacant/i.test(name) || /^(no\.?|#|constituency)$/i.test(cons) || cons.length > 60) continue;
        const k = cons.toLowerCase(); if (seen.has(k)) continue; seen.add(k);
        rows.push({ name, constituency: cons, party: iParty >= 0 ? (r[iParty]?.text || null) : null });
      }
    });
    const ratio = rows.length / seats;
    if (ratio >= 0.85 && ratio <= 1.05) {
      for (const r of rows) add({ name: r.name, position: 'Member of Legislative Assembly', level: 'state', jurisdiction: state, constituency: r.constituency, kind: 'elected', party: r.party, source: { name: 'Wikipedia: ' + title, url } });
      coverage.push({ ...entry, status: 'listed', count: rows.length, sourcePage: title });
    } else {
      coverage.push({ ...entry, status: 'not-available', count: rows.length, sourcePage: title, detail: `parsed ${rows.length} of ${seats} seats; withheld by quality gate` });
    }
  } catch (e) { coverage.push({ ...entry, status: 'error', detail: String(e.message).slice(0, 80) }); }
  await sleep(0);
}

// ---------- write ----------
const out = {
  meta: {
    generatedAt: new Date().toISOString(),
    retrievedAt: today,
    dataClass: 'verified-secondary',
    sources: [
      { name: 'Wikipedia (CC BY-SA 4.0) — editor-maintained lists of office holders', url: 'https://en.wikipedia.org/' }
    ],
    officialVerificationSources: [
      { name: 'Digital Sansad (Members of Parliament)', url: 'https://sansad.in/' },
      { name: 'Election Commission of India', url: 'https://www.eci.gov.in/' },
      { name: 'Local Government Directory', url: 'https://lgdirectory.gov.in/' },
      { name: 'National Portal of India — Know India', url: 'https://www.india.gov.in/' }
    ],
    limitations: [
      'Records are NOT verified against the Election Commission, Digital Sansad or State gazettes. Treat as a starting point.',
      'District, Block, Gram Panchayat and municipal office holders are not included: no single reliable, openly licensed national dataset exists. Use the official directories linked in the app.',
      'Lists can lag recent by-elections, resignations or appointments by days to weeks.',
      'State Assembly lists are published only when the parsed seat count is within 85-105% of sanctioned strength.'
    ],
    counts: Object.fromEntries(['Member of Parliament (Lok Sabha)', 'Member of Parliament (Rajya Sabha)', 'Member of Legislative Assembly', 'Governor', 'Chief Minister', 'Deputy Chief Minister'].map(k => [k, people.filter(p => p.position === k).length])),
    total: people.length
  },
  coverage,
  people
};
fs.writeFileSync(OUT, JSON.stringify(out));
console.log('TOTAL people:', people.length);
console.log(JSON.stringify(out.meta.counts));
for (const c of coverage) console.log((c.status || '').padEnd(14), c.scope.padEnd(42), c.count ?? '', c.expected ? '/ ' + c.expected : '', c.detail || '');
