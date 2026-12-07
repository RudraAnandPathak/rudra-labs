import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { artSort, downloadCsv, safeStore, useData } from '../lib/data';
import { emptyStats, pick, record, type Q, type QuizStats } from '../lib/quiz';
import type { Constitution, Judgment, Person } from '../lib/types';
import { ArtLink, Loading, Notice, Page } from '../components/ui';

const KEY = 'quiz-stats';

export function QuizPage() {
  const { data, error } = useData<{ questions: Q[] }>('quiz');
  const cons = useData<Constitution>('constitution');
  const [round, setRound] = useState<Q[] | null>(null);
  const [i, setI] = useState(0); const [chosen, setChosen] = useState<number | null>(null);
  const [answers, setAnswers] = useState<{ q: Q; chosen: number }[]>([]);
  const [stats, setStats] = useState<QuizStats>(() => safeStore.get(KEY, emptyStats()));
  if (!data) return <Page title="Quiz Arena"><Loading error={error} /></Page>;
  const start = () => { setRound(pick(data.questions, 10)); setI(0); setChosen(null); setAnswers([]); };
  const done = round && i >= round.length;
  const q = round && !done ? round[i] : null;
  function next() {
    if (!q || chosen === null) return;
    const a = [...answers, { q, chosen }]; setAnswers(a);
    if (i + 1 >= round!.length) { const s = record(stats, a); setStats(s); safeStore.set(KEY, s); }
    setI(i + 1); setChosen(null);
  }
  const refLink = (r: string) => (cons.data?.articles[r] ? <ArtLink no={r} /> : r.match(/^[a-z-]+$/) ? <Link to={`/judgments/${r}`}>related judgment</Link> : null);
  return (
    <Page title="Quiz Arena" lead="Ten questions per round, drawn from the Constitution and landmark cases. Your scores are stored only in this browser.">
      {!round && <div><button className="btn" onClick={start}>Start a round</button>{stats.played > 0 && <p className="muted">Rounds played: {stats.played} · Best score: {stats.best}% · Last: {stats.lastScore}/{stats.lastOf}</p>}<p className="muted">{data.questions.length} questions available. Some are generated from article headings and are labelled.</p></div>}
      {q && (<section aria-live="polite"><p className="muted">Question {i + 1} of {round!.length}{q.generated ? ' · generated from article headings' : ''} · {q.category}</p><h2 style={{ marginTop: 0 }}>{q.q}</h2>
        {q.options.map((o, n) => <button key={n} className={`opt ${chosen !== null ? (n === q.answer ? 'right' : n === chosen ? 'wrong' : '') : ''}`} disabled={chosen !== null} onClick={() => setChosen(n)}>{o}</button>)}
        {chosen !== null && <p>{chosen === q.answer ? 'Correct.' : `Not quite. The answer is: ${q.options[q.answer]}.`} {refLink(q.ref)}</p>}
        <button className="btn" disabled={chosen === null} onClick={next}>{i + 1 >= round!.length ? 'Finish' : 'Next'}</button></section>)}
      {done && (<section><h2>Round complete</h2><p><b>{answers.filter((a) => a.chosen === a.q.answer).length} / {answers.length}</b> correct.</p>
        <ul>{answers.filter((a) => a.chosen !== a.q.answer).map((a) => <li key={a.q.id}>{a.q.q} <b>{a.q.options[a.q.answer]}</b> {refLink(a.q.ref)}</li>)}</ul>
        <button className="btn" onClick={start}>Another round</button> <button className="btn alt" onClick={() => setRound(null)}>Finish</button></section>)}
      <p className="noprint"><button className="btn alt sm" onClick={() => { safeStore.set(KEY, emptyStats()); setStats(emptyStats()); }}>Clear my quiz history</button></p>
    </Page>
  );
}

export function SummaryPage() {
  const cons = useData<Constitution>('constitution');
  const stats = safeStore.get<QuizStats>(KEY, emptyStats());
  const seen = safeStore.get<string[]>('seen-articles', []);
  const rights = useMemo(() => (cons.data ? cons.data.parts.find((p) => p.id === 'III')?.articles ?? [] : []), [cons.data]);
  const unseen = rights.filter((a) => !seen.includes(a)).sort(artSort).slice(0, 10);
  const cats = Object.entries(stats.byCategory).map(([c, v]) => [c, Math.round((v.right / v.total) * 100), v.total] as [string, number, number]).sort((a, b) => a[1] - b[1]);
  return (
    <Page title="My Learning Summary" lead="Built from what you have opened and answered on this device. Nothing is sent to any server.">
      <div className="grid"><div className="card"><h3>Articles opened</h3><p style={{ fontSize: '2rem', margin: 0 }}>{seen.length}</p></div><div className="card"><h3>Quiz rounds</h3><p style={{ fontSize: '2rem', margin: 0 }}>{stats.played}</p><p className="muted">Best {stats.best}%</p></div></div>
      <h2>Suggested next steps</h2>
      {unseen.length ? <><p>Fundamental Rights Articles you have not opened yet:</p><div className="pillrow">{unseen.map((a) => <ArtLink key={a} no={a}>{a}</ArtLink>)}</div></> : <p>You have opened every Fundamental Rights Article. Try the <Link to="/judgments">judgments</Link>.</p>}
      {cats.length > 0 && <><h3>Quiz accuracy by topic (weakest first)</h3><ul>{cats.map(([c, p, t]) => <li key={c}>{c}: {p}% of {t}</li>)}</ul></>}
      <p><button className="btn alt sm noprint" onClick={() => window.print()}>Print or save as PDF</button></p>
    </Page>
  );
}

