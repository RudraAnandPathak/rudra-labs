"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { FileUp, FileText, CircleCheck, CircleAlert, ShieldCheck, Sparkles, ArrowRight, RotateCw } from "lucide-react";
import { PageHead } from "@/components/shell";
import { Progress, Notice, useToast } from "@/components/ui";
import { processFile, friendlyError, type Progress as P } from "@/lib/client/pipeline";
import { api } from "@/lib/client/api";
import { getPrefs, setPrefs } from "@/lib/client/storage";
import { ACCEPT, MAX_FILE_BYTES } from "@/lib/extract/read";
import { fmtBytes, SAMPLES, loadSample } from "@/lib/client/format";

interface Job { id: number; file: File; state: "queued" | "working" | "done" | "error"; p?: P; docId?: string; error?: string; duplicate?: boolean; warnings?: number }
let seq = 0;

export default function AnalysePage() {
  const toast = useToast();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [over, setOver] = useState(false);
  const [ai, setAi] = useState({ available: false, on: false, consent: false });
  const running = useRef(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const p = getPrefs();
    api.health().then((h) => setAi({ available: h.services.ai, on: p.aiEnabled && h.services.ai, consent: p.aiConsent })).catch(() => undefined);
  }, []);

  const patch = (id: number, x: Partial<Job>) => setJobs((j) => j.map((a) => (a.id === id ? { ...a, ...x } : a)));
  const pump = useCallback(async (list: Job[], useAi: boolean) => {
    if (running.current) return; running.current = true;
    for (const job of list) {
      patch(job.id, { state: "working", p: { stage: "reading", pct: 2, label: "Starting" } });
      try {
        const doc = await processFile(job.file, { useAi, onProgress: (p) => patch(job.id, { p }) });
        patch(job.id, { state: "done", docId: doc.id, warnings: doc.analysis?.warnings.length ?? 0, p: { stage: "done", pct: 100, label: "Done" } });
      } catch (e) { patch(job.id, { state: "error", error: friendlyError(e) }); }
    }
    running.current = false;
  }, []);

  const add = (files: File[]) => {
    if (!files.length) return;
    const useAi = ai.on && ai.consent;
    const fresh = files.slice(0, 10).map<Job>((file) => ({ id: ++seq, file, state: "queued" }));
    if (files.length > 10) toast("Only the first 10 files were added. Add the rest afterwards.", "info");
    setJobs((j) => [...fresh, ...j]);
    void pump(fresh, useAi);
  };
  const retry = (job: Job) => { patch(job.id, { state: "queued", error: undefined }); void pump([job], ai.on && ai.consent); };

  return (
    <div className="page">
      <PageHead title="Analyse a tender" sub="Add a tender document. TenderLens reads it in your browser, pulls out the 20 things bidders need, and shows the page each one came from." />

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="grid gap-5">
          <div className="drop" data-over={over}
            onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); add(Array.from(e.dataTransfer.files)); }}>
            <FileUp size={34} className="mx-auto mb-3" style={{ color: "var(--blue-text)" }} aria-hidden />
            <h2 className="text-xl mb-1">Drop tender files here</h2>
            <p className="mute mb-5">PDF, DOCX or TXT, up to {MAX_FILE_BYTES / 1048576} MB each</p>
            <button className="btn btn-primary" onClick={() => input.current?.click()}>Choose files</button>
            <input ref={input} type="file" accept={ACCEPT} multiple hidden aria-label="Choose tender files" onChange={(e) => { add(Array.from(e.target.files ?? [])); e.target.value = ""; }} />
          </div>

          {jobs.length > 0 && (
            <ul className="grid gap-3 list-none p-0 m-0" aria-label="Uploads">
              {jobs.map((j) => (
                <li key={j.id} className="card card-pad rise grid gap-3">
                  <div className="flex items-start gap-3">
                    <FileText size={20} className="mt-0.5 shrink-0 mute" aria-hidden />
                    <div className="min-w-0 flex-1"><div className="font-semibold break-words">{j.file.name}</div><div className="hint">{fmtBytes(j.file.size)}</div></div>
                    {j.state === "done" && <CircleCheck size={20} style={{ color: "var(--ok)" }} aria-label="Done" />}
                    {j.state === "error" && <CircleAlert size={20} style={{ color: "var(--bad)" }} aria-label="Failed" />}
                  </div>
                  {(j.state === "working" || j.state === "queued") && <div className="grid gap-1.5"><Progress pct={j.p?.pct ?? 0} label={`Progress for ${j.file.name}`} /><div className="hint" aria-live="polite">{j.state === "queued" ? "Waiting" : j.p?.label}</div></div>}
                  {j.state === "error" && <div className="grid gap-2"><p role="alert" style={{ color: "var(--bad)" }}>{j.error}</p><div><button className="btn btn-sm" onClick={() => retry(j)}><RotateCw size={14} /> Try again</button></div></div>}
                  {j.state === "done" && <div className="flex flex-wrap items-center gap-3"><Link className="btn btn-primary btn-sm" href={`/app/tender/?id=${j.docId}`}>Open analysis <ArrowRight size={14} /></Link>{!!j.warnings && <span className="hint">{j.warnings} note{j.warnings === 1 ? "" : "s"} to read</span>}</div>}
                </li>
              ))}
            </ul>
          )}
        </div>

        <aside className="grid gap-4 content-start">
          <div className="card card-pad grid gap-3">
            <h2 className="text-base flex items-center gap-2"><Sparkles size={17} style={{ color: "var(--blue-text)" }} /> Gemini double-check</h2>
            {!ai.available ? <p className="hint">The AI service is not set up on this server, so analysis uses the built-in rules only. Everything else works.</p> : (
              <>
                <label className="flex items-start gap-3 cursor-pointer"><input type="checkbox" className="mt-1" checked={ai.on && ai.consent} onChange={(e) => { const on = e.target.checked; setAi({ ...ai, on, consent: on }); setPrefs({ ...getPrefs(), aiEnabled: on, aiConsent: on }); }} /><span className="text-sm t2">Also ask Google Gemini to read the tender. This sends the tender text to Google&apos;s Gemini API. Anything it returns is kept only if its quote is found in your document.</span></label>
                <p className="hint">Off by default. You can change this in Settings.</p>
              </>
            )}
          </div>
          <div className="card card-pad grid gap-3">
            <h2 className="text-base flex items-center gap-2"><ShieldCheck size={17} style={{ color: "var(--ok)" }} /> No sample at hand?</h2>
            <p className="hint">These are fictional documents made for testing. They are not real tenders.</p>
            <div className="grid gap-2">
              {SAMPLES.map((s) => <button key={s.file} className="btn justify-between" onClick={async () => { try { add([await loadSample(s.file)]); } catch (e) { toast((e as Error).message, "err"); } }}><span className="text-left"><span className="block">{s.label}</span><span className="hint font-normal">{s.note}</span></span><ArrowRight size={15} /></button>)}
            </div>
          </div>
          <Notice>Scanned documents (photos of pages) have no text to read, and TenderLens does not do OCR yet. Use the original digital file where you can.</Notice>
        </aside>
      </div>
    </div>
  );
}
