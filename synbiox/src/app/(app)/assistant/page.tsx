"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { FileText, Send, Trash2, Upload, X } from "lucide-react";
import { AiLabel, Button, Chip, Disclaimer, ErrorState, formatDateTime, ModeToggle, PageHeader, cx } from "@/components/ui";
import { SafeMarkdown } from "@/components/SafeMarkdown";
import { ApiClientError, apiDelete, apiPost, apiUpload } from "@/lib/api";
import { useWorkspace, ws, type WorkspaceDoc } from "@/lib/workspace";

interface Citation { label: string; kind: "publication" | "document"; title: string; url?: string; ref?: string; excerpt?: string }
interface ChatAnswer {
  answer: string;
  model: string;
  citations: Citation[];
  retrieved: Omit<Citation, "excerpt">[];
  removedCitations: string[];
  notes: string[];
  generatedAt: string;
}
interface Msg { role: "user" | "model"; text: string; meta?: ChatAnswer; error?: ApiClientError }

const MAX_MB = 10;
const ACCEPT = ".pdf,.docx,.txt,.md";
const STARTERS = [
  "What is the current evidence that the gut microbiome influences depression?",
  "Explain how CRISPR base editing differs from prime editing.",
  "What do recent studies report about GLP-1 receptor agonists and Alzheimer disease?",
  "Summarise the main findings of my uploaded document.",
];

