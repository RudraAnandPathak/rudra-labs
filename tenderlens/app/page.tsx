import Link from "next/link";
import { ArrowRight, FileSearch, Scale, ListChecks, CalendarClock, GitCompareArrows, MessageSquareText, FileBarChart, ShieldCheck, Lock, EyeOff, FileWarning, Quote } from "lucide-react";
import { Wordmark, Footer, SplashScreen } from "@/components/brand";
import { Hero3D } from "@/components/hero";
import { SampleDemo } from "@/components/sample-demo";
import { ThemeToggle } from "@/components/shell";

const FEATURES = [
  { i: FileSearch, t: "Reads the whole tender", d: "Pulls out 20 details bidders look for, from EMD and deadlines to penalties, and shows the page each came from." },
  { i: Scale, t: "Checks eligibility", d: "Compares your company's figures with the tender's clauses. Marks what is met, what is unclear and what needs verifying." },
  { i: FileWarning, t: "Weighs bid or no-bid", d: "Strengths, weaknesses, missing information and risks laid out plainly. No win-probability guesses." },
  { i: ListChecks, t: "Builds your checklist", d: "A compliance checklist from the tender's own document list, in seven categories. Tick, add, edit, export." },
  { i: GitCompareArrows, t: "Compares tenders", d: "Put two to four tenders side by side and see exactly where value, EMD, turnover and deadlines differ." },
  { i: CalendarClock, t: "Tracks deadlines", d: "A calendar and countdowns built only from dates the tenders state. A date is never invented." },
  { i: MessageSquareText, t: "Answers questions", d: "Ask in plain English. Answers come from the tender's own passages, with sources, or say the tender does not cover it." },
  { i: FileBarChart, t: "Writes the report", d: "PDF, Word or CSV with an executive summary and page references for every figure." },
];
const STEPS = [
  ["Add the tender", "Upload the PDF, Word or text file you already have. It is read in your browser first."],
  ["See what it says", "Every extracted value carries an amber page tab. Select it to read the original words."],
  ["Decide and prepare", "Check eligibility, weigh the risks, work through the checklist, and watch the deadlines."],
] as const;
const FAQ: [string, string][] = [
  ["Does TenderLens find tenders for me?", "No. It does not connect to government portals and shows no live tenders. You bring the tender documents you already have."],
  ["Can I rely on the eligibility result?", "Treat it as a first read. It compares what you type about your company with the clauses it found. It cannot verify your figures and is never an official decision."],
  ["What happens if the tender does not say something?", "You see “Not specified”. Nothing is guessed or filled in."],
  ["Is my tender sent to an AI?", "Only if you switch Gemini on. By default TenderLens uses built-in rules and nothing leaves for a third-party AI."],
  ["Does it read scanned documents?", "Not yet. A scan is a picture with no text to read. TenderLens tells you so rather than guessing."],
];

