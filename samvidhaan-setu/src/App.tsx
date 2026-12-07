import { useState } from 'react';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { Home } from './pages/Home';
import { ConstitutionPage, ArticlePage, RightsPage } from './pages/Constitution';
import { AmendmentsPage, LawChangesPage } from './pages/Amendments';
import { AskPage } from './pages/Ask';
import { ActsPage, JudgmentsPage, JudgmentPage, TimelinePage } from './pages/Legal';
import { DictionaryPage, ExplainerPage } from './pages/Tools';
import { KnowRightsPage, CaseLabPage, LegalAidPage, ServicesPage, RtiPage } from './pages/Citizen';
import { JanpratinidhiPage, GovernmentPage, ObservatoryPage } from './pages/Civic';
import { QuizPage, SummaryPage, ReportPage } from './pages/Learn';
import { VisualizerPage, ResearchPage } from './pages/Graphs';
import { AboutPage, StatusPage, NotFound } from './pages/About';

const NAV: [string, [string, string][]][] = [
  ['Constitution', [['/constitution', 'Explorer'], ['/rights', 'Rights & duties'], ['/visualizer', 'Visualizer'], ['/amendments', 'Amendments']]],
  ['Law', [['/ask', 'Samvidhaan Says'], ['/acts', 'Acts'], ['/judgments', 'Judgments'], ['/timeline', 'Timeline'], ['/research', 'Research map'], ['/dictionary', 'Dictionary'], ['/explain', 'Document explainer']]],
  ['Citizen', [['/know-your-rights', 'Know your rights'], ['/case-lab', 'Case lab'], ['/legal-aid', 'Legal aid'], ['/services', 'Services'], ['/rti', 'RTI']]],
  ['Civic', [['/janpratinidhi', 'Janpratinidhi'], ['/government', 'Know your government'], ['/observatory', 'Observatory'], ['/law-changes', 'Law changes']]],
  ['Learn', [['/quiz', 'Quiz'], ['/summary', 'My summary'], ['/report', 'Reports'], ['/status', 'Status'], ['/about', 'About']]],
];

export default function App() {
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="top">
        <div className="bar">
          <Link to="/" className="brand" onClick={() => setOpen(false)}><img src="/favicon.svg" alt="" /><span>Samvidhaan Setu<small>A Rudra Labs project</small></span></Link>
          <button className="menu-btn" aria-expanded={open} aria-controls="mainnav" onClick={() => setOpen(!open)}>Menu</button>
        </div>
        <nav id="mainnav" className={`main ${open ? 'open' : ''}`} aria-label="Main">
          <ul>{NAV.map(([g, items]) => {
            const on = items.some(([to]) => loc.pathname === to || loc.pathname.startsWith(to + '/'));
            return (
              <li key={g} className={`grp${on ? ' on' : ''}`}><button type="button" className="gl" aria-haspopup="true">{g}</button>
                <div className="drop">{items.map(([to, label]) => <NavLink key={to} to={to} onClick={() => setOpen(false)} className={({ isActive }) => (isActive || loc.pathname.startsWith(to + '/') ? 'active' : '')}>{label}</NavLink>)}</div>
              </li>
            );
          })}</ul>
        </nav>
      </header>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/constitution" element={<ConstitutionPage />} />
        <Route path="/constitution/article/:no" element={<ArticlePage />} />
        <Route path="/rights" element={<RightsPage />} />
        <Route path="/visualizer" element={<VisualizerPage />} />
        <Route path="/amendments" element={<AmendmentsPage />} />
        <Route path="/ask" element={<AskPage />} />
        <Route path="/acts" element={<ActsPage />} />
        <Route path="/judgments" element={<JudgmentsPage />} />
        <Route path="/judgments/:id" element={<JudgmentPage />} />
        <Route path="/timeline" element={<TimelinePage />} />
        <Route path="/research" element={<ResearchPage />} />
        <Route path="/dictionary" element={<DictionaryPage />} />
        <Route path="/explain" element={<ExplainerPage />} />
        <Route path="/know-your-rights" element={<KnowRightsPage />} />
        <Route path="/case-lab" element={<CaseLabPage />} />
        <Route path="/legal-aid" element={<LegalAidPage />} />
        <Route path="/services" element={<ServicesPage />} />
        <Route path="/rti" element={<RtiPage />} />
        <Route path="/janpratinidhi" element={<JanpratinidhiPage />} />
        <Route path="/government" element={<GovernmentPage />} />
        <Route path="/observatory" element={<ObservatoryPage />} />
        <Route path="/law-changes" element={<LawChangesPage />} />
        <Route path="/quiz" element={<QuizPage />} />
        <Route path="/summary" element={<SummaryPage />} />
        <Route path="/report" element={<ReportPage />} />
        <Route path="/status" element={<StatusPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
      <footer className="foot"><div className="in">
        <p><b>Samvidhaan Setu</b> is an educational project by Rudra Labs. It gives general information only and is <b>not legal advice</b>. No accounts, no tracking; your quiz progress and notes stay in your browser.</p>
        <p><Link to="/about">About &amp; methodology</Link> · <Link to="/status">Module status</Link> · Always verify against official sources such as <a href="https://legislative.gov.in" rel="noopener noreferrer">legislative.gov.in</a>, <a href="https://www.indiacode.nic.in" rel="noopener noreferrer">India Code</a> and <a href="https://www.sci.gov.in" rel="noopener noreferrer">sci.gov.in</a>.</p>
      </div></footer>
    </>
  );
}
