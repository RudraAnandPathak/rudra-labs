import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { downloadCsv, useData } from '../lib/data';
import type { Constitution, Coverage, Judgment, Person } from '../lib/types';
import { ArtLink, Badge, Loading, Notice, Page } from '../components/ui';

type OH = { meta: { retrievedAt: string; dataClass: string; limitations: string[]; officialVerificationSources: { name: string; url: string }[]; sources: { name: string; url: string }[]; total: number }; coverage: Coverage[]; people: Person[] };

const alias = (j: string) => (j === 'National Capital Territory of Delhi' ? 'Delhi' : j);
const GRID: Record<string, [number, number]> = {
  'Jammu and Kashmir': [2, 0], 'Ladakh': [3, 0], 'Punjab': [2, 1], 'Himachal Pradesh': [3, 1], 'Uttarakhand': [4, 1], 'Sikkim': [7, 1], 'Arunachal Pradesh': [9, 1],
  'Chandigarh': [1, 2], 'Haryana': [2, 2], 'Delhi': [3, 2], 'Uttar Pradesh': [4, 2], 'Bihar': [6, 2], 'Assam': [8, 2], 'Nagaland': [9, 2],
  'Rajasthan': [1, 3], 'Madhya Pradesh': [3, 3], 'Jharkhand': [5, 3], 'West Bengal': [7, 3], 'Meghalaya': [8, 3], 'Manipur': [9, 3],
  'Gujarat': [1, 4], 'Chhattisgarh': [4, 4], 'Odisha': [5, 4], 'Tripura': [8, 4], 'Mizoram': [9, 4],
  'Dadra and Nagar Haveli and Daman and Diu': [0, 5], 'Maharashtra': [2, 5], 'Telangana': [3, 5], 'Andhra Pradesh': [4, 5], 'Goa': [1, 6], 'Karnataka': [2, 6], 'Puducherry': [4, 6],
  'Lakshadweep': [0, 7], 'Kerala': [2, 7], 'Tamil Nadu': [3, 7], 'Andaman and Nicobar Islands': [8, 7],
};
const SHORT: Record<string, string> = { 'Jammu and Kashmir': 'J&K', 'Himachal Pradesh': 'HP', 'Uttar Pradesh': 'UP', 'Madhya Pradesh': 'MP', 'West Bengal': 'WB', 'Arunachal Pradesh': 'AR', 'Andhra Pradesh': 'AP', 'Tamil Nadu': 'TN', 'Andaman and Nicobar Islands': 'A&N', 'Dadra and Nagar Haveli and Daman and Diu': 'DNHDD', 'Lakshadweep': 'LD', 'Chandigarh': 'CH', 'Puducherry': 'PY', 'Uttarakhand': 'UK', 'Chhattisgarh': 'CG', 'Maharashtra': 'MH', 'Karnataka': 'KA', 'Meghalaya': 'ML', 'Nagaland': 'NL', 'Rajasthan': 'RJ', 'Jharkhand': 'JH', 'Telangana': 'TG', 'Haryana': 'HR', 'Punjab': 'PB', 'Gujarat': 'GJ', 'Odisha': 'OD', 'Assam': 'AS', 'Bihar': 'BR', 'Delhi': 'DL', 'Goa': 'GA', 'Kerala': 'KL', 'Manipur': 'MN', 'Mizoram': 'MZ', 'Sikkim': 'SK', 'Tripura': 'TR', 'Ladakh': 'LA' };

const typeOf = (p: Person) => p.position.startsWith('Member of Parliament (Lok') ? 'Lok Sabha MP' : p.position.startsWith('Member of Parliament (Raj') ? 'Rajya Sabha MP' : p.position === 'Member of Legislative Assembly' ? 'MLA' : p.position.startsWith('Minister') || p.position.includes('Minister') && p.level === 'national' ? 'Union minister' : p.position;

const PAGE = 50;