export default function Landing() {
  return (
    <>
      <SplashScreen />
      <a className="skip" href="#main">Skip to content</a>
      <header className="sticky top-0 z-40 hairline" style={{ borderTop: 0, borderBottom: "1px solid var(--line)", background: "color-mix(in srgb, var(--bg) 85%, transparent)", backdropFilter: "blur(14px)" }}>
        <div className="max-w-[1240px] mx-auto flex items-center justify-between px-6 py-3">
          <Wordmark />
          <nav className="hidden md:flex items-center gap-7 text-sm" aria-label="Sections"><a href="#how" style={{ color: "var(--text-2)" }}>How it works</a><a href="#features" style={{ color: "var(--text-2)" }}>Features</a><a href="#try" style={{ color: "var(--text-2)" }}>Try it</a><a href="#faq" style={{ color: "var(--text-2)" }}>Questions</a></nav>
          <div className="flex items-center gap-2"><ThemeToggle /><Link href="/app/" className="btn btn-sm">Open TenderLens</Link></div>
        </div>
      </header>

      <main id="main">
        {/* 1. Hero */}
        <section className="relative overflow-hidden" style={{ background: "radial-gradient(1100px 520px at 78% 30%, rgba(47,107,255,0.22), transparent 70%), var(--bg)" }}>
          <div className="max-w-[1240px] mx-auto px-6 py-16 md:py-24 grid gap-10 md:grid-cols-[1.05fr_1fr] items-center">
            <div className="grid gap-6">
              <p className="hint flex items-center gap-2"><span className="evi" style={{ cursor: "default" }}>p.47</span> The clause that decides a bid is rarely on page one.</p>
              <h1 className="text-[2.5rem] md:text-[3.7rem] leading-[1.04]">Understand Every Tender. Pursue Every Opportunity.</h1>
              <p className="t2 text-lg prose-narrow">TenderLens reads government tender documents for Indian businesses and tells you what they require, when they close and what could go wrong, with the page number beside every answer.</p>
              <div className="flex flex-wrap gap-3"><Link href="/app/analyse/" className="btn btn-primary" style={{ minHeight: 48, padding: "0 24px" }}>Analyse a Tender <ArrowRight size={17} /></Link><a href="#features" className="btn" style={{ minHeight: 48, padding: "0 22px" }}>Explore Features</a></div>
              <p className="hint">No account. Works with PDF, Word and text files.</p>
            </div>
            <div className="relative" style={{ height: "min(480px, 62vw)", minHeight: 300 }}><Hero3D /></div>
          </div>
        </section>

        {/* 2. The problem */}
        <section className="max-w-[1240px] mx-auto px-6 py-20 grid gap-8 md:grid-cols-[1fr_1.2fr] items-start" aria-labelledby="prob">
          <h2 id="prob" className="text-3xl md:text-4xl">A tender is long. A missed clause is expensive.</h2>
          <div className="grid gap-4 t2 text-lg prose-narrow"><p>Eligibility rules, security amounts, penalties and cut-off times are spread across dozens of pages, often in different annexures. Reading them properly takes hours, and the pressure to bid fast is real.</p><p>TenderLens does the first read for you and shows its working, so you can spend your time on the decision and not on hunting for the clause.</p></div>
        </section>

        {/* 3. How it works */}
        <section id="how" className="px-6 py-20" style={{ background: "var(--bg-deep)" }} aria-labelledby="how-h">
          <div className="max-w-[1240px] mx-auto grid gap-10"><h2 id="how-h" className="text-3xl md:text-4xl max-w-2xl">Three steps from document to decision</h2>
            <ol className="grid gap-6 md:grid-cols-3 list-none p-0 m-0">{STEPS.map(([t, d], i) => <li key={t} className="grid gap-2 hairline pt-5" style={{ borderTop: "2px solid var(--blue)" }}><span className="display text-xl font-semibold">{i + 1}. {t}</span><span className="t2">{d}</span></li>)}</ol></div>
        </section>

        {/* 4. Features */}
        <section id="features" className="max-w-[1240px] mx-auto px-6 py-20 grid gap-10" aria-labelledby="feat">
          <h2 id="feat" className="text-3xl md:text-4xl max-w-2xl">Everything between “we received the tender” and “we submitted”</h2>
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">{FEATURES.map(({ i: Icon, t, d }) => <div key={t} className="grid gap-2 content-start"><Icon size={22} style={{ color: "var(--blue-text)" }} aria-hidden /><h3 className="text-lg">{t}</h3><p className="t2 text-sm">{d}</p></div>)}</div>
        </section>

        {/* 5. Live sample */}
        <section id="try" className="px-6 py-20" style={{ background: "var(--bg-deep)" }} aria-labelledby="try-h">
          <div className="max-w-[1000px] mx-auto grid gap-6"><div className="grid gap-2"><h2 id="try-h" className="text-3xl md:text-4xl">Try it on a sample, right here</h2><p className="t2 prose-narrow">This runs the real extraction in your browser on a fictional tender. Nothing is uploaded or saved.</p></div><SampleDemo /></div>
        </section>

        {/* 6. Evidence */}
        <section className="max-w-[1240px] mx-auto px-6 py-20 grid gap-8 md:grid-cols-2 items-center" aria-labelledby="ev">
          <div className="grid gap-4"><h2 id="ev" className="text-3xl md:text-4xl">Every value shows its source</h2><p className="t2 text-lg prose-narrow">Nothing is shown as extracted unless the words behind it exist in your document. If an AI model suggests a value whose quote cannot be found, it is thrown away. If the tender is silent, you see “Not specified”.</p></div>
          <div className="glass p-6 grid gap-3"><div className="hint">Earnest Money Deposit (EMD)</div><div className="flex flex-wrap items-center gap-2"><span className="text-lg">₹ 2,00,000 by Demand Draft or Bank Guarantee</span><span className="evi" style={{ cursor: "default" }}>p.1</span></div><div className="quote text-sm flex gap-2"><Quote size={14} className="shrink-0 mt-1" aria-hidden />Bid Security: Rs. 2,00,000/- by Demand Draft or Bank Guarantee.</div><div className="hint">An illustration of how a value and its source appear together.</div></div>
        </section>

        {/* 7. Audience */}
        <section className="px-6 py-20" style={{ background: "var(--bg-deep)" }} aria-labelledby="who">
          <div className="max-w-[1240px] mx-auto grid gap-8"><h2 id="who" className="text-3xl md:text-4xl max-w-2xl">Built for the people who answer tenders</h2>
            <div className="grid gap-6 md:grid-cols-3">{[["Small and mid-size contractors", "Check a works or supply tender before you spend days on the bid."], ["MSMEs and startups", "See quickly whether relaxations are mentioned and what the tender asks for."], ["Bid teams and consultants", "Share one checklist and one report so nobody works from memory."]].map(([t, d]) => <div key={t} className="grid gap-1.5 content-start"><h3 className="text-lg">{t}</h3><p className="t2">{d}</p></div>)}</div></div>
        </section>

        {/* 8. Honest limits + 9. Security */}
        <section className="max-w-[1240px] mx-auto px-6 py-20 grid gap-10 md:grid-cols-2" aria-labelledby="trust">
          <div className="grid gap-4 content-start"><h2 id="trust" className="text-3xl md:text-4xl">Honest about what it is</h2>
            <ul className="grid gap-3 t2 pl-5 m-0" style={{ listStyle: "disc" }}><li>Eligibility results are indicative and use figures you enter. They are not official decisions.</li><li>The bid / no-bid view is a decision aid. It never predicts that you will win.</li><li>It does not give legal advice and does not replace reading the tender.</li><li>It does not show live tenders or submit anything for you.</li></ul></div>
          <div className="grid gap-4 content-start"><h2 className="text-3xl md:text-4xl">Private by design</h2>
            <div className="grid gap-4">{[[Lock, "No accounts", "Your workspace is a random key held in your browser."], [EyeOff, "AI is optional", "Tender text goes to Gemini only if you switch it on. Keys never reach your browser."], [ShieldCheck, "Files are checked", "Type, size and content are validated, and text inside a tender is never treated as an instruction."]].map(([Icon, t, d]) => { const I = Icon as typeof Lock; return <div key={t as string} className="flex gap-3"><I size={20} style={{ color: "var(--blue-text)" }} className="shrink-0 mt-1" aria-hidden /><div><h3 className="text-base">{t as string}</h3><p className="t2 text-sm">{d as string}</p></div></div>; })}</div></div>
        </section>

        {/* 10. FAQ + final CTA */}
        <section id="faq" className="px-6 py-20" style={{ background: "var(--bg-deep)" }} aria-labelledby="faq-h">
          <div className="max-w-[860px] mx-auto grid gap-6"><h2 id="faq-h" className="text-3xl md:text-4xl">Questions</h2>
            <div className="grid gap-3">{FAQ.map(([q, a]) => <details key={q} className="card card-pad"><summary className="font-semibold cursor-pointer">{q}</summary><p className="t2 mt-2">{a}</p></details>)}</div>
            <div className="glass p-8 grid gap-4 justify-items-start mt-8"><h2 className="text-2xl md:text-3xl">Open your next tender with TenderLens</h2><p className="t2">Free to try. No account. Your documents stay in your private workspace.</p><Link href="/app/analyse/" className="btn btn-primary" style={{ minHeight: 48, padding: "0 24px" }}>Analyse a Tender <ArrowRight size={17} /></Link></div></div>
        </section>
      </main>
      <Footer />
    </>
  );
}
