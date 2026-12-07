import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/shell";

export const metadata: Metadata = { title: "Help" };
const QA: [string, string][] = [
  ["Which files can I add?", "PDF, DOCX and TXT files up to 15 MB. Scanned documents (pictures of pages) contain no text to read, and TenderLens does not do OCR yet. If TenderLens says it found no readable text, ask the issuing authority for the digital file."],
  ["What does an amber page tab mean?", "It is a page reference. Select it to read the exact words from your document that the value was taken from. If a value has no tab, treat it with extra care."],
  ["What does “Not specified” mean?", "The document does not state it, or TenderLens could not find it with confidence. It is never filled in with a guess. Read the tender for that point yourself."],
  ["What is “AI-interpreted”?", "Google Gemini wrote that line. TenderLens only keeps it if the quote behind it is found in your document and any amount or date matches the quote. Treat it as a reading aid, not as the tender's own words."],
  ["Is the eligibility result official?", "No. It compares what you typed about your company with the clauses found in the tender. Your figures are not verified, and the issuing authority makes the real decision."],
  ["Does the bid / no-bid view predict if I will win?", "No. It lists strengths, weaknesses, missing information and risks from the tender and your own entries, and suggests next steps. It makes no win prediction."],
  ["Where are my files stored?", "In private storage on Cloudflare, under a random key kept in this browser. There are no accounts. If you clear this browser's site data the key is lost and the workspace cannot be reopened. Export your data from Settings to keep a copy."],
  ["What is sent to Gemini?", "Only when you switch Gemini on: the tender text (for analysis), or the few passages closest to your question (for the assistant). Nothing is sent otherwise."],
  ["How do I read the checklist?", "It is built from the tender's own document list and requirements. Tick items as you prepare them, add your own, and export it to CSV. Progress is saved as you go."],
  ["Can TenderLens find tenders for me?", "No. It does not connect to government portals and does not show live tenders. You add the documents you already have."],
];
export default function HelpPage() {
  return (
    <div className="page">
      <PageHead title="Help" sub="How to read what TenderLens shows you, and what it does not do." />
      <div className="grid gap-4 max-w-3xl">
        <section className="card card-pad grid gap-2"><h2 className="text-lg">Getting started</h2>
          <ol className="grid gap-2 pl-5 m-0 t2"><li>Open <Link href="/app/analyse/">Analyse</Link> and add a tender, or try a sample.</li><li>Read the details and the clauses flagged to read carefully. Check anything important against its page tab.</li><li>Add your company profile in <Link href="/app/settings/">Settings</Link> to compare it with the eligibility clauses.</li><li>Work through the checklist, watch the deadlines, and download a report.</li></ol></section>
        {QA.map(([q, a]) => <details key={q} className="card card-pad"><summary className="font-semibold cursor-pointer">{q}</summary><p className="t2 mt-2">{a}</p></details>)}
        <section className="card card-pad grid gap-2"><h2 className="text-lg">What TenderLens does not do</h2>
          <ul className="grid gap-1.5 pl-5 m-0 t2" style={{ listStyle: "disc" }}><li>It does not give legal, financial or procurement advice.</li><li>It does not submit anything to a government portal.</li><li>It does not check your documents or certificates are genuine.</li><li>It does not track corrigenda or extensions. Check the official portal before every deadline.</li></ul></section>
      </div>
    </div>
  );
}
