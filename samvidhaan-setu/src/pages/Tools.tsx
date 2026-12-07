import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useData } from '../lib/data';
import { analyse, annotate, type Analysis, type GlossaryTerm } from '../lib/explain';
import { ArtLink, Loading, Notice, Page } from '../components/ui';

type G = { terms: GlossaryTerm[] };

export function DictionaryPage() {
  const { data, error } = useData<G>('glossary');
  const [q, setQ] = useState(''); const [cat, setCat] = useState(''); const [text, setText] = useState('');
  const cats = useMemo(() => [...new Set((data?.terms ?? []).map((t) => t.category))].sort(), [data]);
  if (!data) return <Page title="Legal Dictionary"><Loading error={error} /></Page>;
  const rows = data.terms.filter((t) => (!q || (t.term + t.plain).toLowerCase().includes(q.toLowerCase())) && (!cat || t.category === cat)).sort((a, b) => a.term.localeCompare(b.term));
  const segs = text ? annotate(text, data.terms) : [];
  return (
    <Page title="Legal Dictionary & Term Translator" lead="Plain meanings for common legal terms, and a tool that marks them in text you paste.">
      <h2>Term Translator</h2>
      <label htmlFor="tt">Paste text (stays in your browser)</label>
      <textarea id="tt" value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste a paragraph from a notice, order or article…" />
      {segs.length > 0 && <div className="card" style={{ marginTop: '.6rem' }}><p>{segs.map((s, i) => s.plain ? <mark key={i} title={s.plain} style={{ background: '#fbeedd', cursor: 'help' }}>{s.text}</mark> : <span key={i}>{s.text}</span>)}</p><p className="muted">Hover or focus a highlighted term for its meaning. Terms found: {[...new Set(segs.filter((s) => s.plain).map((s) => s.text.toLowerCase()))].join(', ') || 'none'}.</p></div>}
      <h2>Dictionary</h2>
      <div className="row"><div><label htmlFor="dq">Search</label><input id="dq" value={q} onChange={(e) => setQ(e.target.value)} /></div><div><label htmlFor="dc">Category</label><select id="dc" value={cat} onChange={(e) => setCat(e.target.value)}><option value="">All</option>{cats.map((c) => <option key={c}>{c}</option>)}</select></div></div>
      <dl>{rows.map((t) => <div key={t.term}><dt><b>{t.term}</b> <span className="badge">{t.category}</span></dt><dd>{t.plain}</dd></div>)}</dl>
      <p className="source">Definitions written in plain language by Rudra Labs for general understanding. They are not authoritative legal definitions.</p>
    </Page>
  );
}

async function readFile(f: File): Promise<string> {
  const buf = await f.arrayBuffer();
  const name = f.name.toLowerCase();
  if (name.endsWith('.txt') || f.type === 'text/plain') return new TextDecoder().decode(buf);
  if (name.endsWith('.docx')) {
    const mammoth = await import('mammoth/mammoth.browser');
    return (await mammoth.extractRawText({ arrayBuffer: buf })).value;
  }
  if (name.endsWith('.pdf')) {
    const pdfjs = await import('pdfjs-dist');
    const worker = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
    pdfjs.GlobalWorkerOptions.workerSrc = worker;
    const doc = await pdfjs.getDocument({ data: new Uint8Array(buf) }).promise;
    const parts: string[] = [];
    for (let i = 1; i <= Math.min(doc.numPages, 200); i++) {
      const c = await (await doc.getPage(i)).getTextContent();
      parts.push(c.items.map((it) => ('str' in it ? it.str : '')).join(' '));
    }
    return parts.join('\n');
  }
  throw new Error('Unsupported file type. Use PDF, DOCX or TXT.');
}

export function ExplainerPage() {
  const g = useData<G>('glossary');
  const [res, setRes] = useState<Analysis | null>(null);
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [name, setName] = useState('');
  async function onFile(f?: File) {
    if (!f) return;
    setErr(''); setRes(null); setBusy(true); setName(f.name);
    try {
      if (f.size > 15 * 1024 * 1024) throw new Error('File is larger than 15 MB.');
      const text = await readFile(f);
      if (text.trim().length < 20) throw new Error('No readable text found. Scanned PDFs (images) are not supported because no OCR is run.');
      setRes(analyse(text, g.data?.terms ?? []));
    } catch (e) { setErr(e instanceof Error ? e.message : 'Could not read the file.'); }
    setBusy(false);
  }
  return (
    <Page title="Document Explainer" lead="Upload a PDF, DOCX or TXT. The file is read inside your browser. It is not uploaded, stored or sent anywhere.">
      <Notice kind="warn"><b>This is a reading aid, not legal advice.</b> It finds dates, amounts, deadlines, obligations and risk-related wording by pattern matching and explains legal terms. It does not understand your document or judge whether it is fair or valid. Show important documents to a lawyer.</Notice>
      <label htmlFor="file">Choose a file</label>
      <input id="file" type="file" accept=".pdf,.docx,.txt" onChange={(e) => void onFile(e.target.files?.[0])} />
      {busy && <p className="muted" role="status">Reading {name}…</p>}
      {err && <p className="error" role="alert">{err}</p>}
      {res && (<section aria-live="polite">
        <h2>Overview of {name}</h2>
        <p>{res.words.toLocaleString()} words.{res.truncated && ' Only the first part of a very long document was analysed.'}</p>
        {res.articles.length > 0 && <><h3>Constitutional Articles mentioned</h3><div className="pillrow">{res.articles.map((a) => <ArtLink key={a} no={a}>Article {a}</ArtLink>)}</div></>}
        {(['deadline', 'date', 'money', 'obligation', 'risk'] as const).map((k) => { const f = res.findings.filter((x) => x.kind === k); if (!f.length) return null; const label = { deadline: 'Time limits', date: 'Dates', money: 'Amounts', obligation: 'Obligations (“shall”, “must”)', risk: 'Wording worth a careful read' }[k]; return (<div key={k}><h3>{label}</h3><ul>{f.map((x, i) => <li key={i}>{x.text}</li>)}</ul></div>); })}
        {res.findings.length === 0 && <p className="muted">No dates, amounts, time limits or obligations were detected.</p>}
        {res.terms.length > 0 && <><h3>Legal terms found</h3><dl>{res.terms.map((t) => <div key={t.term}><dt><b>{t.term}</b> ×{t.count}</dt><dd>{t.plain}</dd></div>)}</dl></>}
        <p className="source">Pattern-based analysis, English text only. See the <Link to="/dictionary">dictionary</Link> for more terms.</p>
      </section>)}
    </Page>
  );
}
