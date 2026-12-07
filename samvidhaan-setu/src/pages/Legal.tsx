import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useData } from '../lib/data';
import type { Judgment } from '../lib/types';
import { ArtLink, Badge, Loading, Notice, Page, Source } from '../components/ui';

type JData = { meta: { note: string }; judgments: Judgment[] };

export function JudgmentsPage() {
  const { data, error } = useData<JData>('judgments');
  const [q, setQ] = useState(''); const [art, setArt] = useState(''); const [subj, setSubj] = useState('');
  const subjects = useMemo(() => [...new Set((data?.judgments ?? []).flatMap((j) => j.subjects))].sort(), [data]);
  const rows = (data?.judgments ?? []).filter((j) => (!q || `${j.name} ${j.issue} ${j.holding}`.toLowerCase().includes(q.toLowerCase())) && (!art || j.articles.includes(art.toUpperCase())) && (!subj || j.subjects.includes(subj)));
  if (!data) return <Page title="Judgment Explorer"><Loading error={error} /></Page>;
  return (
    <Page title="Judgment Explorer" lead="A curated set of landmark Supreme Court decisions on constitutional questions. This is not a complete case-law database.">
      <Notice kind="warn">{data.meta.note}</Notice>
      <div className="row">
        <div><label htmlFor="jq">Search</label><input id="jq" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div><label htmlFor="ja">Article</label><input id="ja" value={art} onChange={(e) => setArt(e.target.value)} size={6} placeholder="21" /></div>
        <div><label htmlFor="js">Subject</label><select id="js" value={subj} onChange={(e) => setSubj(e.target.value)}><option value="">All</option>{subjects.map((s) => <option key={s}>{s}</option>)}</select></div>
      </div>
      <p className="muted">{rows.length} of {data.judgments.length} judgments</p>
      <div className="grid">{rows.map((j) => (<Link key={j.id} to={`/judgments/${j.id}`} className="card"><h3>{j.name}</h3><p className="muted">{j.date.slice(0, 4)}{j.bench ? ` · ${j.bench}` : ''}</p><p>{j.holding.split('. ')[0]}.</p><div>{j.subjects.map((s) => <Badge key={s}>{s}</Badge>)}</div></Link>))}</div>
    </Page>
  );
}

export function JudgmentPage() {
  const { id } = useParams();
  const { data, error } = useData<JData>('judgments');
  if (!data) return <Page title="Judgment"><Loading error={error} /></Page>;
  const j = data.judgments.find((x) => x.id === id);
  if (!j) return <Page title="Judgment not found"><Link to="/judgments">Back to the list</Link></Page>;
  const related = data.judgments.filter((x) => x.id !== j.id && x.articles.some((a) => j.articles.includes(a))).slice(0, 6);
  return (
    <Page title={j.name}>
      <p className="muted">{j.citation ?? 'Citation not recorded here: look it up on the Supreme Court website'} · Decided {j.date}{j.bench ? ` · ${j.bench}` : ''}</p>
      <Notice kind="warn">{data.meta.note}</Notice>
      <dl>
        <dt><b>Question before the Court</b></dt><dd>{j.issue}</dd>
        <dt><b>What the Court held</b></dt><dd>{j.holding}</dd>
        <dt><b>Outcome</b></dt><dd>{j.outcome}</dd>
        <dt><b>Why it matters</b></dt><dd>{j.significance}</dd>
        {j.later && <><dt><b>Later treatment</b></dt><dd>{j.later}</dd></>}
      </dl>
      <h3>Articles involved</h3><div className="pillrow">{j.articles.map((a) => <ArtLink key={a} no={a}>{a}</ArtLink>)}</div>
      {related.length > 0 && <><h3>Related cases</h3><ul className="plain">{related.map((r) => <li key={r.id}><Link to={`/judgments/${r.id}`}>{r.name}</Link> ({r.date.slice(0, 4)})</li>)}</ul></>}
      <Source>Supreme Court of India judgment (<a href="https://www.sci.gov.in" rel="noopener noreferrer">sci.gov.in</a>). Summary by Rudra Labs; not the judgment text.</Source>
    </Page>
  );
}

export function TimelinePage() {
  const { data, error } = useData<JData>('judgments');
  if (!data) return <Page title="Judgments Timeline"><Loading error={error} /></Page>;
  const byDecade = new Map<string, Judgment[]>();
  for (const j of data.judgments) { const d = Math.floor(Number(j.date.slice(0, 4)) / 10) * 10 + 's'; byDecade.set(d, [...(byDecade.get(d) ?? []), j]); }
  return (
    <Page title="Judgments Timeline" lead="How constitutional doctrine developed, decade by decade.">
      {[...byDecade.entries()].map(([d, js]) => (<section key={d}><h2>{d}</h2><ul className="plain">{js.map((j) => <li key={j.id}><b>{j.date}</b> · <Link to={`/judgments/${j.id}`}>{j.name}</Link> – {j.subjects.join(', ')}{j.later && <span className="muted"> · {j.later}</span>}</li>)}</ul></section>))}
    </Page>
  );
}

interface Act { id: string; name: string; year: number; area: string; summary: string; sections: { ref: string; note: string }[]; official: string; status: string }
export function ActsPage() {
  const { data, error } = useData<{ meta: { note: string }; items: Act[] }>('acts');
  if (!data) return <Page title="Act Explorer"><Loading error={error} /></Page>;
  return (
    <Page title="Act Explorer & Bare Act Reader" lead="Key Acts that affect everyday rights, with short summaries and links to the official text.">
      <Notice kind="warn">{data.meta.note} This site does not reproduce Act texts. The authoritative Bare Acts are on <a href="https://www.indiacode.nic.in" rel="noopener noreferrer">India Code</a>.</Notice>
      <div className="grid">{data.items.map((a) => (<div key={a.id} className="card"><Badge>{a.area}</Badge><Badge tone={a.status.startsWith('in force') ? 'good' : 'warn'}>{a.status}</Badge><h3>{a.name}</h3><p>{a.summary}</p>{a.sections.length > 0 && <ul>{a.sections.map((s) => <li key={s.ref}><b>{s.ref}</b>: {s.note}</li>)}</ul>}<p><a href={a.official} rel="noopener noreferrer">Official source ↗</a></p></div>))}</div>
    </Page>
  );
}