function AssistantView() {
  const sp = useSearchParams();
  const paperParam = sp.get("paper");
  const w = useWorkspace();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [useLit, setUseLit] = useState(true);
  const [activeDocs, setActiveDocs] = useState<Set<string>>(new Set());
  const [papers, setPapers] = useState<string[]>(paperParam ? [paperParam] : []);
  const [uploading, setUploading] = useState(false);
  const [uploadErr, setUploadErr] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [msgs, busy]);

  const liveDocs = w.documents.filter((d) => new Date(d.expiresAt).getTime() > Date.now());

  async function upload(file: File) {
    setUploadErr(null);
    if (file.size > MAX_MB * 1024 * 1024) return setUploadErr(`${file.name} is larger than ${MAX_MB} MB.`);
    if (!/\.(pdf|docx|txt|md)$/i.test(file.name)) return setUploadErr("Upload a PDF, DOCX or TXT file.");
    setUploading(true);
    try {
      const r = await apiUpload<{ document: { id: string; name: string; kind: string; charCount: number; chunkCount: number; stored: boolean; expiresAt: string }; preview: string; chunks?: string[] }>("documents/upload", file);
      const doc: WorkspaceDoc = { ...r.document, uploadedAt: new Date().toISOString(), chunks: r.chunks, preview: r.preview };
      ws.addDocument(doc);
      setActiveDocs((s) => new Set(s).add(doc.id));
    } catch (e) {
      setUploadErr((e as Error).message);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function removeDoc(d: WorkspaceDoc) {
    ws.removeDocument(d.id);
    setActiveDocs((s) => {
      const n = new Set(s);
      n.delete(d.id);
      return n;
    });
    if (d.stored) await apiDelete("documents/delete", { id: d.id }).catch(() => undefined);
  }

  async function ask(question: string) {
    const q = question.trim();
    if (!q || busy) return;
    const history = msgs.filter((m) => !m.error).map((m) => ({ role: m.role, text: m.text }));
    setMsgs((m) => [...m, { role: "user", text: q }]);
    setInput("");
    setBusy(true);
    const docs = liveDocs.filter((d) => activeDocs.has(d.id));
    try {
      const r = await apiPost<ChatAnswer>("ai/chat", {
        question: q,
        history,
        mode: w.mode,
        useLiterature: useLit,
        paperIds: papers,
        docIds: docs.filter((d) => d.stored).map((d) => d.id),
        documents: docs.filter((d) => !d.stored && d.chunks).map((d) => ({ id: d.id, name: d.name, chunks: d.chunks })),
      });
      setMsgs((m) => [...m, { role: "model", text: r.answer, meta: r }]);
    } catch (e) {
      setMsgs((m) => [...m, { role: "model", text: "", error: e as ApiClientError }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        title="AI research assistant"
        description="Ask about papers, diseases, genes, proteins, trials or concepts. Answers are grounded in live Europe PMC abstracts and your uploaded documents, with every citation linked to its source."
        actions={<ModeToggle mode={w.mode} onChange={ws.setMode} />}
      />
      <div className="grid xl:grid-cols-[minmax(0,1fr)_320px] gap-6">
        <section className="glass rounded-2xl flex flex-col min-h-[64vh]" aria-label="Conversation">
          <div className="flex-1 overflow-y-auto scrollbar-thin p-5 space-y-5" aria-live="polite">
            {msgs.length === 0 && (
              <div className="max-w-xl">
                <p className="text-soft">Try one of these, or ask your own question:</p>
                <ul className="mt-3 space-y-2">
                  {STARTERS.map((s) => (
                    <li key={s}>
                      <button onClick={() => ask(s)} className="text-left text-[14.5px] text-cyan/90 hover:text-cyan hover:underline">
                        {s}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {msgs.map((m, i) =>
              m.role === "user" ? (
                <div key={i} className="flex justify-end">
                  <p className="max-w-[80%] rounded-2xl rounded-br-md bg-cyan/12 border border-cyan/20 px-4 py-2.5 text-[14.5px] text-white whitespace-pre-wrap">{m.text}</p>
                </div>
              ) : m.error ? (
                <ErrorState key={i} error={m.error} />
              ) : (
                <div key={i} className="ai-surface rounded-r-2xl px-5 py-4">
                  <div className="flex flex-wrap items-center gap-2 mb-3">
                    <AiLabel model={m.meta?.model} />
                    {m.meta && <span className="text-xs text-muted">{formatDateTime(m.meta.generatedAt)}</span>}
                  </div>
                  <div className="text-[15px] text-soft/95 leading-relaxed">
                    <SafeMarkdown
                      text={m.text}
                      cite={(label) => {
                        const c = m.meta?.citations.find((x) => x.label === label);
                        if (!c) return null;
                        return { href: c.kind === "publication" && c.ref ? `/research/paper/?id=${encodeURIComponent(c.ref)}` : undefined, title: c.title };
                      }}
                    />
                  </div>
                  {m.meta && m.meta.citations.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-violet/15">
                      <p className="text-xs text-muted mb-2">Cited sources</p>
                      <ol className="space-y-2">
                        {m.meta.citations.map((c) => (
                          <li key={c.label} className="text-[13px] flex gap-2">
                            <span className="font-mono text-[11.5px] text-cyan shrink-0 mt-0.5">{c.label}</span>
                            <span className="min-w-0">
                              {c.kind === "publication" ? (
                                <>
                                  <a href={`/research/paper/?id=${encodeURIComponent(c.ref ?? "")}`} className="text-soft hover:text-cyan">{c.title}</a>
                                  {c.url && <a href={c.url} target="_blank" rel="noopener noreferrer" className="text-muted hover:text-cyan ml-2 text-xs">Europe PMC</a>}
                                </>
                              ) : (
                                <span className="text-soft">{c.title}</span>
                              )}
                              {c.excerpt && c.kind === "document" && <span className="block text-xs text-muted mt-0.5 line-clamp-2 font-serif">&ldquo;{c.excerpt}&rdquo;</span>}
                            </span>
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}
                  {m.meta && m.meta.citations.length === 0 && <p className="text-xs text-warn mt-3">No retrieved source was cited in this answer. Treat it as general background and verify independently.</p>}
                  {m.meta?.removedCitations.length ? <p className="text-xs text-warn mt-2">{m.meta.removedCitations.length} citation(s) that did not match a retrieved source were removed.</p> : null}
                  {m.meta?.notes.map((n, k) => <p key={k} className="text-xs text-muted mt-1">{n}</p>)}
                  {m.meta && (
                    <details className="mt-2">
                      <summary className="text-xs text-muted cursor-pointer hover:text-soft">Retrieved for this answer ({m.meta.retrieved.length})</summary>
                      <ul className="mt-1.5 text-xs text-muted space-y-1">
                        {m.meta.retrieved.map((r) => (
                          <li key={r.label}><span className="font-mono text-cyan/70">{r.label}</span> {r.title}</li>
                        ))}
                      </ul>
                    </details>
                  )}
                </div>
              ),
            )}
            {busy && (
              <div className="ai-surface rounded-r-2xl px-5 py-4" role="status">
                <p className="text-sm text-[#c4b2ff]">Retrieving sources and drafting a grounded answer…</p>
                <div className="skeleton h-3 w-2/3 mt-3" />
                <div className="skeleton h-3 w-1/2 mt-2" />
              </div>
            )}
            <div ref={endRef} />
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void ask(input);
            }}
            className="border-t border-line/70 p-3 flex gap-2 items-end"
          >
            <label htmlFor="q" className="sr-only">Your question</label>
            <textarea
              id="q"
              value={input}
              onChange={(e) => setInput(e.target.value.slice(0, 2000))}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void ask(input);
                }
              }}
              rows={2}
              placeholder="Ask a research question (Shift+Enter for a new line)"
              className="flex-1 resize-none rounded-xl bg-navy/70 border border-line px-3.5 py-2.5 text-[14.5px] focus:border-cyan/60 outline-none"
            />
            <Button type="submit" variant="ai" disabled={busy || !input.trim()} aria-label="Send question" className="h-11">
              <Send size={16} />
            </Button>
          </form>
        </section>

        <aside className="flex flex-col gap-4">
          <div className="glass rounded-2xl p-4">
            <h2 className="text-[15px] text-white mb-1">Sources for answers</h2>
            <label className="flex items-start gap-2 text-sm text-soft/85 mt-2">
              <input type="checkbox" className="accent-cyan h-4 w-4 mt-0.5" checked={useLit} onChange={(e) => setUseLit(e.target.checked)} />
              <span>Search Europe PMC abstracts for each question</span>
            </label>
            {papers.length > 0 && (
              <div className="mt-3">
                <p className="text-xs text-muted mb-1">Pinned publications</p>
                {papers.map((p) => (
                  <Chip key={p} tone="cyan" className="mr-1">
                    {p}
                    <button onClick={() => setPapers((x) => x.filter((y) => y !== p))} aria-label={`Unpin ${p}`}><X size={11} /></button>
                  </Chip>
                ))}
              </div>
            )}
          </div>
          <div className="glass rounded-2xl p-4">
            <h2 className="text-[15px] text-white mb-1">Your documents</h2>
            <p className="text-xs text-muted mb-3">PDF, DOCX or TXT up to {MAX_MB} MB. Text is extracted on the server and never executed. Documents expire after 7 days.</p>
            <input ref={fileRef} type="file" accept={ACCEPT} className="sr-only" id="doc-upload" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
            <label htmlFor="doc-upload" className={cx("flex items-center justify-center gap-2 h-10 rounded-lg border border-dashed border-line text-sm cursor-pointer hover:border-cyan/60", uploading && "opacity-50 pointer-events-none")}>
              <Upload size={15} /> {uploading ? "Extracting text…" : "Upload a document"}
            </label>
            {uploadErr && <p className="text-xs text-danger mt-2" role="alert">{uploadErr}</p>}
            <ul className="mt-3 space-y-2">
              {liveDocs.map((d) => (
                <li key={d.id} className="flex items-start gap-2 text-[13px]">
                  <input type="checkbox" className="accent-cyan h-4 w-4 mt-0.5" checked={activeDocs.has(d.id)} onChange={() => setActiveDocs((s) => { const n = new Set(s); if (n.has(d.id)) n.delete(d.id); else n.add(d.id); return n; })} aria-label={`Use ${d.name} for answers`} />
                  <FileText size={15} className="text-muted mt-0.5 shrink-0" aria-hidden />
                  <span className="flex-1 min-w-0">
                    <span className="block truncate text-soft">{d.name}</span>
                    <span className="text-xs text-muted">{d.charCount.toLocaleString("en")} characters, {d.chunkCount} passages{d.stored ? "" : ", kept in this browser"}</span>
                  </span>
                  <button onClick={() => removeDoc(d)} className="p-1 text-muted hover:text-danger" aria-label={`Delete ${d.name}`}><Trash2 size={14} /></button>
                </li>
              ))}
            </ul>
          </div>
          <Disclaimer>Answers come from AI and can be wrong. Instructions hidden inside uploaded documents are ignored. Nothing here is medical advice.</Disclaimer>
          {msgs.length > 0 && <Button variant="subtle" size="sm" onClick={() => setMsgs([])}>Start a new conversation</Button>}
        </aside>
      </div>
    </>
  );
}

export default function AssistantPage() {
  return (
    <Suspense fallback={null}>
      <AssistantView />
    </Suspense>
  );
}
