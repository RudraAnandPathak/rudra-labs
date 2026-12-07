"use client";
import { useState } from "react";
import { Play, FileText } from "lucide-react";
import type { Analysis, FieldKey } from "@/lib/core/types";
import { EvidenceProvider, EvidenceTab } from "./evidence";
import { Spinner } from "./ui";
import { NotSpecified } from "./tender-bits";
import { analyseDocument } from "@/lib/core/rules";
import { readFileText } from "@/lib/client/pipeline";
import { loadSample } from "@/lib/client/format";
import { formatDate } from "@/lib/core/dates";

const SHOW: FieldKey[] = ["title", "authority", "estimatedValue", "emd", "submissionDeadline", "financialQualification", "experience", "performanceSecurity"];

/** Runs the real extraction engine in the visitor's browser on a fictional sample. Nothing is uploaded and nothing is stored. */
export function SampleDemo() {
  const [state, setState] = useState<"idle" | "running" | "done" | "error">("idle");
  const [a, setA] = useState<Analysis | null>(null);
  const run = async () => {
    setState("running");
    try {
      const f = await loadSample("works-tender-road-resurfacing.pdf");
      const doc = await readFileText(f.name, new Uint8Array(await f.arrayBuffer()));
      setA(analyseDocument(doc, f.name, new Date())); setState("done");
    } catch { setState("error"); }
  };
  return (
    <EvidenceProvider>
      <div className="glass p-5 md:p-7 grid gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3"><FileText style={{ color: "var(--blue-text)" }} aria-hidden /><div><div className="font-semibold">Road resurfacing tender (sample)</div><div className="hint">A fictional 3-page PDF made for testing. It is not a real tender.</div></div></div>
          <button className="btn btn-primary" onClick={() => void run()} disabled={state === "running"}>{state === "running" ? <><Spinner /> Reading</> : <><Play size={16} /> {state === "done" ? "Run again" : "Run TenderLens on it"}</>}</button>
        </div>
        {state === "error" && <p role="alert" style={{ color: "var(--bad)" }}>The sample could not be read in this browser. Try the Analyse page instead.</p>}
        {state === "done" && a && (
          <div className="grid gap-3 md:grid-cols-2 rise" aria-live="polite">
            {SHOW.map((k) => { const f = a.fields[k]; const e = f.entries[0]; return (
              <div key={k} className="card card-pad grid gap-1.5 content-start"><div className="hint">{f.label}</div>
                {e ? <div className="break-words">{e.text.length > 170 ? `${e.text.slice(0, 168)}...` : e.text} <EvidenceTab evidence={e.evidence} /></div> : <NotSpecified />}
                {e?.iso && <div className="hint">{formatDate(e.iso)}</div>}</div>); })}
            <p className="hint md:col-span-2">Select an amber page tab to see the exact words it came from. {a.requirements.length} eligibility clauses and {a.risks.length} clauses to read carefully were also found.</p>
          </div>
        )}
      </div>
    </EvidenceProvider>
  );
}
