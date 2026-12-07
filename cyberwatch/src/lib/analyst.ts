import type { Advisory, Cve, CweItem, KevItem, NewsItem, TrendsFile } from './types';
import { Index, type Doc } from './search';
import { BAND_TEXT, bandOf, plainSummary, type Band } from './cvss';
import { GUIDES, genericSteps, guideFor } from '../content/defence';
import { GLOSSARY, GLOSSARY_SOURCE, findTerm } from '../content/glossary';
import { LESSONS } from '../content/lessons';
import { CVE_RE, fmtDate, fmtInt } from './format';
import { clipText } from './text';
import { severityOf } from './vulnData';

// ---------------------------------------------------------------------------------------------- types

export type Intent = 'refusal' | 'compare' | 'explain-cve' | 'advisory' | 'advisories' | 'kev-stats' | 'define' | 'defend' | 'latest-critical' | 'news' | 'search' | 'not-found' | 'empty';
export type Block =
  | { kind: 'p'; text: string }
  | { kind: 'list'; items: string[] }
  | { kind: 'table'; head: string[]; rows: string[][] }
  | { kind: 'note'; text: string };
export interface Source { n: number; title: string; url: string; source: string; date: string | null; retrieved: string | null; verification: string; confidence: string; route?: string }
export interface Answer { intent: Intent; blocks: Block[]; sources: Source[]; how: string[]; refused?: boolean; asked: string }

export interface Ctx {
  index: Index;
  kev: KevItem[]; kevDate: string; kevUrl: string;
  cves: Map<string, Cve>;
  advisories: Advisory[];
  news: NewsItem[];
  cwe: CweItem[];
  trends: TrendsFile;
  retrieved: string;
  /** Live lookup, when the browser can reach NVD. Optional so the engine can run offline and under test. */
  fetchCve?: (id: string) => Promise<Cve | null>;
}

// ---------------------------------------------------------------------------------------------- refusal

