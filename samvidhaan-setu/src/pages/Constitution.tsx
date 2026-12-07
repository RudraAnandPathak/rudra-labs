import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { artSort, safeStore, useData } from '../lib/data';
import type { Constitution, Judgment } from '../lib/types';
import { ArtLink, Badge, Loading, Notice, Page, Source } from '../components/ui';

interface Expl { items: Record<string, { simple: string; example: string | null; related: string[] }> }

export function ConstitutionPage() {
  const { data, error } = useData<Constitution>('constitution');
  const [q, setQ] = useState('');
  const [openPart, setOpenPart] = useState<string | null>('III');
  const results = useMemo(() => {
    if (!data || q.trim().length < 2) return [];
    const s = q.trim().toLowerCase();
    return Object.values(data.articles).filter((a) => a.no.toLowerCase() === s || a.heading?.toLowerCase().includes(s) || a.text.toLowerCase().includes(s)).sort((a, b) => artSort(a.no, b.no)).slice(0, 40);
  }, [data, q]);
  if (!data) return <Page title="Constitution Explorer"><Loading error={error} /></Page>;
  return (
    <Page title="Constitution Explorer" lead="Parts, Articles and Schedules. Open any Article for the original text, a plain-language explanation, related provisions and judgments.">
      <Notice>{data.meta.asOf}</Notice>
      <div className="row"><div><label htmlFor="q">Search Articles (number, heading or words)</label><input id="q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. 21, equality, arrest" style={{ minWidth: 260 }} /></div></div>
      {q.trim().length >= 2 && (<section aria-live="polite"><h2>{results.length} result{results.length === 1 ? '' : 's'}</h2><ul className="plain">{results.map((a) => <li key={a.no}><ArtLink no={a.no} /> – {a.heading} {a.status !== 'in-force' && <Badge tone="warn">{a.status}</Badge>}</li>)}</ul></section>)}
      <h2>Parts</h2>
      {data.parts.map((p) => (
        <details key={p.id} open={openPart === p.id} onToggle={(e) => (e.currentTarget as HTMLDetailsElement).open && setOpenPart(p.id)} className="card" style={{ marginBottom: '.5rem' }}>
          <summary><b>Part {p.id}</b> – {p.title.toLowerCase().replace(/(^|\s)\S/g, (m) => m.toUpperCase())} <span className="muted">({p.articles.length})</span></summary>
          <div className="pillrow" style={{ marginTop: '.6rem' }}>{[...p.articles].sort(artSort).map((no) => <Link key={no} className="pill" to={`/constitution/article/${no}`} title={data.articles[no]?.heading}>{no}</Link>)}</div>
        </details>
      ))}
      <h2>Schedules</h2>
      {data.schedules.map((s) => (<details key={s.no} className="card" style={{ marginBottom: '.5rem' }}><summary><b>{s.title}</b> <span className="muted">{s.intro}</span></summary><div className="artext" style={{ marginTop: '.6rem', maxHeight: 360, overflow: 'auto', fontSize: '.95rem' }}>{s.text}</div></details>))}
      <Source><a href={data.meta.source.url} rel="noopener noreferrer">{data.meta.source.name}</a>. Data class: {data.meta.dataClass}. Check the official text on <a href="https://legislative.gov.in/constitution-of-india/" rel="noopener noreferrer">legislative.gov.in</a>.</Source>
    </Page>
  );
}

