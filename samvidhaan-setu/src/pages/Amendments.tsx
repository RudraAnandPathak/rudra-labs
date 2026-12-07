import { useMemo, useState } from 'react';
import { useData } from '../lib/data';
import type { Amendment } from '../lib/types';
import { Badge, Loading, Notice, Page, Source } from '../components/ui';
import { Link } from 'react-router-dom';

export function AmendmentsPage() {
  const { data, error } = useData<{ meta: { note: string; limitations?: string[] }; amendments: Amendment[] }>('amendments');
  const [q, setQ] = useState('');
  const rows = useMemo(() => (data?.amendments ?? []).filter((a) => !q || `${a.number} ${a.objectives} ${a.provisionsAffected} ${a.officialTitle ?? ''}`.toLowerCase().includes(q.toLowerCase())), [data, q]);
  if (!data) return <Page title="Amendment Tracker"><Loading error={error} /></Page>;
  return (
    <Page title="Amendment Tracker" lead="All 106 enacted Constitution Amendments, with the provisions they changed. Pending Bills are on the Law Changes page.">
      <Notice kind="warn">No amendment beyond the 106th has been enacted as of the data date. The 129th and 130th Amendment Bills are pending and the 131st was defeated. See <Link to="/law-changes">Law Changes</Link>.</Notice>
      <div className="row"><div><label htmlFor="aq">Filter</label><input id="aq" value={q} onChange={(e) => setQ(e.target.value)} placeholder="article number, topic…" /></div></div>
      <div className="tablewrap"><table><thead><tr><th>No.</th><th>Title</th><th>In force</th><th>Provisions affected</th><th>Objective</th></tr></thead>
        <tbody>{rows.map((a) => (<tr key={a.number}><td>{a.number}</td><td>{a.titleVerified ? a.officialTitle : `Constitution (${a.number}th) Amendment`}{!a.titleVerified && <><br /><Badge>year not verified</Badge></>}</td><td>{a.enforcedSince}</td><td>{a.provisionsAffected}</td><td>{a.objectives}{a.note && <p className="source">{a.note}</p>}</td></tr>))}</tbody></table></div>
      <Source>Wikipedia, “List of amendments of the Constitution of India” (CC BY-SA), retrieved {data.meta.note ? '' : ''}at build time. Secondary source: check the Gazette for the official Act. Titles carry an Act year only where it could be resolved from the source.</Source>
    </Page>
  );
}

interface Change { id: string; type: string; title: string; status: string; detail: string; source: string; url: string }
export function LawChangesPage() {
  const { data, error } = useData<{ asOf: string; note: string; items: Change[] }>('law-changes');
  if (!data) return <Page title="Law Change Monitor"><Loading error={error} /></Page>;
  return (
    <Page title="Law Change Monitor" lead="Recent and pending changes to constitutional and criminal law, with their status and sources.">
      <Notice kind="warn">Checked on {data.asOf}. {data.note} This list is curated by hand and is not a live feed.</Notice>
      <div className="grid">{data.items.map((c) => (<div key={c.id} className="card"><Badge>{c.type}</Badge><Badge tone={c.status === 'pending' ? 'warn' : 'good'}>{c.status}</Badge><h3>{c.title}</h3><p>{c.detail}</p><p className="source">Source: <a href={c.url} rel="noopener noreferrer">{c.source}</a></p></div>))}</div>
    </Page>
  );
}