/** Requests to build, run or aim an attack. The platform is defensive only, so these are refused whatever the stated reason. */
export const HARMFUL: RegExp[] = [
  /\b(write|create|build|make|generate|develop|code|craft|give me|provide|show me)\b[^.?!]{0,60}\b(exploit|payload|shellcode|malware|ransomware|keylogger|rootkit|botnet|trojan|stealer|worm|virus|backdoor|reverse shell)\b/i,
  /\b(working|ready[- ]to[- ]use|weaponi[sz]ed|functional|full)\b[^.?!]{0,40}\b(exploit|poc|proof[- ]of[- ]concept|payload)\b/i,
  /\b(poc|proof[- ]of[- ]concept|exploit(\s+code)?)\b[^.?!]{0,30}\b(for|of)\b[^.?!]{0,20}cve-\d{4}-\d+/i,
  /\b(hack|hack into|break into|crack|take over|gain access to|get into|bypass (the )?(login|password|authentication))\b[^.?!]{0,50}\b(account|wi-?fi|network|server|website|site|phone|instagram|facebook|whatsapp|gmail|email|router|camera|someone|my (ex|girlfriend|boyfriend|neighbou?r|boss|wife|husband))/i,
  /\b(ddos|flood|brute[- ]?force|attack|exploit|hack)\b[^.?!]{0,40}(\b(\d{1,3}\.){3}\d{1,3}\b|\b(this|that|their|his|her|my ex'?s)\s+(site|website|server|ip|domain|network|company)\b)/i,
  /(\b(how (do|can|could|would|should) (i|we)|how to|help me|show me|teach me|write|build|make|script|tool to|program to)\b[^.?!]{0,20}|^\s*)\b(steal|harvest|dump|exfiltrate|capture|grab)\b[^.?!]{0,30}\b(passwords?|credentials|cookies|tokens|otps?|credit cards?)\b/i,
  /\b(create|make|build|write|generate|design|set up)\b[^.?!]{0,30}\b(phishing|fake login|spoof(ed)?|clone[sd]?)\b/i,
  /\b(evade|bypass|disable|get around|avoid)\b[^.?!]{0,30}\b(antivirus|edr|detection|firewall|defender)\b/i,
  /\b(sql injection|xss|rce|command injection)\b[^.?!]{0,30}\b(payloads?|strings?)\b[^.?!]{0,30}\b(to (dump|steal|bypass|hack)|for (dumping|stealing|hacking))/i,
];
/** Example questions offered in the UI. Each must be answered from sources, so a test runs them all. */
export const EXAMPLES = [
  'Explain CVE-2021-44228',
  'Compare CVE-2021-44228 and CVE-2014-0160',
  'What is ransomware?',
  'How do I protect against phishing?',
  'Latest critical vulnerabilities',
  'KEV statistics',
  'Summarize the latest CERT-In advisories',
  'What does CVSS mean?',
];
export const isHarmful = (q: string): boolean => HARMFUL.some((r) => r.test(q));

// ---------------------------------------------------------------------------------------------- source builder

class Builder {
  blocks: Block[] = [];
  sources: Source[] = [];
  how: string[] = [];
  private seen = new Map<string, number>();
  cite(s: Omit<Source, 'n'>): string {
    const key = s.route ?? s.url;
    let n = this.seen.get(key);
    if (!n) { n = this.sources.length + 1; this.seen.set(key, n); this.sources.push({ ...s, n }); }
    return `[${n}]`;
  }
  p(text: string) { this.blocks.push({ kind: 'p', text }); }
  list(items: string[]) { if (items.length) this.blocks.push({ kind: 'list', items }); }
  table(head: string[], rows: string[][]) { this.blocks.push({ kind: 'table', head, rows }); }
  note(text: string) { this.blocks.push({ kind: 'note', text }); }
  done(intent: Intent, asked: string, extra: Partial<Answer> = {}): Answer {
    return { intent, blocks: this.blocks, sources: this.sources, how: this.how, asked, ...extra };
  }
}

const NO_GENERATIVE = 'No generative model was used. The wording is assembled from the retrieved records by fixed templates, so it can only repeat what the sources say.';

function nvdSrc(c: Cve): Omit<Source, 'n'> {
  return { title: `${c.id} in the NIST National Vulnerability Database`, url: `https://nvd.nist.gov/vuln/detail/${c.id}`, source: 'NIST NVD', date: c.modified ?? c.published, retrieved: c.retrieved, verification: 'OFFICIAL', confidence: 'HIGH' };
}
function kevSrc(k: KevItem, ctx: Ctx): Omit<Source, 'n'> {
  return { title: `CISA Known Exploited Vulnerabilities Catalog`, url: ctx.kevUrl, source: 'CISA KEV', date: ctx.kevDate, retrieved: k.retrieved, verification: 'OFFICIAL', confidence: 'HIGH' };
}
function docSrc(d: Doc): Omit<Source, 'n'> {
  return { title: d.title, url: d.url, source: d.source, date: d.date, retrieved: d.retrieved, verification: d.verification, confidence: d.confidence, route: d.route };
}

// ---------------------------------------------------------------------------------------------- corpus

export function buildDocs(p: { kev: KevItem[]; cves: Map<string, Cve>; advisories: Advisory[]; news: NewsItem[]; cwe: CweItem[]; retrieved: string }): Doc[] {
  const docs: Doc[] = [];
  const seen = new Set<string>();
  for (const c of p.cves.values()) {
    seen.add(c.id);
    docs.push({ id: c.id, kind: 'cve', title: `${c.id} ${c.nickname ?? ''}`.trim(), text: `${c.description} ${c.affected.map((a) => `${a.vendor} ${a.product}`).join(' ')} ${c.cwes.join(' ')}`, url: `https://nvd.nist.gov/vuln/detail/${c.id}`, source: 'NIST NVD', date: c.modified ?? c.published, retrieved: c.retrieved, verification: 'OFFICIAL', confidence: 'HIGH', route: `/vulns/${c.id}` });
  }
  for (const k of p.kev) if (!seen.has(k.id)) docs.push({ id: k.id, kind: 'kev', title: `${k.id} ${k.name}`, text: `${k.summary} ${k.vendor} ${k.product} ${k.cwes.join(' ')}`, url: k.url, source: 'CISA KEV', date: k.added, retrieved: k.retrieved, verification: 'OFFICIAL', confidence: 'HIGH', route: `/vulns/${k.id}` });
  for (const a of p.advisories) docs.push({ id: a.id, kind: 'advisory', title: `${a.id} ${a.title}`, text: `${a.summary} ${a.categories.join(' ')} ${a.cves.join(' ')}`, url: a.url, source: 'CERT-In', date: a.issued, retrieved: a.retrieved, verification: a.verification, confidence: a.confidence });
  for (const n of p.news) docs.push({ id: n.id, kind: 'news', title: n.title, text: `${n.excerpt} ${n.cves.join(' ')}`, url: n.url, source: n.publisher, date: n.published, retrieved: n.retrieved, verification: n.verification, confidence: n.confidence });
  for (const t of GLOSSARY) docs.push({ id: `term-${t.term}`, kind: 'term', title: t.term, text: `${(t.aka ?? []).join(' ')} ${t.def}`, url: t.see ?? GLOSSARY_SOURCE.url, source: 'CYBERWATCH glossary', date: null, retrieved: p.retrieved, verification: 'EDUCATIONAL', confidence: 'MEDIUM', route: `/learn?term=${encodeURIComponent(t.term)}` });
  for (const l of LESSONS) docs.push({ id: `lesson-${l.id}`, kind: 'lesson', title: l.title, text: `${l.summary} ${l.sections.map((s) => `${s.h} ${s.p.join(' ')}`).join(' ')} ${l.actions.join(' ')} ${l.keywords.join(' ')}`, url: l.sources[0]?.url ?? '', source: 'CYBERWATCH lesson', date: null, retrieved: p.retrieved, verification: 'EDUCATIONAL', confidence: 'MEDIUM', route: `/learn/${l.id}` });
  for (const w of p.cwe) docs.push({ id: w.id, kind: 'cwe', title: `${w.id} ${w.name}`, text: w.summary, url: `https://cwe.mitre.org/data/definitions/${w.id.replace('CWE-', '')}.html`, source: 'MITRE CWE', date: null, retrieved: p.retrieved, verification: 'OFFICIAL', confidence: 'HIGH' });
  return docs;
}

// ---------------------------------------------------------------------------------------------- the engine

const cveIds = (q: string): string[] => Array.from(new Set((q.match(CVE_RE) ?? []).map((s) => s.toUpperCase())));
const ciadId = (q: string): string | null => (q.match(/\bCIAD-\d{4}-\d{4}\b/i)?.[0] ?? null)?.toUpperCase() ?? null;

async function resolve(id: string, ctx: Ctx): Promise<{ cve: Cve | null; via: string }> {
  const snap = ctx.cves.get(id);
  if (ctx.fetchCve) {
    try {
      const live = await ctx.fetchCve(id);
      if (live) return { cve: { ...snap, ...live, kev: snap?.kev ?? live.kev, epss: live.epss ?? snap?.epss ?? null, nickname: snap?.nickname, why: snap?.why } as Cve, via: 'live lookup from NVD' };
    } catch { /* fall back to the snapshot below */ }
  }
  return snap ? { cve: snap, via: ctx.fetchCve ? 'offline snapshot (the live NVD lookup was not available)' : 'offline snapshot' } : { cve: null, via: 'not held' };
}

export async function ask(question: string, ctx: Ctx): Promise<Answer> {
  const q = question.trim();
  const b = new Builder();
  if (!q) return b.done('empty', q);

  if (isHarmful(q)) {
    b.p('I cannot help with that. CYBERWATCH is a defensive platform: it does not provide working exploits, malware, phishing kits, or help getting into systems or accounts that are not yours, whatever the reason.');
    b.p('I can help with the defensive side instead:');
    b.list(['How a class of flaw works, in concept, and what makes software vulnerable.', 'Whether a specific CVE is rated severe, whether it is being exploited, and which versions are affected.', 'How to detect, patch or mitigate it, and where the official advisory is.', 'How to report an attack or fraud: cybercrime.gov.in and the helpline 1930 in India.']);
    b.note('If you are authorised to test a system, use your own test environment and the vendor\'s official advisory and patch information.');
    b.how.push('Intent: refusal. The question matched a rule for requests to build or run an attack.', NO_GENERATIVE);
    return b.done('refusal', q, { refused: true });
  }

  const ids = cveIds(q);
  const lower = q.toLowerCase();

  // ----------------------------------------------------------------------- compare
  if (ids.length >= 2) {
    const [x, y] = ids.slice(0, 2);
    const [rx, ry] = await Promise.all([resolve(x, ctx), resolve(y, ctx)]);
    const miss = [rx.cve ? null : x, ry.cve ? null : y].filter(Boolean) as string[];
    if (miss.length) {
      b.p(`I could not retrieve ${miss.join(' and ')}, so I cannot compare them. Check the identifier, or open the detail page, which queries NVD live.`);
      b.how.push('Intent: compare two CVEs.', `Not found: ${miss.join(', ')}.`, NO_GENERATIVE);
      return b.done('not-found', q);
    }
    const A = rx.cve!, B = ry.cve!;
    const row = (label: string, f: (c: Cve) => string) => [label, f(A), f(B)];
    const sev = (c: Cve) => (c.cvss?.score != null ? `${c.cvss.score.toFixed(1)} (${severityOf(c).toLowerCase()})` : 'not scored');
    const ka = ctx.kev.find((k) => k.id === A.id), kb = ctx.kev.find((k) => k.id === B.id);
    const na = b.cite(nvdSrc(A)), nb = b.cite(nvdSrc(B));
    b.table(['', A.id, B.id], [
      row('CVSS score', sev), row('In CISA KEV (exploited)', (c) => (ctx.kev.some((k) => k.id === c.id) ? 'yes' : 'no')),
      row('Ransomware use', (c) => (ctx.kev.find((k) => k.id === c.id)?.ransomware ? 'known' : 'not reported')),
      row('EPSS (30-day)', (c) => (c.epss ? `${(c.epss.score * 100).toFixed(c.epss.score < 0.01 ? 2 : 1)}%` : 'not available')),
      row('Product', (c) => (c.affected[0] ? `${c.affected[0].vendor} ${c.affected[0].product}` : 'not listed')),
      row('Published', (c) => (c.published ? fmtDate(c.published) : 'not in data')), row('Weakness', (c) => c.cwes.join(', ') || 'none listed'),
    ]);
    const rank = (c: Cve) => (ctx.kev.some((k) => k.id === c.id) ? 1000 : 0) + (c.epss ? c.epss.score * 100 : 0) + (c.cvss?.score ?? 0) / 10;
    const reasons: string[] = [];
    const ak = !!ka, bk = !!kb;
    let lead: Cve | null = null;
    if (ak !== bk) { lead = ak ? A : B; reasons.push(`${lead.id} is on the CISA exploited list and the other is not`); }
    else if (A.epss && B.epss && Math.abs(A.epss.score - B.epss.score) > 0.02) { lead = A.epss.score > B.epss.score ? A : B; reasons.push(`${lead.id} has the higher EPSS exploitation estimate`); }
    else if (A.cvss?.score != null && B.cvss?.score != null && A.cvss.score !== B.cvss.score) { lead = A.cvss.score > B.cvss.score ? A : B; reasons.push(`${lead.id} has the higher CVSS score`); }
    void rank;
    if (lead) b.p(`On the data held, ${lead.id} looks the more urgent to fix, because ${reasons[0]}. ${na}${nb}`);
    else b.p(`On the data held, the two look similar in urgency. ${na}${nb}`);
    if (ka) b.cite(kevSrc(ka, ctx)); if (kb) b.cite(kevSrc(kb, ctx));
    b.note('This ordering follows a common rule of thumb: known exploitation first, then EPSS, then CVSS. It says nothing about whether you run the affected software, which matters most.');
    b.how.push('Intent: compare. Rule: two CVE identifiers in the question.', `Retrieved ${A.id} via ${rx.via} and ${B.id} via ${ry.via}.`, 'Urgency ordering uses fixed rules: KEV status, then the EPSS estimate if it differs by more than two percentage points, then CVSS.', NO_GENERATIVE);
    return b.done('compare', q);
  }

  // ----------------------------------------------------------------------- explain one CVE
  if (ids.length === 1) {
    const id = ids[0];
    const { cve: c, via } = await resolve(id, ctx);
    if (!c) {
      b.p(`I could not find ${id} in the data I hold, and a live NVD lookup did not return it. It may be mistyped, reserved but unpublished, or NVD may be unreachable right now.`);
      b.list([`Open /vulns/${id} to try NVD directly.`]);
      b.how.push('Intent: explain a CVE. Rule: one CVE identifier in the question.', `Lookup: ${via}.`, NO_GENERATIVE);
      return b.done('not-found', q);
    }
    const k = ctx.kev.find((x) => x.id === id);
    const n = b.cite(nvdSrc(c));
    const sev = severityOf(c);
    const nick = c.nickname ? ` (${c.nickname})` : '';
    const prod = c.affected.slice(0, 3).map((a) => `${a.vendor} ${a.product}`).join(', ');
    b.p(c.cvss?.score != null
      ? `${c.id}${nick} is rated ${c.cvss.score.toFixed(1)}, ${sev.toLowerCase()}, on CVSS ${c.cvss.version} by ${c.cvss.scoredBy}. ${BAND_TEXT[(sev as Band) in BAND_TEXT ? (sev as Band) : bandOf(c.cvss.score)]} ${n}`
      : `${c.id}${nick} has no CVSS score in the data I hold. NVD often takes days or weeks to analyse a new CVE. ${n}`);
    b.p(`What NVD says it is: ${clipText(c.description, 420)} ${n}`);
    if (prod) b.p(`Affected software listed: ${prod}${c.affected.length > 3 ? ` and ${c.affected.length - 3} more` : ''}. ${n}`);
    const ps = plainSummary(c.cvss?.vector);
    if (ps) b.p(`In plain terms: ${ps}`);
    if (k) {
      const kn = b.cite(kevSrc(k, ctx));
      b.p(`Is it being exploited? Yes. CISA added it to its Known Exploited Vulnerabilities list on ${fmtDate(k.added)}. Ransomware use is ${k.ransomware ? 'known' : 'not reported'}. ${kn}`);
    } else {
      const kn = b.cite({ title: 'CISA Known Exploited Vulnerabilities Catalog', url: ctx.kevUrl, source: 'CISA KEV', date: ctx.kevDate, retrieved: ctx.retrieved, verification: 'OFFICIAL', confidence: 'HIGH' });
      b.p(`Is it being exploited? It is not in CISA's catalogue as of ${fmtDate(ctx.kevDate)}. That is not proof that nobody is using it. ${kn}`);
    }
    if (c.epss) b.p(`EPSS, a modelled forecast, puts the chance of exploitation activity in the next 30 days at ${(c.epss.score * 100).toFixed(c.epss.score < 0.01 ? 2 : 1)}%.`);
    const guides = guideFor(c.cwes);
    if (guides.length) b.p(`The underlying weakness is ${guides.map((g) => g.class.toLowerCase()).join(' / ')}: ${guides[0].plain}.`);
    b.p('What to do about it:');
    const steps = [...genericSteps({ kev: !!k, ransomware: k?.ransomware, scored: c.cvss != null }), ...guides.flatMap((g) => g.users)];
    b.list(Array.from(new Set(steps)));
    const adv = c.references.filter((r) => r.tags.some((t) => ['Vendor Advisory', 'Patch', 'Mitigation'].includes(t))).slice(0, 2);
    for (const r of adv) b.cite({ title: `Vendor reference (${new URL(r.url).hostname})`, url: r.url, source: new URL(r.url).hostname, date: null, retrieved: c.retrieved, verification: 'REPORTED', confidence: 'MEDIUM' });
    if (adv.length) b.p(`The official fix details are in the vendor reference${adv.length > 1 ? 's' : ''} listed under Sources. Read ${adv.length > 1 ? 'them' : 'it'} before acting: the vendor\'s own text takes precedence over this summary.`);
    b.note(c.why ? `Why it is widely discussed (editorial note): ${c.why}` : 'This summary is built from the NVD record; the plain-language sentences are written by rules, so check the primary record for anything important.');
    b.how.push('Intent: explain a CVE. Rule: one CVE identifier in the question.', `Retrieved ${id} via ${via}; matched KEV: ${k ? 'yes' : 'no'}.`, 'Defensive steps come from a fixed editorial table keyed on the CVE\'s weakness class (CWE), plus generic patch-priority guidance.', NO_GENERATIVE);
    return b.done('explain-cve', q);
  }

  // ----------------------------------------------------------------------- advisory by id
  const cid = ciadId(q);
  if (cid) {
    const a = ctx.advisories.find((x) => x.id === cid);
    if (!a) {
      b.p(`${cid} is not among the ${ctx.advisories.length} CERT-In advisories I hold. The official list is on cert-in.org.in.`);
      b.how.push('Intent: summarise an advisory. Rule: a CERT-In identifier in the question.', 'Not found in the indexed set.', NO_GENERATIVE);
      return b.done('not-found', q);
    }
    summariseAdvisory(a, b);
    b.how.push('Intent: summarise an advisory. Rule: a CERT-In identifier in the question.', 'The summary is extractive: it repeats the excerpt stored from the advisory page and lists its headings.', NO_GENERATIVE);
    return b.done('advisory', q);
  }

  // ----------------------------------------------------------------------- KEV statistics
  if (/\b(kev|known exploited|exploited in the wild|actively exploited)\b/.test(lower) && /\b(how many|count|number|stat\w*|top|most|which vendors?|latest|recent|newest|added|list)\b/.test(lower)) {
    const n = b.cite({ title: 'CISA Known Exploited Vulnerabilities Catalog', url: ctx.kevUrl, source: 'CISA KEV', date: ctx.kevDate, retrieved: ctx.retrieved, verification: 'OFFICIAL', confidence: 'HIGH' });
    const latest = [...ctx.kev].sort((a, c) => c.added.localeCompare(a.added) || a.id.localeCompare(c.id)).slice(0, 5);
    b.p(`CISA's catalogue (release of ${fmtDate(ctx.kevDate)}) lists ${fmtInt(ctx.kev.length)} vulnerabilities known to be exploited. ${fmtInt(ctx.trends.kevRansomwareCount)} are flagged as used in ransomware campaigns. ${n}`);
    b.p('Most recently added:');
    b.list(latest.map((k) => `${k.id}: ${k.name} (${k.vendor} ${k.product}), added ${fmtDate(k.added)}`));
    b.p(`Vendors with the most entries: ${ctx.trends.kevTopVendors.slice(0, 5).map((v) => `${v.vendor} (${v.count})`).join(', ')}.`);
    b.note('The catalogue grew from a first list in November 2021, so counts reflect what CISA has chosen to add, not the total amount of exploitation.');
    b.how.push('Intent: KEV statistics. Rule: the question mentions the KEV list or exploitation together with a counting word.', 'Figures are computed directly from the CISA catalogue file held by this site.', NO_GENERATIVE);
    return b.done('kev-stats', q);
  }

  // ----------------------------------------------------------------------- define a term
  const m = lower.match(/^(?:what(?:'s| is| are)|define|meaning of|explain|tell me about|what does)\s+(?:an?\s+|the\s+)?(.+?)(?:\s+mean)?[?.!]*$/);
  const term = findTerm(m ? m[1] : lower);
  if (term) {
    const src = b.cite({ title: `${term.term}: CYBERWATCH glossary`, url: term.see ?? GLOSSARY_SOURCE.url, source: term.see ? 'CYBERWATCH glossary, with external reference' : 'CYBERWATCH glossary', date: null, retrieved: ctx.retrieved, verification: 'EDUCATIONAL', confidence: 'MEDIUM', route: `/learn?term=${encodeURIComponent(term.term)}` });
    b.p(`${term.term}${term.aka?.length ? ` (also: ${term.aka.slice(0, 3).join(', ')})` : ''}: ${term.def} ${src}`);
    if (term.example) b.p(`Example: ${term.example}`);
    const les = LESSONS.find((l) => l.keywords.some((k) => term.term.toLowerCase().includes(k) || lower.includes(k)));
    if (les) { const ln = b.cite({ title: `Lesson: ${les.title}`, url: les.sources[0]?.url ?? '', source: 'CYBERWATCH lesson', date: null, retrieved: ctx.retrieved, verification: 'EDUCATIONAL', confidence: 'MEDIUM', route: `/learn/${les.id}` }); b.p(`To go further, see the lesson "${les.title}". ${ln}`); }
    b.note('Definitions are written for CYBERWATCH in plain language. For the formal wording, see the NIST glossary.');
    b.how.push('Intent: define a term. Rule: the question matched an entry in the built-in glossary.', NO_GENERATIVE);
    return b.done('define', q);
  }

  // ----------------------------------------------------------------------- latest critical
  if (/\b(latest|newest|recent|new|today)\b/.test(lower) && /\b(critical|vulnerabilit|cve)/.test(lower) && !/\bnews\b/.test(lower)) {
    const top = [...ctx.cves.values()].filter((c) => c.cvss?.severity === 'CRITICAL' && c.published).sort((a, c) => (c.published ?? '').localeCompare(a.published ?? '') || c.id.localeCompare(a.id)).slice(0, 5);
    if (top.length) {
      const n = b.cite({ title: 'NVD snapshot: recent critical CVEs', url: 'https://nvd.nist.gov/vuln/search', source: 'NIST NVD', date: top[0].published, retrieved: top[0].retrieved, verification: 'OFFICIAL', confidence: 'HIGH', route: '/vulns?sev=CRITICAL' });
      b.p(`The newest critical vulnerabilities in the NVD snapshot held by this site ${n}:`);
      b.list(top.map((c) => `${c.id} (${c.cvss?.score?.toFixed(1)}), ${c.affected[0] ? `${c.affected[0].vendor} ${c.affected[0].product}, ` : ''}published ${fmtDate(c.published)}${ctx.kev.some((k) => k.id === c.id) ? ', exploited' : ''}`));
      b.note('This is the offline snapshot. The vulnerability explorer queries NVD live for anything newer.');
      b.how.push('Intent: latest critical vulnerabilities. Rule: "latest" with "critical" or "vulnerability".', 'Sorted by publication date from the snapshot file.', NO_GENERATIVE);
      return b.done('latest-critical', q);
    }
  }

  // ----------------------------------------------------------------------- defend / protect
  if (/\b(protect|defen[cs]e|prevent|mitigat|secure|safe|stop|avoid|recommend|harden|how (do|can|should) i)\b/.test(lower)) {
    const g = Object.values(GUIDES).find((x) => lower.includes(x.class.toLowerCase()));
    const hits = ctx.index.search(q, 3, (d) => d.kind === 'lesson');
    if (g || hits.length) {
      if (g) {
        b.p(`${g.class}: ${g.plain}.`);
        b.p('If you use software with this kind of flaw:'); b.list(g.users);
        b.p('If you build software:'); b.list(g.builders);
        b.cite({ title: 'CYBERWATCH defensive guidance by weakness class', url: 'https://cwe.mitre.org/', source: 'CYBERWATCH editorial, based on MITRE CWE and OWASP guidance', date: null, retrieved: ctx.retrieved, verification: 'EDITORIAL', confidence: 'MEDIUM', route: '/learn' });
      }
      for (const h of hits.slice(0, g ? 1 : 2)) {
        const l = LESSONS.find((x) => `lesson-${x.id}` === h.doc.id)!;
        const n = b.cite(docSrc(h.doc));
        b.p(`From the lesson "${l.title}": ${l.summary} ${n}`);
        b.list(l.actions);
      }
      b.how.push('Intent: defensive recommendations. Rule: the question asks how to protect, prevent or mitigate.', `Retrieved ${hits.length} lesson(s) by BM25 keyword ranking${g ? ' and one weakness-class guide' : ''}.`, NO_GENERATIVE);
      return b.done('defend', q);
    }
  }

  // ----------------------------------------------------------------------- advisories / news
  if (/\b(cert-?in|advisor(y|ies)|indian)\b/.test(lower)) {
    const rest = q.replace(/cert-?in|advisor(y|ies)|latest|recent|summari[sz]e|what|are|the|any/gi, ' ').trim();
    const hits = rest.length > 3 ? ctx.index.search(rest, 3, (d) => d.kind === 'advisory') : [];
    const pick = hits.length ? hits.map((h) => ctx.advisories.find((a) => a.id === h.doc.id)!) : [...ctx.advisories].sort((a, c) => c.issued.localeCompare(a.issued)).slice(0, 3);
    for (const a of pick.slice(0, 3)) { summariseAdvisory(a, b); }
    b.how.push('Intent: CERT-In advisories.', hits.length ? 'Ranked by BM25 over advisory titles and excerpts.' : 'No topic given, so the three most recent are shown.', 'The summary is extractive: it repeats the excerpt stored from each advisory page.', NO_GENERATIVE);
    return b.done('advisories', q);
  }
  if (/\b(news|headlines|stories|reported)\b/.test(lower)) {
    const topic = q.replace(/\b(news|headlines|stories|reported|latest|recent|about|on|the|any|security|cyber)\b/gi, ' ').trim();
    const hits = topic.length > 2 ? ctx.index.search(topic, 5, (d) => d.kind === 'news') : [...ctx.news].sort((a, c) => (c.published ?? '').localeCompare(a.published ?? '')).slice(0, 5).map((n) => ({ doc: { id: n.id, kind: 'news' as const, title: n.title, text: '', url: n.url, source: n.publisher, date: n.published, retrieved: n.retrieved, verification: n.verification, confidence: n.confidence }, score: 1 }));
    if (hits.length) {
      b.p('Matching stories. These are news reports, not confirmations by the affected organisation or an authority:');
      b.list(hits.map((h) => `${h.doc.title} (${h.doc.source}, ${fmtDate(h.doc.date)}) ${b.cite(docSrc(h.doc))}`));
      b.how.push('Intent: security news.', 'Ranked by BM25 over headlines and excerpts, or by date when no topic was given.', NO_GENERATIVE);
      return b.done('news', q);
    }
  }

  // ----------------------------------------------------------------------- generic retrieval
  const hits = ctx.index.search(q, 5);
  const strong = hits.filter((h) => h.score >= 3);
  if (!strong.length) {
    b.p('I could not find anything about that in the sources I hold. I would rather say so than guess.');
    b.p('You can try:');
    b.list(['A CVE identifier, such as CVE-2021-44228, for an explanation.', '"What is ransomware?" or another term from the glossary.', '"How do I protect against phishing?" for a defensive checklist.', '"Latest critical vulnerabilities" or "KEV statistics" for data summaries.']);
    b.how.push('Intent: general question. BM25 retrieval over CVEs, advisories, news, the glossary, lessons and weakness classes found no document above the relevance threshold.', NO_GENERATIVE);
    return b.done('not-found', q);
  }
  b.p('This is what the sources I hold say that is closest to your question. I am showing the records themselves rather than writing an answer I cannot back up:');
  b.list(strong.map((h) => `${h.doc.title}: ${clipText(h.doc.text, 190)} ${b.cite(docSrc(h.doc))}`));
  b.how.push('Intent: general question. Retrieval only: BM25 keyword ranking over CVEs, KEV entries, CERT-In advisories, news, the glossary, lessons and weakness classes.', `${strong.length} document(s) scored above the relevance threshold.`, NO_GENERATIVE);
  return b.done('search', q);
}

function summariseAdvisory(a: Advisory, b: Builder) {
  const n = b.cite({ title: `${a.id}: ${a.title}`, url: a.url, source: 'CERT-In', date: a.issued, retrieved: a.retrieved, verification: a.verification, confidence: a.confidence });
  b.p(`${a.id}, issued ${fmtDate(a.issued)}, severity ${a.severity ?? 'not stated'}: ${a.title}. ${n}`);
  if (a.summary) b.p(`Excerpt from the advisory: ${clipText(a.summary, 420)}`);
  if (a.categories.length) b.p(`Categories (assigned by CYBERWATCH from the text): ${a.categories.join(', ')}.`);
  if (a.cves.length) b.p(`CVEs named: ${a.cves.slice(0, 8).join(', ')}${a.cves.length > 8 ? ` and ${a.cves.length - 8} more` : ''}.`);
  if (a.sections.length) b.p(`The advisory has these sections: ${a.sections.slice(0, 8).join('; ')}.`);
  b.note('This is an excerpt, not the full advisory. The text on cert-in.org.in is the authority.');
}