export function JanpratinidhiPage() {
  const { data, error } = useData<OH>('officeholders');
  const [tab, setTab] = useState<'explore' | 'map' | 'coverage'>('explore');
  const [q, setQ] = useState(''); const [type, setType] = useState(''); const [state, setState] = useState(''); const [party, setParty] = useState(''); const [pg, setPg] = useState(0);
  const [sel, setSel] = useState<Person | null>(null);
  const people = useMemo(() => (data?.people ?? []).map((p) => ({ ...p, jurisdiction: alias(p.jurisdiction) })), [data]);
  const types = useMemo(() => [...new Set(people.map(typeOf))].sort(), [people]);
  const states = useMemo(() => [...new Set(people.map((p) => p.jurisdiction))].sort(), [people]);
  const parties = useMemo(() => [...new Set(people.map((p) => p.party).filter(Boolean) as string[])].sort(), [people]);
  const rows = useMemo(() => people.filter((p) => (!type || typeOf(p) === type) && (!state || p.jurisdiction === state) && (!party || p.party === party) && (!q || `${p.name} ${p.constituency ?? ''} ${p.position}`.toLowerCase().includes(q.toLowerCase()))), [people, q, type, state, party]);
  if (!data) return <Page title="Janpratinidhi"><Loading error={error} /></Page>;
  const view = rows.slice(pg * PAGE, pg * PAGE + PAGE);
  const reset = () => setPg(0);
  return (
    <Page title="Janpratinidhi" lead="Who holds public office: Members of Parliament, State legislators, ministers, Chief Ministers, Governors and key constitutional posts.">
      <Notice kind="warn"><b>Verification status: secondary source.</b> Records come from editor-maintained Wikipedia lists retrieved on {data.meta.retrievedAt} and are <b>not</b> verified against the Election Commission or Digital Sansad. Offices change through elections, resignations and by-elections. Check the official sources below before relying on a name. District, Block, Gram Panchayat and municipal office holders are not available here; use the official directories.</Notice>
      <div className="row noprint">{(['explore', 'map', 'coverage'] as const).map((t) => <button key={t} className={`btn sm ${tab === t ? '' : 'alt'}`} aria-pressed={tab === t} onClick={() => setTab(t)}>{{ explore: 'Search & filter', map: 'State map', coverage: 'Coverage & sources' }[t]}</button>)}</div>

      {tab === 'explore' && (<section>
        <div className="row">
          <div><label htmlFor="pq">Name or constituency</label><input id="pq" value={q} onChange={(e) => { setQ(e.target.value); reset(); }} /></div>
          <div><label htmlFor="pt">Office</label><select id="pt" value={type} onChange={(e) => { setType(e.target.value); reset(); }}><option value="">All</option>{types.map((t) => <option key={t}>{t}</option>)}</select></div>
          <div><label htmlFor="ps">State / UT</label><select id="ps" value={state} onChange={(e) => { setState(e.target.value); reset(); }}><option value="">All</option>{states.map((t) => <option key={t}>{t}</option>)}</select></div>
          <div><label htmlFor="pp">Party</label><select id="pp" value={party} onChange={(e) => { setParty(e.target.value); reset(); }}><option value="">All</option>{parties.map((t) => <option key={t}>{t}</option>)}</select></div>
          <button className="btn alt sm" onClick={() => downloadCsv('janpratinidhi-filtered.csv', rows.map((p) => ({ name: p.name, office: p.position, jurisdiction: p.jurisdiction, constituency: p.constituency ?? '', party: p.party ?? '', since: p.since ?? '', source: p.source.url, retrieved: p.retrievedAt, verification: 'secondary-unverified' })))}>Download CSV</button>
        </div>
        <p className="muted" role="status">{rows.length.toLocaleString()} records</p>
        <div className="tablewrap"><table><thead><tr><th>Name</th><th>Office</th><th>State / UT</th><th>Constituency</th><th>Party</th></tr></thead>
          <tbody>{view.map((p) => <tr key={p.id}><td><button className="pill" onClick={() => setSel(p)}>{p.name}</button></td><td>{p.position}</td><td>{p.jurisdiction}</td><td>{p.constituency ?? ''}</td><td>{p.party ?? ''}</td></tr>)}</tbody></table></div>
        <p className="noprint"><button className="btn alt sm" disabled={pg === 0} onClick={() => setPg(pg - 1)}>Previous</button> Page {pg + 1} of {Math.max(1, Math.ceil(rows.length / PAGE))} <button className="btn alt sm" disabled={(pg + 1) * PAGE >= rows.length} onClick={() => setPg(pg + 1)}>Next</button></p>
      </section>)}

      {tab === 'map' && <StateMap people={people} onPick={(p) => setSel(p)} onFilter={(s) => { setState(s); reset(); setTab('explore'); }} />}

      {tab === 'coverage' && (<section>
        <h2>Coverage</h2>
        <div className="tablewrap"><table><thead><tr><th>Scope</th><th>Status</th><th>Records</th><th>Expected</th><th>Note</th></tr></thead><tbody>{data.coverage.map((c) => <tr key={c.scope}><td>{c.scope}</td><td><Badge tone={c.status === 'listed' ? 'good' : 'warn'}>{c.status}</Badge></td><td>{c.count ?? ''}</td><td>{c.expected ?? ''}</td><td>{c.detail ?? ''}</td></tr>)}</tbody></table></div>
        <p className="muted">Counts above or below the sanctioned strength can reflect by-elections, vacancies or list timing. Lists outside 85-105% of sanctioned strength are withheld.</p>
        <h3>Known limitations</h3><ul>{data.meta.limitations.map((l) => <li key={l}>{l}</li>)}</ul>
        <h3>Where to verify</h3><ul>{data.meta.officialVerificationSources.map((s) => <li key={s.url}><a href={s.url} rel="noopener noreferrer">{s.name} ↗</a></li>)}</ul>
        <p>Data is refreshed by running <code>npm run update:officeholders</code>, which re-reads the source lists and rebuilds this dataset.</p>
      </section>)}

      {sel && <Profile p={sel} onClose={() => setSel(null)} />}
    </Page>
  );
}

