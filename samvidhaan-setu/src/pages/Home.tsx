import { Link } from 'react-router-dom';
import { useData } from '../lib/data';
import { Arch } from '../components/Arch';
import type { Constitution } from '../lib/types';

const FEATURED: [string, string, string][] = [
  ['/constitution', 'Read the Constitution', 'Every Article, with a plain-language explanation beside the original text.'],
  ['/ask', 'Ask Samvidhaan Says', 'Answers cite real Articles, amendments and judgments, or say they cannot answer. Hindi and English.'],
  ['/know-your-rights', 'Know your rights', 'Arrest, FIR, legal aid, privacy, RTI and more, and where to go next.'],
];
const MORE: [string, string, string][] = [
  ['/judgments', 'Judgment Explorer', 'Landmark Supreme Court cases, linked to the Articles they interpret.'],
  ['/janpratinidhi', 'Janpratinidhi', 'Who holds which office: MPs, MLAs, ministers, Governors and Chief Ministers.'],
  ['/explain', 'Document Explainer', 'Upload a PDF, DOCX or TXT. It is read in your browser and never uploaded.'],
  ['/visualizer', 'Constitution Visualizer', 'See how Articles refer to each other.'],
  ['/observatory', 'Civic Observatory', 'Public datasets on states, representation and services, with sources.'],
  ['/quiz', 'Quiz Arena', 'Test yourself. Progress stays on your device.'],
];

export function Home() {
  const { data } = useData<Constitution>('constitution');
  const headings = data ? Object.fromEntries(Object.entries(data.articles).map(([k, v]) => [k, v.heading])) : undefined;
  return (
    <>
      <section className="hero"><div className="in">
        <div className="copy">
          <h1>Samvidhaan Setu</h1>
          <p className="lede">A bridge between the Constitution and everyday life: plain-language explanations, real sources, and honest labels on what is verified and what is not.</p>
          <p className="actions"><Link className="btn" to="/ask">Ask a question</Link> <Link className="btn alt" to="/constitution">Browse the Constitution</Link></p>
        </div>
        <Arch headings={headings} />
      </div></section>
      <main id="main" className="page">
        <div className="notice warn"><b>General information only, not legal advice.</b> Text is current to the 104th Amendment; the 105th and 106th are tracked separately. {data && <>Last data build: see <Link to="/about">About</Link>.</>}</div>
        <div className="featured">{FEATURED.map(([to, t, d]) => (<Link key={to} to={to} className="feat"><h2>{t}</h2><p>{d}</p></Link>))}</div>
        <h2 className="sect">More to explore</h2>
        <div className="index">{MORE.map(([to, t, d]) => (<Link key={to} to={to}><span className="t">{t}</span><span className="d">{d}</span></Link>))}</div>
        <h2 className="sect">Built to be checked</h2>
        <p className="measure">Every record shows where it came from and how reliable it is. Explanations are labelled as simplifications. Where the sources do not support an answer, the site says so rather than guessing.</p>
        <blockquote className="pre" lang="en">We, the people of India, having solemnly resolved to constitute India into a sovereign socialist secular democratic republic…<cite>From the Preamble</cite></blockquote>
      </main>
    </>
  );
}
