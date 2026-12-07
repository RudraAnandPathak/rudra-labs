import { useEffect, useRef, useState } from "react";

interface Msg { role: "user" | "assistant"; content: string; sources?: { title: string; source: string }[] }

const STARTERS = ["Why is methane rising?", "What is the greenhouse effect?", "Explain how a neural network learns"];

/** Floating general assistant. History lives only in component state; nothing is stored in the browser. */
export default function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => { if (open) inputRef.current?.focus(); }, [open]);
  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [msgs, busy]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); btnRef.current?.focus(); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  async function send(text: string) {
    const content = text.trim();
    if (!content || busy) return;
    const next: Msg[] = [...msgs, { role: "user", content }];
    setMsgs(next); setInput(""); setError(null); setBusy(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ messages: next.map(m => ({ role: m.role, content: m.content })) }),
      });
      const data = await res.json().catch(() => ({})) as { reply?: string; error?: string; sources?: Msg["sources"] };
      if (res.ok && data.reply) setMsgs([...next, { role: "assistant", content: data.reply, sources: data.sources }]);
      else setError(data.error ?? "Something went wrong. Please try again.");
    } catch { setError("Could not reach the server. Please try again."); }
    finally { setBusy(false); }
  }

  return (
    <>
      <button ref={btnRef} type="button" onClick={() => setOpen(o => !o)} aria-expanded={open} aria-controls="tp-chat"
        className="fixed bottom-4 right-4 z-[60] flex items-center gap-2 rounded-full border border-line bg-midnight/95 px-4 py-2.5 text-sm text-ink shadow-lg backdrop-blur transition hover:border-lime md:bottom-6 md:right-6">
        <span aria-hidden className="inline-block h-2 w-2 rounded-full bg-lime" />
        {open ? "Close assistant" : "Ask TerraPulse"}
      </button>
      {open && (
        <section id="tp-chat" role="dialog" aria-label="TerraPulse assistant"
          className="fixed bottom-16 right-2 z-[60] flex h-[min(34rem,calc(100svh-6rem))] w-[calc(100vw-1rem)] max-w-md flex-col overflow-hidden rounded-2xl border border-line bg-void shadow-2xl md:bottom-20 md:right-6">
          <header className="border-b border-line px-4 py-3">
            <p className="font-display text-lg tracking-tight text-ink">Ask TerraPulse</p>
            <p className="text-xs text-mute">Ask anything. General answers are not TerraPulse data; for cited climate answers use the Research Assistant page. AI can make mistakes. Questions are sent to Google Gemini.</p>
          </header>
          <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4" role="log" aria-live="polite" aria-label="Conversation">
            {msgs.length === 0 && (
              <div className="space-y-2">
                <p className="text-sm text-ink-2">Try one of these:</p>
                {STARTERS.map(s => <button key={s} type="button" onClick={() => send(s)} className="block w-full rounded-full border border-line px-4 py-2 text-left text-sm text-ink-2 hover:border-lime">{s}</button>)}
              </div>
            )}
            {msgs.map((m, i) => (
              <div key={i} className={m.role === "user" ? "ml-8 text-right" : "mr-6"}>
                <p className="mb-1 font-mono text-[10px] uppercase tracking-[0.18em] text-mute">{m.role === "user" ? "You" : "Assistant"}</p>
                <p className={`whitespace-pre-wrap text-sm leading-relaxed ${m.role === "user" ? "text-ink" : "text-ink-2"}`}>{m.content}</p>
                {m.sources && m.sources.length > 0 && (
                  <p className="mt-2 text-[11px] text-mute">TerraPulse data used: {[...new Set(m.sources.map(s => s.source))].slice(0, 4).join("; ")}</p>
                )}
              </div>
            ))}
            {busy && <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-mute">Thinking…</p>}
            {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
            <div ref={endRef} />
          </div>
          <form onSubmit={e => { e.preventDefault(); void send(input); }} className="flex items-end gap-2 border-t border-line p-3">
            <label htmlFor="tp-chat-input" className="sr-only">Your message</label>
            <textarea id="tp-chat-input" ref={inputRef} value={input} onChange={e => setInput(e.target.value)} rows={1} maxLength={2000} placeholder="Type a message…"
              onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(input); } }}
              className="max-h-28 flex-1 resize-none rounded-xl border border-line bg-midnight px-3 py-2 text-sm text-ink placeholder:text-mute focus:border-lime focus:outline-none" />
            <button type="submit" disabled={busy || !input.trim()} className="btn disabled:opacity-50">Send</button>
          </form>
        </section>
      )}
    </>
  );
}
