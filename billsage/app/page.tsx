import Link from "next/link";
import { BarChart3, CheckCircle2, Droplets, Flame, Gauge, LineChart, Lock, MessageSquareText, PiggyBank, ScanLine, ShieldCheck, Table2, Trash2, Zap, FileText, Scale, EyeOff } from "lucide-react";

const cta = "inline-flex min-h-12 items-center justify-center rounded-lg px-6 py-3 text-base font-semibold transition-colors";

function Callout({ children, className }: { children: React.ReactNode; className: string }) {
  return (
    <p className={`absolute flex items-center gap-2 rounded-lg border border-ok/30 bg-ok-wash px-3 py-2 text-[13px] font-medium text-ink shadow-sm ${className}`}>
      <CheckCircle2 className="size-4 shrink-0 text-ok" aria-hidden />
      {children}
    </p>
  );
}

function IllustrativeBill() {
  const rows: [string, string][] = [["Energy 0–100 units, 100 × ₹4.00", "400.00"], ["Energy 101–120 units, 20 × ₹6.00", "120.00"], ["Fixed charge", "100.00"], ["Electricity duty, 6%", "37.20"]];
  return (
    <div className="relative mx-auto w-full max-w-md pb-16 pt-4 lg:pr-24">
      <div className="rounded-sm border border-line bg-surface p-6 shadow-[0_18px_40px_-24px_rgba(18,32,47,0.45)]" aria-label="Example bill layout">
        <div className="flex items-baseline justify-between border-b border-hair pb-3">
          <p className="font-display text-lg font-semibold">Electricity bill</p>
          <p className="text-xs text-muted">Mar 2025</p>
        </div>
        <dl className="num mt-3 grid grid-cols-2 gap-y-1 text-sm">
          <dt className="text-muted">Previous reading</dt><dd className="text-right">1000</dd>
          <dt className="text-muted">Current reading</dt><dd className="text-right">1120</dd>
          <dt className="text-muted">Units billed</dt><dd className="text-right font-medium">120</dd>
        </dl>
        <ul className="num mt-4 space-y-1.5 border-t border-hair pt-3 text-sm">
          {rows.map(([l, a]) => (
            <li key={l} className="flex justify-between gap-4"><span>{l}</span><span>{a}</span></li>
          ))}
          <li className="flex justify-between gap-4 border-t border-hair pt-1.5 font-semibold"><span>Current charges</span><span>657.20</span></li>
        </ul>
      </div>
      <Callout className="-right-1 top-14 max-w-[13rem] lg:-right-2">Units: 1120 − 1000 = 120</Callout>
      <Callout className="-right-1 bottom-6 max-w-[14rem] lg:-right-2">Lines add up to ₹657.20</Callout>
      <p className="mt-6 text-center text-xs text-muted">Illustrative layout, not real data</p>
    </div>
  );
}

const FEATURES = [
  { Icon: ScanLine, t: "Reads your bill", d: "PDF, JPG or PNG. Text PDFs are read in your browser. You review every field before anything is checked, and missing fields are shown as missing." },
  { Icon: ShieldCheck, t: "Checks the arithmetic", d: "Recomputes the sums, units, rates and percentages printed on the bill, and shows the working. Results are labelled by how sure they can be." },
  { Icon: BarChart3, t: "Explains every charge", d: "Energy, fixed, taxes, duties, subsidies and dues, each in plain language with its share of the bill." },
  { Icon: LineChart, t: "Tracks consumption", d: "Build history from bills or a CSV. See averages, month-on-month and year-on-year change, and gaps, without made-up data." },
  { Icon: Gauge, t: "Forecasts next period", d: "Moving average, trend or seasonal method, chosen by testing against your past periods. Shown as a range with a confidence level and its assumptions." },
  { Icon: Table2, t: "Compares with a tariff you provide", d: "Enter slabs from your provider's published tariff, or import them from a document. Differences are marked unverified." },
  { Icon: PiggyBank, t: "Estimates savings", d: "Try using less and see an estimated change in cost, clearly labelled as an estimate, plus unusual months in your history." },
  { Icon: MessageSquareText, t: "Answers questions", d: "An AI assistant explains your results in plain words. It reads the calculated results; it does not replace them." },
  { Icon: Scale, t: "Drafts a request for review", d: "A letter that asks your provider to explain or correct points on the bill. You edit it and send it yourself." },
  { Icon: FileText, t: "Exports reports", d: "A PDF report with the working, charts and limits, and a CSV of your history." },
];

