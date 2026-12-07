"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FileUp, PenLine, Download } from "lucide-react";
import { useStore } from "../../../../lib/client/store";
import { ApiError, postFile, postJson } from "../../../../lib/client/api";
import { readDocument } from "../../../../lib/client/documents";
import { BillEditor, blankBill } from "../../../../components/bill-editor";
import { Button, Notice, PageHeader, Panel, Section } from "../../../../components/ui";
import type { Bill } from "../../../../lib/schema";

type Step = "choose" | "working" | "review";

export default function UploadPage() {
  const { state, dispatch, activeBill } = useStore();
  const router = useRouter();
  const [step, setStep] = useState<Step>("choose");
  const [draft, setDraft] = useState<Bill | null>(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState<{ code: string; message: string } | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [method, setMethod] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const consent = state.settings.consentAi;

  useEffect(() => {
    if (state.hydrated && new URLSearchParams(window.location.search).has("edit") && activeBill) {
      setDraft(activeBill);
      setStep("review");
    }
  }, [state.hydrated]); // eslint-disable-line react-hooks/exhaustive-deps

  async function handle(file: File) {
    setError(null);
    setWarnings([]);
    setStep("working");
    try {
      setStatus("Checking the file");
      const meta = await postFile("/api/bills/upload", file);
      setStatus(meta.kind === "pdf" ? "Reading the PDF in your browser" : "Preparing the image");
      const doc = await readDocument(file, meta.kind);
      if (doc.images.length && !consent) {
        setStep("choose");
        setError({ code: "consent_required", message: doc.kind === "pdf" ? "This PDF is a scan, so the text has to be read from the page images. Tick the box below to allow BillSage to send those images to Google Gemini for reading, then choose the file again. Or enter the values yourself." : "Reading a photo needs AI. Tick the box below to allow BillSage to send the image to Google Gemini for reading, then choose the file again. Or enter the values yourself." });
        return;
      }
      setStatus(doc.images.length ? "Reading the document with AI" : consent ? "Extracting the bill details" : "Extracting the bill details");
      const res = await postJson("/api/bills/extract", { text: doc.text || undefined, images: doc.images.length ? doc.images : undefined, consentAi: consent });
      setDraft({ ...res.bill, createdAt: new Date().toISOString() });
      setWarnings(res.warnings ?? []);
      setMethod(res.method);
      setStep("review");
    } catch (e) {
      const err = e instanceof ApiError ? { code: e.code, message: e.message } : { code: "client", message: e instanceof Error ? e.message : "The file could not be read." };
      setError(err);
      setStep("choose");
    }
  }

  function save(b: Bill) {
    dispatch({ type: "saveBill", bill: b });
    router.push("/app/analysis/");
  }

  if (step === "review" && draft)
    return (
      <>
        <PageHeader title="Check what was read" intro="BillSage reads the bill, but a misread number would give a wrong result. Compare each field with your bill, fix anything that is off, and fill what is missing. Nothing is checked until you save." />
        <div className="mb-6 space-y-3">
          {method === "rules" && <Notice tone="warn" title="Read with the built-in reader">This reader only recognises common labels. Check every field.</Notice>}
          {method === "ai-vision" && <Notice tone="warn" title="Read from an image">Numbers read from a picture can be wrong. Compare each one with your bill.</Notice>}
          {warnings.map((w) => (
            <Notice key={w} tone="warn">{w}</Notice>
          ))}
        </div>
        <BillEditor bill={draft} onChange={setDraft} onSave={save} saveLabel="Save and analyze" />
      </>
    );

  return (
    <>
      <PageHeader title="Upload a bill" intro="Choose an electricity, water or gas bill as a PDF, JPG or PNG. Text PDFs are read in your browser; the file itself is not stored." />
      {error && (
        <div className="mb-6">
          <Notice tone={error.code === "consent_required" ? "warn" : "bad"} title={error.code === "consent_required" ? "One more step" : "That did not work"}>
            {error.message}
          </Notice>
        </div>
      )}
      <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
        <div>
          <div
            onDragOver={(e) => (e.preventDefault(), setDrag(true))}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              const f = e.dataTransfer.files[0];
              if (f) void handle(f);
            }}
            className={`rounded-xl border-2 border-dashed px-6 py-14 text-center transition-colors ${drag ? "border-brand bg-brand-wash" : "border-line bg-surface"}`}
          >
            <FileUp className="mx-auto size-8 text-brand" aria-hidden />
            {step === "working" ? (
              <p role="status" className="mt-4 text-base font-medium">{status}…</p>
            ) : (
              <>
                <p className="mt-4 text-base font-medium">Drop a bill here</p>
                <p className="mt-1 text-sm text-muted">PDF, JPG or PNG, up to 6 MB</p>
                <input ref={input} aria-label="Choose a bill file" type="file" accept="application/pdf,image/png,image/jpeg" className="sr-only" id="bill-file" onChange={(e) => e.target.files?.[0] && void handle(e.target.files[0])} />
                <Button className="mt-5" onClick={() => input.current?.click()}>Choose a file</Button>
              </>
            )}
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button variant="secondary" onClick={() => (setDraft(blankBill()), setStep("review"), setMethod(null))}>
              <PenLine className="size-4" /> Enter a bill by hand
            </Button>
          </div>
        </div>
        <Panel className="h-fit">
          <h2 className="text-base font-semibold">Reading scans and photos</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">Text PDFs need no AI. Scans and photos have no text to read, so their images must be sent to Google Gemini. That only happens if you allow it.</p>
          <label className="mt-4 flex items-start gap-3 text-sm">
            <input type="checkbox" className="mt-1 size-5" checked={consent} onChange={(e) => dispatch({ type: "settings", patch: { consentAi: e.target.checked } })} />
            <span>Allow sending my bill's text or images to Google Gemini when AI is needed to read or explain it.</span>
          </label>
          <p className="mt-3 text-xs text-muted">You can change this any time in Settings. Names and account numbers are not sent to the assistant.</p>
        </Panel>
      </div>
      <Section title="No bill to hand?">
        <p className="text-sm text-muted">You can also add past consumption from a spreadsheet in <a className="font-medium text-brand underline" href="/app/analytics/">Consumption</a>. Use the template there.</p>
      </Section>
    </>
  );
}
