import { lazy, Suspense, useEffect, useState, type FormEvent } from "react";
import { Link, NavLink, Route, Routes, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Loading } from "./components/ui";

const Home = lazy(() => import("./pages/Home"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Search = lazy(() => import("./pages/Search"));
const Paper = lazy(() => import("./pages/Paper"));
const Graph = lazy(() => import("./pages/Graph"));
const Citations = lazy(() => import("./pages/Citations"));
const Fields = lazy(() => import("./pages/Fields"));
const Trends = lazy(() => import("./pages/Trends"));
const Compare = lazy(() => import("./pages/Compare"));
const Concepts = lazy(() => import("./pages/Concepts"));
const Timeline = lazy(() => import("./pages/Timeline"));
const Assistant = lazy(() => import("./pages/Assistant"));
const Reports = lazy(() => import("./pages/Reports"));
const Observatory = lazy(() => import("./pages/Observatory"));
const Methodology = lazy(() => import("./pages/Methodology"));

const NAV: [string, string][] = [["/search", "Search"], ["/graph", "Graph"], ["/citations", "Citations"], ["/fields", "Fields"], ["/trends", "Trends"], ["/compare", "Compare"], ["/concepts", "Concepts"], ["/timeline", "Timeline"], ["/assistant", "Assistant"], ["/reports", "Reports"], ["/observatory", "Data"], ["/methodology", "Method"]];

function Omnibox() {
  const nav = useNavigate(); const [sp] = useSearchParams(); const loc = useLocation();
  const [q, setQ] = useState(loc.pathname === "/search" ? sp.get("q") ?? "" : "");
  useEffect(() => { if (loc.pathname === "/search") setQ(sp.get("q") ?? ""); }, [loc.pathname, sp]);
  const go = (e: FormEvent) => { e.preventDefault(); const t = q.trim(); if (t) nav(`/search?q=${encodeURIComponent(t)}`); };
  return (
    <form onSubmit={go} role="search" className="relative w-full max-w-md">
      <label htmlFor="omni" className="sr-only">Search the research index</label>
      <input id="omni" className="input pr-16" placeholder="Search papers, authors, DOIs…" value={q} maxLength={300} onChange={e => setQ(e.target.value)} />
      <button className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md bg-violet/80 px-2.5 py-1 text-xs font-medium text-white hover:bg-violet" type="submit">Go</button>
    </form>
  );
}

function TopBar() {
  const [open, setOpen] = useState(false); const loc = useLocation();
  useEffect(() => setOpen(false), [loc.pathname]);
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-void/85 backdrop-blur">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-violet focus:px-3 focus:py-1 focus:text-white">Skip to content</a>
      <div className="mx-auto flex max-w-[1600px] items-center gap-4 px-5 py-2.5">
        <Link to="/" className="flex items-center gap-2 text-bright hover:no-underline" aria-label="NeuroScope home">
          <img src="/favicon.svg" alt="" width={28} height={28} />
          <span className="font-serif text-xl tracking-tight">NeuroScope</span>
        </Link>
        <nav aria-label="Primary" className="hidden flex-1 items-center gap-0.5 overflow-x-auto xl:flex">
          {NAV.map(([to, l]) => <NavLink key={to} to={to} className={({ isActive }) => `rounded-md px-2.5 py-1.5 text-[13px] hover:no-underline ${isActive ? "bg-violet/20 text-white" : "text-mute hover:text-bright"}`}>{l}</NavLink>)}
        </nav>
        <div className="ml-auto flex flex-1 justify-end xl:flex-none"><Omnibox /></div>
        <button className="btn xl:hidden" aria-expanded={open} aria-controls="mobile-nav" onClick={() => setOpen(o => !o)}>{open ? "Close" : "Menu"}</button>
      </div>
      {open && <nav id="mobile-nav" aria-label="Mobile" className="grid grid-cols-2 gap-1 border-t border-line px-5 py-3 sm:grid-cols-3 xl:hidden">
        {NAV.map(([to, l]) => <NavLink key={to} to={to} className={({ isActive }) => `rounded-md px-3 py-2 text-sm hover:no-underline ${isActive ? "bg-violet/20 text-white" : "text-silver"}`}>{l}</NavLink>)}
      </nav>}
    </header>
  );
}

function Footer() {
  return (
    <footer className="border-t border-line px-5 py-8 text-xs leading-relaxed text-dim">
      <div className="mx-auto flex max-w-[1280px] flex-col gap-2">
        <div><span className="font-serif text-sm text-silver">NeuroScope</span> · a Rudra Labs product · Discover Knowledge. Connect Ideas. Explore Science.</div>
        <p>The index is a sample of open-access English-language works with abstracts (not all of science). Metadata from OpenAlex (CC0), arXiv, Europe PMC; concept summaries from Wikipedia (CC BY-SA 4.0). Findings shown are what each paper reports, not established facts. Citation counts measure attention, not quality. <Link to="/methodology">Methodology and limits</Link>.</p>
      </div>
    </footer>
  );
}

function NotFound() {
  return <main id="main" className="mx-auto max-w-lg px-5 py-24 text-center"><h1 className="text-4xl">Page not found</h1><p className="mt-3 text-mute">That address does not exist in NeuroScope.</p><Link className="btn mt-5" to="/">Back to start</Link></main>;
}

export default function App() {
  const loc = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [loc.pathname]);
  return (
    <>
      <TopBar />
      <Suspense fallback={<Loading />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/search" element={<Search />} />
          <Route path="/paper/:id" element={<Paper />} />
          <Route path="/graph" element={<Graph />} />
          <Route path="/citations" element={<Citations />} />
          <Route path="/fields" element={<Fields />} />
          <Route path="/fields/:slug" element={<Fields />} />
          <Route path="/trends" element={<Trends />} />
          <Route path="/compare" element={<Compare />} />
          <Route path="/concepts" element={<Concepts />} />
          <Route path="/concepts/:key" element={<Concepts />} />
          <Route path="/timeline" element={<Timeline />} />
          <Route path="/assistant" element={<Assistant />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/observatory" element={<Observatory />} />
          <Route path="/methodology" element={<Methodology />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
      <Footer />
    </>
  );
}