const FAQ = [
  ["Can BillSage tell me if I was overcharged?", "No. It can show that numbers printed on your bill do not add up, which is a verified mathematical discrepancy. It cannot know what your provider is allowed to charge, so tariff differences are always marked unverified and anything unusual is called a potential anomaly."],
  ["Does it work for any provider or state?", "It works on the document you give it, so it is not tied to one provider. BillSage does not ship tariff rates. To compare with a tariff, you enter it or import it from a document you have."],
  ["Is my bill stored?", "Your bills, history and tariffs are saved only in your browser. The server checks and discards an uploaded file, and keeps no copy. The server keeps anonymous request counters to limit abuse. You can delete everything from Settings at any time."],
  ["When is my bill sent to an AI service?", "Only when you allow it and only when needed: to read a scan or photo, to import a tariff from text, or to answer an assistant question. Text PDFs and every check work without AI. Your name and account number are not sent to the assistant."],
  ["How accurate is the reading?", "Reading can be wrong, especially from photos. That is why you review every extracted field first, and why values the AI returns are checked against the document text where there is text to check."],
  ["What does the forecast rest on?", "Only your own history. With fewer than three billing periods there is no forecast. The result is a range with a confidence level, and the assumptions are listed next to it."],
];

export default function Landing() {
  return (
    <div>
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Link href="/" className="flex items-center gap-2.5 font-display text-xl font-semibold">
          <span aria-hidden className="grid size-8 place-items-center rounded-lg bg-brand text-white"><Gauge className="size-[18px]" /></span>
          BillSage
        </Link>
        <nav aria-label="Main" className="flex items-center gap-1 text-sm font-medium">
          <a href="#how" className="hidden min-h-11 items-center rounded-lg px-3 hover:bg-brand-wash sm:inline-flex">How it works</a>
          <a href="#privacy" className="hidden min-h-11 items-center rounded-lg px-3 hover:bg-brand-wash sm:inline-flex">Privacy</a>
          <a href="#faq" className="hidden min-h-11 items-center rounded-lg px-3 hover:bg-brand-wash sm:inline-flex">FAQ</a>
          <Link href="/app/dashboard/" className="inline-flex min-h-11 items-center rounded-lg border border-line bg-surface px-4 hover:bg-brand-wash">Open app</Link>
        </nav>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 pb-20 pt-10 lg:grid-cols-[1.1fr_1fr] lg:pt-16">
          <div className="settle">
            <h1 className="max-w-xl text-5xl font-semibold leading-[1.05] sm:text-6xl">Your Utility Bills, Finally Understood.</h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-muted">Understand every rupee you pay. Upload an electricity, water or gas bill and BillSage explains each charge, checks the arithmetic, and estimates what comes next.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/app/upload/" className={`${cta} bg-brand text-white hover:bg-brand-deep`}>Analyze My Bill</Link>
              <a href="#features" className={`${cta} border border-line bg-surface hover:bg-brand-wash`}>Explore Features</a>
            </div>
            <p className="mt-5 text-sm text-muted">No account needed. Your bills stay in your browser.</p>
          </div>
          <IllustrativeBill />
        </section>

        <section id="how" className="border-y border-line bg-surface">
          <div className="mx-auto max-w-6xl px-5 py-16">
            <h2 className="text-3xl font-semibold">How it works</h2>
            <ol className="mt-8 grid gap-8 md:grid-cols-4">
              {[["Upload", "Choose a PDF, JPG or PNG of your bill, or enter it by hand."], ["Review", "Check what BillSage read. Fix anything wrong and fill what is missing."], ["Understand", "See each charge explained and every calculation checked, with the working."], ["Act", "Forecast next month, try savings, draft a request for review, or export a report."]].map(([t, d], i) => (
                <li key={t}>
                  <p className="font-display text-4xl font-semibold text-brand" aria-hidden>{i + 1}</p>
                  <h3 className="mt-2 text-lg font-semibold">{t}</h3>
                  <p className="mt-1 text-[15px] leading-relaxed text-muted">{d}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="features" className="mx-auto max-w-6xl px-5 py-20">
          <h2 className="max-w-xl text-3xl font-semibold">What BillSage does</h2>
          <ul className="mt-10 grid gap-x-10 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ Icon, t, d }) => (
              <li key={t}>
                <Icon className="size-6 text-brand" aria-hidden />
                <h3 className="mt-3 text-lg font-semibold">{t}</h3>
                <p className="mt-1 text-[15px] leading-relaxed text-muted">{d}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="border-y border-line bg-surface">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 md:grid-cols-2">
            <div>
              <h2 className="text-3xl font-semibold">Supported utility types</h2>
              <ul className="mt-6 space-y-4">
                <li className="flex gap-3"><Zap className="mt-1 size-5 shrink-0 text-brand" aria-hidden /><p><strong>Electricity.</strong> Meter readings, slabs, fixed charges, duties and the tariff comparison.</p></li>
                <li className="flex gap-3"><Droplets className="mt-1 size-5 shrink-0 text-brand" aria-hidden /><p><strong>Water.</strong> The same checks, consumption history and forecast.</p></li>
                <li className="flex gap-3"><Flame className="mt-1 size-5 shrink-0 text-brand" aria-hidden /><p><strong>Gas.</strong> The same checks, consumption history and forecast.</p></li>
              </ul>
            </div>
            <div>
              <h2 className="text-3xl font-semibold">Why BillSage</h2>
              <ul className="mt-6 space-y-3 text-[15px] leading-relaxed">
                <li>The arithmetic is done by code, not guessed by AI, and the working is shown.</li>
                <li>It says "missing" instead of filling in a number it cannot find.</li>
                <li>It separates what is proven (the sums do not add up) from what is only worth asking about.</li>
                <li>It never claims your provider overcharged you.</li>
              </ul>
            </div>
          </div>
        </section>

        <section id="privacy" className="mx-auto max-w-6xl px-5 py-20">
          <h2 className="text-3xl font-semibold">Privacy and security</h2>
          <ul className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
            {[[Lock, "Stays on your device", "Bills, history and tariffs are saved in your browser, not on a BillSage server."], [EyeOff, "AI only with your consent", "Scans, photos, tariff import and the assistant use Google Gemini, and only after you allow it. Identity fields are not sent to the assistant."], [ShieldCheck, "Files are checked, then dropped", "Uploads are limited in size and checked by type, then discarded. API keys stay on the server."], [Trash2, "Delete anytime", "One button in Settings removes everything saved in your browser."]].map(([I, t, d]) => {
              const Icon = I as typeof Lock;
              return (
                <li key={t as string}>
                  <Icon className="size-6 text-brand" aria-hidden />
                  <h3 className="mt-3 text-lg font-semibold">{t as string}</h3>
                  <p className="mt-1 text-[15px] leading-relaxed text-muted">{d as string}</p>
                </li>
              );
            })}
          </ul>
        </section>

        <section id="faq" className="border-t border-line bg-surface">
          <div className="mx-auto max-w-3xl px-5 py-16">
            <h2 className="text-3xl font-semibold">Questions</h2>
            <div className="mt-8 divide-y divide-line border-y border-line">
              {FAQ.map(([q, a]) => (
                <details key={q} className="group py-4">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 text-[17px] font-semibold">{q}<span aria-hidden className="text-xl text-brand transition-transform group-open:rotate-45">+</span></summary>
                  <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-muted">{a}</p>
                </details>
              ))}
            </div>
            <div className="mt-10 text-center">
              <Link href="/app/upload/" className={`${cta} bg-brand text-white hover:bg-brand-deep`}>Analyze My Bill</Link>
            </div>
          </div>
        </section>
      </main>
      <footer className="border-t border-line px-5 py-8 text-center text-sm text-muted">
        <p>BillSage by Rudra Labs. BillSage checks the arithmetic on documents you provide. It is not legal or financial advice and cannot confirm an overcharge.</p>
      </footer>
    </div>
  );
}