function StateMap({ people, onPick, onFilter }: { people: Person[]; onPick: (p: Person) => void; onFilter: (s: string) => void }) {
  const [st, setSt] = useState('');
  const key = Object.keys(GRID);
  const cm = people.find((p) => p.position === 'Chief Minister' && p.jurisdiction === st);
  const gov = people.find((p) => (p.position === 'Governor' || p.position.startsWith('Lieutenant')) && p.jurisdiction === st);
  const dcm = people.filter((p) => p.position === 'Deputy Chief Minister' && p.jurisdiction === st);
  const mla = people.filter((p) => p.position === 'Member of Legislative Assembly' && p.jurisdiction === st).length;
  const ls = people.filter((p) => p.position.startsWith('Member of Parliament (Lok') && p.jurisdiction === st).length;
  return (
    <section>
      <p className="muted">A tile map: each tile is a State or Union Territory in roughly its position, not to scale. No boundary map is used.</p>
      <div className="tilegrid" role="group" aria-label="States and Union Territories">
        {Array.from({ length: 8 * 10 }, (_, i) => { const r = Math.floor(i / 10), c = i % 10; const s = key.find((k) => GRID[k][0] === c && GRID[k][1] === r); return s ? <button key={i} className={`tile ${st === s ? 'sel' : ''}`} style={{ aspectRatio: '1' }} aria-label={s} aria-pressed={st === s} onClick={() => setSt(s)}>{SHORT[s]}</button> : <span key={i} aria-hidden="true" />; })}
      </div>
      {st && <div className="card" style={{ marginTop: '1rem' }} aria-live="polite"><h2 style={{ marginTop: 0 }}>{st}</h2>
        <ul className="plain">
          <li><b>Chief Minister:</b> {cm ? <button className="pill" onClick={() => onPick(cm)}>{cm.name}</button> : 'none listed (Union Territory or not available)'}</li>
          {dcm.length > 0 && <li><b>Deputy Chief Minister:</b> {dcm.map((d) => <button key={d.id} className="pill" onClick={() => onPick(d)}>{d.name}</button>)}</li>}
          <li><b>Governor / Lt Governor:</b> {gov ? <button className="pill" onClick={() => onPick(gov)}>{gov.name}</button> : 'not listed'}</li>
          <li><b>Lok Sabha members:</b> {ls} · <b>Legislative Assembly members listed:</b> {mla || 'not available'}</li>
        </ul>
        <button className="btn sm" onClick={() => onFilter(st)}>See all office holders in {st}</button>
      </div>}
    </section>
  );
}

