import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useData } from '../lib/data';
import { draftRti } from '../lib/rti';
import { ArtLink, Badge, Loading, NOT_LEGAL_ADVICE, Notice, Page } from '../components/ui';
import type { Judgment } from '../lib/types';

interface Topic { id: string; title: string; summary: string; meaning: string; legal: { ref?: string; case?: string; note: string }[]; steps: string[]; where: string; evidence: string; caution: string }
type JD = { judgments: Judgment[] };

function LegalRefs({ legal, cases }: { legal: Topic['legal']; cases: Judgment[] }) {
  return (<ul>{legal.map((l, i) => { const j = l.case ? cases.find((c) => c.id === l.case) : null; const m = l.ref ? /^Articles?\s+(\d+[A-Z]*)/.exec(l.ref) : null; return (<li key={i}><b>{j ? <Link to={`/judgments/${j.id}`}>{j.name}</Link> : m ? <ArtLink no={m[1]}>{l.ref}</ArtLink> : l.ref}</b>: {l.note}</li>); })}</ul>);
}

export function KnowRightsPage() {
  const { data, error } = useData<{ topics: Topic[] }>('rights');
  const js = useData<JD>('judgments');
  const [open, setOpen] = useState<string | null>(null);
  if (!data) return <Page title="Know Your Rights"><Loading error={error} /></Page>;
  const t = data.topics.find((x) => x.id === open);
  return (
    <Page title="Know Your Rights" lead="Practical guides to common situations, linked to the law and cases behind them.">
      <Notice kind="warn">{NOT_LEGAL_ADVICE}</Notice>
      {!t ? <div className="grid">{data.topics.map((x) => <button key={x.id} className="card" style={{ textAlign: 'left', cursor: 'pointer', font: 'inherit' }} onClick={() => setOpen(x.id)}><h3>{x.title}</h3><p className="muted">{x.summary}</p></button>)}</div> : (
        <article>
          <button className="btn alt sm noprint" onClick={() => setOpen(null)}>← All topics</button>
          <h2>{t.title}</h2><p>{t.meaning}</p>
          <h3>Legal basis</h3><LegalRefs legal={t.legal} cases={js.data?.judgments ?? []} />
          <h3>What you can do</h3><ol>{t.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
          <h3>Where to go</h3><p>{t.where}</p>
          <h3>Keep as evidence</h3><p>{t.evidence}</p>
          <Notice kind="warn"><b>Caution:</b> {t.caution}</Notice>
          <p className="muted">Need a lawyer you cannot afford? See <Link to="/legal-aid">free legal aid</Link>.</p>
        </article>)}
    </Page>
  );
}

interface Scenario { id: string; title: string; facts: string; questions: string[]; analysis: string[]; cases: string[]; articles: string[] }
export function CaseLabPage() {
  const { data, error } = useData<{ items: Scenario[] }>('scenarios');
  const js = useData<JD>('judgments');
  const [show, setShow] = useState<Record<string, boolean>>({});
  if (!data) return <Page title="Case Study Lab"><Loading error={error} /></Page>;
  return (
    <Page title="Case Study Lab" lead="Short scenarios to think through before you reveal how the law applies.">
      <Notice>Educational scenarios, not advice on a real case.</Notice>
      {data.items.map((s) => (<section key={s.id} className="card" style={{ marginBottom: '1rem' }}>
        <h2 style={{ marginTop: 0 }}>{s.title}</h2><p>{s.facts}</p><ul>{s.questions.map((q) => <li key={q}>{q}</li>)}</ul>
        <button className="btn sm" aria-expanded={!!show[s.id]} onClick={() => setShow({ ...show, [s.id]: !show[s.id] })}>{show[s.id] ? 'Hide analysis' : 'Reveal analysis'}</button>
        {show[s.id] && <div><ul>{s.analysis.map((a) => <li key={a}>{a}</li>)}</ul>
          <div className="pillrow">{s.articles.map((a) => <ArtLink key={a} no={a} />)}{s.cases.map((c) => { const j = js.data?.judgments.find((x) => x.id === c); return j ? <Link key={c} className="pill" to={`/judgments/${c}`}>{j.name}</Link> : null; })}</div></div>}
      </section>))}
    </Page>
  );
}

export function LegalAidPage() {
  return (
    <Page title="Legal Aid Finder" lead="How to get a lawyer if you cannot afford one.">
      <Notice kind="warn">Eligibility rules and income limits differ by State and change over time. Confirm with your legal services authority.</Notice>
      <h2>Who can get free legal services</h2>
      <p>Under Section 12 of the Legal Services Authorities Act, 1987, categories include members of Scheduled Castes and Scheduled Tribes, victims of trafficking or forced labour, women and children, persons with disabilities, victims of mass disasters or violence, industrial workmen, persons in custody, and people whose income is below the limit set by the State.</p>
      <h2>How to apply</h2>
      <ol><li>Go to the <b>District Legal Services Authority (DLSA)</b>, usually in the district court complex, or the Taluk Legal Services Committee or High Court Legal Services Committee.</li><li>Call the NALSA helpline <b>15100</b> for guidance.</li><li>Carry identity proof and papers about your case. Ask for a panel lawyer.</li><li>Persons in custody have a right to consult a lawyer from the time of arrest (Article 22(1)).</li></ol>
      <h2>Official sources</h2>
      <ul><li><a href="https://nalsa.gov.in" rel="noopener noreferrer">National Legal Services Authority (nalsa.gov.in)</a></li><li><Link to="/know-your-rights">Know your rights</Link></li></ul>
      <p className="source">Based on the Legal Services Authorities Act, 1987 and NALSA public information. A directory of every DLSA is not included; use the official site to find your district.</p>
    </Page>
  );
}

interface Svc { id: string; name: string; for: string; how: string; url: string | null; verifiedNote: string }
export function ServicesPage() {
  const { data, error } = useData<{ meta: { note: string }; items: Svc[] }>('services');
  if (!data) return <Page title="Government Services Navigator"><Loading error={error} /></Page>;
  return (
    <Page title="Government Services Navigator" lead="Official portals and helplines for common needs.">
      <Notice>{data.meta.note} Never share OTPs or passwords with anyone claiming to help.</Notice>
      <div className="grid">{data.items.map((s) => (<div key={s.id} className="card"><h3>{s.name}</h3><p className="muted">{s.for}</p><p>{s.how}</p>{s.url && <p><a href={s.url} rel="noopener noreferrer">{s.url.replace('https://', '')} ↗</a></p>}<p className="source">{s.verifiedNote}</p></div>))}</div>
    </Page>
  );
}

export function RtiPage() {
  const [f, setF] = useState({ applicant: '', address: '', authority: '', pioAddress: '', subject: '', items: '', period: '', place: '', bpl: false });
  const set = (k: keyof typeof f, v: string | boolean) => setF({ ...f, [k]: v });
  const today = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
  const text = draftRti(f, today);
  return (
    <Page title="RTI Assistant" lead="Prepare a Right to Information application. The draft is made in your browser; nothing is sent or stored.">
      <Notice kind="warn">This tool only writes a draft. You must print or post it yourself or file it on the official portal (<a href="https://rtionline.gov.in" rel="noopener noreferrer">rtionline.gov.in</a> for Central authorities). Fees and format differ between Central and State authorities.</Notice>
      <div className="cols two">
        <form onSubmit={(e) => e.preventDefault()}>
          {([['authority', 'Public authority (department / office)'], ['pioAddress', 'PIO address (if known)'], ['subject', 'Subject in a few words'], ['period', 'Period (e.g. April 2024 to March 2025)'], ['applicant', 'Your name'], ['address', 'Your address'], ['place', 'Place']] as [keyof typeof f, string][]).map(([k, l]) => (<div key={k} style={{ marginBottom: '.5rem' }}><label htmlFor={k}>{l}</label><input id={k} style={{ width: '100%' }} value={String(f[k])} onChange={(e) => set(k, e.target.value)} /></div>))}
          <label htmlFor="items">Information wanted (one point per line)</label><textarea id="items" value={f.items} onChange={(e) => set('items', e.target.value)} />
          <label style={{ fontWeight: 400, marginTop: '.5rem' }}><input type="checkbox" checked={f.bpl} onChange={(e) => set('bpl', e.target.checked)} /> I am below the poverty line (fee exemption)</label>
        </form>
        <div><h2 style={{ marginTop: 0 }}>Draft</h2><pre className="artext" style={{ fontFamily: 'inherit' }}>{text}</pre>
          <p className="noprint"><button className="btn sm" onClick={() => void navigator.clipboard?.writeText(text)}>Copy</button> <button className="btn alt sm" onClick={() => window.print()}>Print</button></p></div>
      </div>
      <h2>What happens next</h2>
      <ul><li>The authority should reply within <b>30 days</b> (48 hours if the matter concerns life or liberty) – Section 7(1).</li><li>If you get no reply or an unsatisfactory one, file a <b>first appeal</b> with the First Appellate Authority, generally within 30 days – Section 19(1).</li><li>A <b>second appeal</b> lies to the Information Commission – Section 19(3).</li></ul>
      <p className="source">Based on the Right to Information Act, 2005. Check the current rules for your authority.</p>
    </Page>
  );
}