export function ArticlePage() {
  const { no = '' } = useParams();
  const { data, error } = useData<Constitution>('constitution');
  const ex = useData<Expl>('explanations');
  const js = useData<{ judgments: Judgment[] }>('judgments');
  useEffect(() => { const seen = new Set(safeStore.get<string[]>('seen-articles', [])); seen.add(no); safeStore.set('seen-articles', [...seen]); }, [no]);
  if (!data) return <Page title={`Article ${no}`}><Loading error={error} /></Page>;
  const a = data.articles[no.toUpperCase()] ?? data.articles[no];
  if (!a) return <Page title="Article not found"><p>There is no Article “{no}” in this dataset. It may be a wholly repealed Article (for example 232, 238 or 379-391) or not in this text. <Link to="/constitution">Back to the Explorer</Link></p></Page>;
  const e = ex.data?.items[a.no];
  const cases = js.data?.judgments.filter((j) => j.articles.includes(a.no)) ?? [];
  const part = data.parts.find((p) => p.id === a.part);
  const idx = part ? [...part.articles].sort(artSort) : [];
  const i = idx.indexOf(a.no);
  const refs = [...new Set([...(a.refs ?? []), ...(e?.related ?? [])])].filter((r) => data.articles[r] && r !== a.no);
  return (
    <Page title={`Article ${a.no}${a.heading ? ' – ' + a.heading : ''}`}>
      <p className="muted">Part {a.part}{part ? ` – ${part.title.toLowerCase().replace(/(^|\s)\S/g, (m) => m.toUpperCase())}` : ''}{a.subheading ? ` · ${a.subheading}` : ''} {a.status !== 'in-force' && <Badge tone="warn">{a.status}</Badge>}</p>
      {a.legalFlag && <Notice kind="warn"><b>Legal status: {a.legalFlag.status}.</b> {a.legalFlag.note}</Notice>}
      {a.postSnapshotNote && <Notice kind="warn">{a.postSnapshotNote}</Notice>}
      <div className="cols two">
        <section><h2>Original text</h2><div className="artext" lang="en">{a.text || '(No text: this Article was repealed or omitted.)'}</div>{a.note && <p className="source">Note: {a.note}</p>}</section>
        <section><h2>In plain language</h2>
          {e ? <div className="card"><p>{e.simple}</p>{e.example && <p><b>Example:</b> {e.example}</p>}<p className="source">Simplified explanation written by Rudra Labs. It is not part of the Constitution and may leave out detail.</p></div>
            : <div className="card"><p className="muted">A written explanation is not yet available for this Article. Read the original text, or use <Link to="/ask">Samvidhaan Says</Link>, which answers only from the sources.</p></div>}
          {refs.length > 0 && <><h3>Related provisions</h3><div className="pillrow">{refs.map((r) => <ArtLink key={r} no={r}>{r}</ArtLink>)}</div></>}
          {(a.citedBy ?? []).length > 0 && <><h3>Referred to by</h3><div className="pillrow">{a.citedBy.slice(0, 30).map((r) => <ArtLink key={r} no={r}>{r}</ArtLink>)}</div></>}
        </section>
      </div>
      <h2>Judgments that interpret this Article</h2>
      {cases.length ? <ul className="plain">{cases.map((j) => <li key={j.id}><Link to={`/judgments/${j.id}`}>{j.name}</Link> <span className="muted">({j.date.slice(0, 4)})</span> – {j.holding.split('. ')[0]}.</li>)}</ul> : <p className="muted">No curated judgment is linked to this Article. The curated set is not exhaustive.</p>}
      <p className="noprint">{i > 0 && <Link to={`/constitution/article/${idx[i - 1]}`}>← Article {idx[i - 1]}</Link>} {i >= 0 && i < idx.length - 1 && <Link to={`/constitution/article/${idx[i + 1]}`} style={{ float: 'right' }}>Article {idx[i + 1]} →</Link>}</p>
      <Source><a href={data.meta.source.url} rel="noopener noreferrer">{data.meta.source.name}</a> – verified-secondary text; compare with <a href="https://legislative.gov.in/constitution-of-india/" rel="noopener noreferrer">the official text</a>. See the data limitations on the <Link to="/about">About page</Link>.</Source>
    </Page>
  );
}

const GROUPS: [string, string, string][] = [['III', 'Fundamental Rights (Part III)', 'Enforceable in the Supreme Court (Article 32) and High Courts (Article 226).'], ['IV', 'Directive Principles (Part IV)', 'Guide the State in making policy. Not enforceable in court (Article 37).'], ['IVA', 'Fundamental Duties (Part IVA)', 'Article 51A lists duties of citizens.']];
export function RightsPage() {
  const { data, error } = useData<Constitution>('constitution');
  if (!data) return <Page title="Rights & duties"><Loading error={error} /></Page>;
  return (
    <Page title="Fundamental Rights, Directive Principles and Duties" lead="The three parts that set out what you can claim from the State, what the State should aim for, and what citizens owe.">
      {GROUPS.map(([id, title, note]) => {
        const part = data.parts.find((p) => p.id === id); if (!part) return null;
        const arts = [...part.articles].sort(artSort).map((n) => data.articles[n]).filter(Boolean);
        const sub = [...new Set(arts.map((a) => a.subheading ?? ''))];
        return (<section key={id}><h2>{title}</h2><p className="muted">{note}</p>
          {sub.map((s) => (<div key={s}>{s && <h3>{s}</h3>}<ul className="plain">{arts.filter((a) => (a.subheading ?? '') === s).map((a) => <li key={a.no}><ArtLink no={a.no} /> – {a.heading} {a.status !== 'in-force' && <Badge tone="warn">{a.status}</Badge>}</li>)}</ul></div>))}
        </section>);
      })}
    </Page>
  );
}