function Profile({ p, onClose }: { p: Person; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const report = `Report on Samvidhaan Setu record\nName: ${p.name}\nOffice: ${p.position}\nJurisdiction: ${p.jurisdiction}${p.constituency ? '\nConstituency: ' + p.constituency : ''}\nRecord id: ${p.id}\nSource: ${p.source.url}\nRetrieved: ${p.retrievedAt}\nWhat is wrong: \nOfficial source for the correction: `;
  return (
    <div className="card" role="dialog" aria-modal="false" aria-label={`Profile of ${p.name}`} style={{ marginTop: '1rem', borderColor: 'var(--saffron)' }}>
      <button className="btn alt sm noprint" style={{ float: 'right' }} onClick={onClose}>Close</button>
      <h2 style={{ marginTop: 0 }}>{p.name}</h2>
      <p><b>{p.position}</b>{p.constituency ? ` · ${p.constituency}` : ''} · {p.jurisdiction}{p.party ? ` · ${p.party}` : ''}{p.since ? ` · since ${p.since}` : ''}</p>
      <p><Badge tone="warn">secondary source, unverified</Badge> Retrieved {p.retrievedAt} from <a href={p.source.url} rel="noopener noreferrer">{p.source.name} ↗</a></p>
      <p className="muted">Check the current holder on the official site: <a href="https://sansad.in" rel="noopener noreferrer">sansad.in</a> (Parliament), <a href="https://eci.gov.in" rel="noopener noreferrer">eci.gov.in</a> (elections).</p>
      <details className="noprint"><summary>Report an error</summary><p className="muted">Corrections are reviewed by a person against an official source before any change is made. Submissions are never published automatically. Copy this text and send it to the project maintainers through the channel they publish.</p><textarea readOnly value={report} rows={8} /><button className="btn sm" onClick={() => { void navigator.clipboard?.writeText(report); setCopied(true); }}>{copied ? 'Copied' : 'Copy report'}</button></details>
    </div>
  );
}

export function GovernmentPage() {
  const inst = useData<{ items: { id: string; name: string; what: string; articles: string[]; url: string | null }[] }>('institutions');
  const oh = useData<OH>('officeholders');
  const top = (oh.data?.people ?? []).filter((p) => p.level === 'national' && ['constitutional', 'elected'].includes(p.kind) && /^(President|Vice-President|Prime Minister|Speaker|Chief Justice|Chief Election|Comptroller|Attorney|Cabinet Secretary|Deputy Chairman|Solicitor)/.test(p.position));
  return (
    <Page title="Know Your Government" lead="How the three branches and the federal structure fit together, and who holds the top posts.">
      <div className="grid">
        {[['Legislature', 'Parliament makes Union laws; State Legislatures make State laws. Lists of subjects are in the Seventh Schedule.', ['79', '245', '246']], ['Executive', 'The President is head of State; real power rests with the Council of Ministers headed by the Prime Minister. In States, the Governor and the Chief Minister’s Council.', ['52', '53', '74', '75', '153', '163']], ['Judiciary', 'Supreme Court, High Courts and subordinate courts. Courts can review laws against the Constitution.', ['124', '214', '226', '32']], ['Local government', 'Panchayats in rural areas and Municipalities in cities, with constitutional status since 1992.', ['243', '243Q']]].map(([t, d, a]) => (
          <div key={String(t)} className="card"><h3>{t as string}</h3><p>{d as string}</p><div className="pillrow">{(a as string[]).map((x) => <ArtLink key={x} no={x}>{x}</ArtLink>)}</div></div>))}
      </div>
      <h2>Top office holders</h2>
      {top.length ? <div className="tablewrap"><table><thead><tr><th>Office</th><th>Holder</th><th>Since</th></tr></thead><tbody>{top.map((p) => <tr key={p.id}><td>{p.position}</td><td>{p.name}</td><td>{p.since ?? ''}</td></tr>)}</tbody></table></div> : <Loading />}
      <p className="source">Secondary source, retrieved {oh.data?.meta.retrievedAt}. Verify on <a href="https://www.india.gov.in" rel="noopener noreferrer">india.gov.in</a>. <Link to="/janpratinidhi">More on Janpratinidhi</Link>.</p>
      <h2>Constitutional bodies and institutions</h2>
      {!inst.data ? <Loading error={inst.error} /> : <div className="grid">{inst.data.items.map((i) => <div key={i.id} className="card"><h3>{i.name}</h3><p>{i.what}</p><div className="pillrow">{i.articles.map((a) => <ArtLink key={a} no={a}>{a}</ArtLink>)}</div>{i.url && <p><a href={i.url} rel="noopener noreferrer">Official site ↗</a></p>}</div>)}</div>}
    </Page>
  );
}

function Bars({ items }: { items: [string, number][] }) {
  const max = Math.max(1, ...items.map((i) => i[1]));
  return <div className="bars">{items.map(([k, v]) => <div className="b" key={k}><span>{k}</span><span className="fill" style={{ width: `${(v / max) * 60}%`, minWidth: 2 }} role="img" aria-label={`${k}: ${v}`} /><span>{v}</span></div>)}</div>;
}

export function ObservatoryPage() {
  const oh = useData<OH>('officeholders'); const cons = useData<Constitution>('constitution'); const js = useData<{ judgments: Judgment[] }>('judgments');
  const parties = useMemo(() => { const m = new Map<string, number>(); for (const p of oh.data?.people ?? []) if (p.position.startsWith('Member of Parliament (Lok') && p.party) m.set(p.party, (m.get(p.party) ?? 0) + 1); return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10); }, [oh.data]);
  const mla = useMemo(() => { const m = new Map<string, number>(); for (const p of oh.data?.people ?? []) if (p.position === 'Member of Legislative Assembly') m.set(p.jurisdiction, (m.get(p.jurisdiction) ?? 0) + 1); return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12); }, [oh.data]);
  const decades = useMemo(() => { const m = new Map<string, number>(); for (const j of js.data?.judgments ?? []) { const d = Math.floor(Number(j.date.slice(0, 4)) / 10) * 10 + 's'; m.set(d, (m.get(d) ?? 0) + 1); } return [...m.entries()].sort(); }, [js.data]);
  const parts = useMemo(() => (cons.data?.parts ?? []).filter((p) => ['I', 'III', 'IV', 'V', 'VI', 'XI', 'XVIII'].includes(p.id)).map((p) => [`Part ${p.id}`, p.articles.length] as [string, number]), [cons.data]);
  if (!oh.data || !cons.data || !js.data) return <Page title="Civic Observatory"><Loading error={oh.error || cons.error || js.error} /></Page>;
  return (
    <Page title="Civic Observatory" lead="Simple counts drawn from the datasets on this site. They describe the data, not the state of the country.">
      <Notice kind="warn">Counts come from secondary-source lists retrieved {oh.data.meta.retrievedAt}. They are descriptive and unverified; party labels are as published in the source lists.</Notice>
      <div className="cols two">
        <div><h2>Lok Sabha members by party (top 10)</h2><Bars items={parties} /></div>
        <div><h2>Assembly members listed (top 12 States)</h2><Bars items={mla} /></div>
        <div><h2>Curated judgments by decade</h2><Bars items={decades} /></div>
        <div><h2>Articles per selected Part</h2><Bars items={parts} /></div>
      </div>
    </Page>
  );
}