type Kind = 'part' | 'judgments' | 'office';
export function ReportPage() {
  const cons = useData<Constitution>('constitution'); const js = useData<{ judgments: Judgment[] }>('judgments'); const oh = useData<{ meta: { retrievedAt: string }; people: Person[] }>('officeholders');
  const [kind, setKind] = useState<Kind>('part'); const [part, setPart] = useState('III'); const [art, setArt] = useState('21'); const [state, setState] = useState('Kerala');
  const states = useMemo(() => [...new Set((oh.data?.people ?? []).filter((p) => p.level === 'state').map((p) => p.jurisdiction))].sort(), [oh.data]);
  if (!cons.data || !js.data) return <Page title="Report Generator"><Loading error={cons.error || js.error} /></Page>;
  const today = new Date().toISOString().slice(0, 10);
  let title = '', cols: string[] = [], rows: Record<string, string>[] = [], source = '', method = '';
  if (kind === 'part') {
    const p = cons.data.parts.find((x) => x.id === part);
    title = `Articles of Part ${part}`; cols = ['Article', 'Heading', 'Status']; rows = (p?.articles ?? []).sort(artSort).map((n) => ({ Article: n, Heading: cons.data!.articles[n]?.heading ?? '', Status: cons.data!.articles[n]?.status ?? '' }));
    source = `${cons.data.meta.source.name}, ${cons.data.meta.source.url}`; method = 'Article list taken from the parsed Constitution text (to the 104th Amendment). Headings as in the source.';
  } else if (kind === 'judgments') {
    title = `Curated judgments involving Article ${art}`; cols = ['Case', 'Date', 'Citation', 'Holding']; rows = js.data.judgments.filter((j) => j.articles.includes(art.toUpperCase())).map((j) => ({ Case: j.name, Date: j.date, Citation: j.citation ?? 'not recorded', Holding: j.holding }));
    source = 'Supreme Court of India judgments (https://www.sci.gov.in); summaries by Rudra Labs'; method = 'Cases were selected by hand and linked to Articles by the editors. The list is not exhaustive and summaries are not the judgment text.';
  } else {
    title = `Office holders in ${state}`; cols = ['Name', 'Office', 'Constituency', 'Party', 'Retrieved']; rows = (oh.data?.people ?? []).filter((p) => p.jurisdiction === state || (state === 'Delhi' && p.jurisdiction === 'National Capital Territory of Delhi')).map((p) => ({ Name: p.name, Office: p.position, Constituency: p.constituency ?? '', Party: p.party ?? '', Retrieved: p.retrievedAt }));
    source = 'Wikipedia lists of office holders (CC BY-SA), retrieved ' + (oh.data?.meta.retrievedAt ?? ''); method = 'Records parsed from public lists. Not verified against the Election Commission or Digital Sansad. Lists outside 85-105% of sanctioned strength are withheld.';
  }
  return (
    <Page title="Report Generator" lead="Make a printable report or CSV with its sources, date and method.">
      <div className="row noprint">
        <div><label htmlFor="rk">Report</label><select id="rk" value={kind} onChange={(e) => setKind(e.target.value as Kind)}><option value="part">Articles in a Part</option><option value="judgments">Judgments by Article</option><option value="office">Office holders by State</option></select></div>
        {kind === 'part' && <div><label htmlFor="rp">Part</label><select id="rp" value={part} onChange={(e) => setPart(e.target.value)}>{cons.data.parts.map((p) => <option key={p.id}>{p.id}</option>)}</select></div>}
        {kind === 'judgments' && <div><label htmlFor="ra">Article</label><input id="ra" value={art} onChange={(e) => setArt(e.target.value)} size={5} /></div>}
        {kind === 'office' && <div><label htmlFor="rs">State / UT</label><select id="rs" value={state} onChange={(e) => setState(e.target.value)}>{states.map((s) => <option key={s}>{s}</option>)}</select></div>}
        <button className="btn sm" onClick={() => window.print()}>Print / save as PDF</button>
        <button className="btn alt sm" disabled={!rows.length} onClick={() => downloadCsv(`${title.replace(/\W+/g, '-').toLowerCase()}.csv`, rows)}>Download CSV</button>
      </div>
      <article><h2>{title}</h2><p className="muted">Generated {today} by Samvidhaan Setu (Rudra Labs). {rows.length} records.</p>
        {kind === 'office' && !oh.data ? <Loading /> : <div className="tablewrap"><table><thead><tr>{cols.map((c) => <th key={c}>{c}</th>)}</tr></thead><tbody>{rows.map((r, i) => <tr key={i}>{cols.map((c) => <td key={c}>{r[c]}</td>)}</tr>)}</tbody></table></div>}
        {!rows.length && <p>No records for this selection.</p>}
        <h3>Sources</h3><p>{source}</p><h3>Method and limits</h3><p>{method}</p><Notice kind="warn">General information only, not legal advice. Verify against official sources before relying on this report.</Notice></article>
    </Page>
  );
}
