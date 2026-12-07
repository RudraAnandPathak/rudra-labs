import { Link } from 'react-router-dom';
import { useData } from '../lib/data';
import type { Constitution } from '../lib/types';
import { Badge, Loading, Notice, Page } from '../components/ui';

export function AboutPage() {
  const c = useData<Constitution>('constitution');
  return (
    <Page title="About, sources and method" lead="Samvidhaan Setu is an educational project by Rudra Labs. It explains the Indian Constitution and related civic information in plain language and shows where every fact comes from.">
      <Notice kind="warn"><b>Not legal advice.</b> Nothing here creates a lawyer-client relationship. For your own situation, consult a lawyer or a Legal Services Authority.</Notice>
      <h2>Data and provenance</h2>
      <table><thead><tr><th>Class</th><th>Meaning</th><th>Used for</th></tr></thead><tbody>
        <tr><td><Badge tone="good">official</Badge></td><td>Copied from an official publication</td><td>Not used for bulk data here: sources were secondary mirrors</td></tr>
        <tr><td><Badge>verified-secondary</Badge></td><td>From a reputable secondary source and cross-checked where possible</td><td>Constitution text, amendment list, office holders (unverified against official rolls)</td></tr>
        <tr><td><Badge>curated-summary</Badge></td><td>Written by Rudra Labs from published material</td><td>Judgment summaries, rights guides, glossary, Acts, services</td></tr>
        <tr><td><Badge tone="warn">AI-generated</Badge></td><td>Produced by a language model and checked mechanically</td><td>Only Samvidhaan Says answers, always shown with citations</td></tr>
      </tbody></table>
      <h2>Constitution text</h2>
      {c.data ? <><p>{c.data.meta.asOf}</p><p>Source: <a href={c.data.meta.source.url} rel="noopener noreferrer">{c.data.meta.source.name}</a>. Text was extracted from a PDF-derived mirror, so a small number of words may still be broken or merged. Always compare with the official text on <a href="https://legislative.gov.in/constitution-of-india/" rel="noopener noreferrer">legislative.gov.in</a>.</p>{c.data.meta.limitations && <ul>{c.data.meta.limitations.map((l) => <li key={l}>{l}</li>)}</ul>}</> : <Loading error={c.error} />}
      <h2>How Samvidhaan Says works</h2>
      <ol><li>Your question is matched to passages in a fixed library (Constitution, amendments, curated judgments, Acts).</li><li>A language model on Cloudflare Workers AI may write a short answer using only those passages.</li><li>The server checks that each cited quote is word-for-word in a retrieved source and that every Article it names appears in the sources. If not, the AI text is discarded and only source passages are shown.</li><li>If nothing relevant is found, it says so.</li></ol>
      <p>This reduces, but cannot remove, the risk of a misleading answer. Read the cited passages.</p>
      <h2>Privacy</h2>
      <p>No accounts and no tracking. Uploaded documents are read in your browser and are not sent anywhere. Quiz progress and opened articles are stored in your browser storage and can be cleared. Questions to Samvidhaan Says are sent to the site’s server and to Cloudflare Workers AI to produce an answer; do not include personal details.</p>
      <h2>Not covered</h2>
      <ul><li>Hindi and other languages: English only for now.</li><li>A boundary map of India: a tile map is used instead.</li><li>Local office holders below State level, and the text of the 105th and 106th Amendments inside Articles.</li><li>Complete case law or Bare Act texts.</li></ul>
      <p>See the <Link to="/status">module status report</Link> for what is fully built and tested and what is not.</p>
    </Page>
  );
}

interface Mod { id: string; name: string; level: 'full' | 'partial-tested' | 'partial' | 'none'; note: string; tests: string }
const LABEL = { full: 'Fully implemented and tested', 'partial-tested': 'Implemented but partially tested', partial: 'Partially implemented', none: 'Not implemented' } as const;
export function StatusPage() {
  const { data, error } = useData<{ preparedOn: string; modules: Mod[] }>('module-status');
  if (!data) return <Page title="Module status"><Loading error={error} /></Page>;
  return (
    <Page title="Module status" lead={`An honest account of what exists and how far it has been tested. Prepared ${data.preparedOn}.`}>
      {(Object.keys(LABEL) as (keyof typeof LABEL)[]).map((lv) => { const ms = data.modules.filter((m) => m.level === lv); return (<section key={lv}><h2>{LABEL[lv]} ({ms.length})</h2>{ms.length ? <div className="tablewrap"><table><thead><tr><th>Module</th><th>Notes</th><th>Tests run</th></tr></thead><tbody>{ms.map((m) => <tr key={m.id}><td>{m.name}</td><td>{m.note}</td><td>{m.tests}</td></tr>)}</tbody></table></div> : <p className="muted">None.</p>}</section>); })}
    </Page>
  );
}

export function NotFound() { return <Page title="Page not found"><p>That page does not exist. <Link to="/">Go to the home page</Link>.</p></Page>; }
