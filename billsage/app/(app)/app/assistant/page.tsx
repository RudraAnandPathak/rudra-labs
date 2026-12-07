"use client";
import { useEffect, useRef, useState } from "react";
import { Send } from "lucide-react";
import { useStore } from "../../../../lib/client/store";
import { ApiError, postJson } from "../../../../lib/client/api";
import { Button, Notice, PageHeader, Section, Textarea } from "../../../../components/ui";
import { GLOSSARY } from "../../../../lib/glossary";

const SUGGESTIONS = ["Explain this bill in simple words", "Why might this bill be higher than usual?", "What does the fixed charge mean?", "What should I ask my provider?"];

export default function AssistantPage() {
  const { state, dispatch, activeBill, activeTariff, points } = useStore();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<ApiError | null>(null);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView?.({ block: "end" }); }, [state.chat.length, busy]);

  async function send(q: string) {
    const message = q.trim();
    if (!message || busy) return;
    setErr(null);
    setBusy(true);
    const prior = state.chat;
    dispatch({ type: "chat", messages: [...prior, { role: "user", content: message }] });
    setText("");
    try {
      const history = points.map(({ days, daily, key, ratePerUnit, ...p }) => p);
      const r = await postJson("/api/assistant/chat", { message, history: prior.slice(-6), context: { bill: activeBill, history, tariff: activeTariff }, consentAi: state.settings.consentAi });
      dispatch({ type: "chat", messages: [...prior, { role: "user", content: message }, { role: "assistant", content: r.reply }] });
    } catch (e) {
      setErr(e instanceof ApiError ? e : new ApiError("unknown", "Something went wrong.", 0));
    } finally {
      setBusy(false);
    }
  }

  const unavailable = err?.code === "ai_not_configured";
  return (
    <>
      <PageHeader title="Assistant" intro="Ask about your bill in plain language. The assistant explains results BillSage has already calculated; it never replaces the checks." />
      {!state.settings.consentAi && <div className="mb-6"><Notice tone="warn" title="AI is off">The assistant sends your question and a summary of your bill (without name or account number) to Google Gemini. <button className="font-semibold text-brand underline" onClick={() => dispatch({ type: "settings", patch: { consentAi: true } })}>Allow this</button></Notice></div>}
      <div className="mb-4 max-w-3xl space-y-4" aria-live="polite">
        {state.chat.length === 0 && <p className="text-sm text-muted">{activeBill ? "Your current bill and its check results are available to the assistant." : "No bill is loaded, so answers will be general."}</p>}
        {state.chat.map((m, i) => (
          <div key={i} className={m.role === "user" ? "ml-auto max-w-xl rounded-xl bg-brand px-4 py-3 text-white" : "max-w-2xl rounded-xl border border-line bg-surface px-4 py-3"}>
            <p className="whitespace-pre-wrap text-[15px] leading-relaxed">{m.content}</p>
          </div>
        ))}
        {busy && <p role="status" className="text-sm text-muted">Thinking…</p>}
        <div ref={end} />
      </div>
      {err && <div className="mb-4 max-w-3xl"><Notice tone={unavailable ? "warn" : "bad"} title={unavailable ? "The assistant is not available here" : "That did not work"}>{err.message}{unavailable && " You can still use the glossary below."}</Notice></div>}
      <form onSubmit={(e) => (e.preventDefault(), void send(text))} className="max-w-3xl">
        <div className="mb-3 flex flex-wrap gap-2">{SUGGESTIONS.map((s) => (<button type="button" key={s} onClick={() => void send(s)} disabled={busy || !state.settings.consentAi} className="min-h-11 rounded-full border border-line bg-surface px-4 text-sm hover:bg-brand-wash disabled:opacity-50">{s}</button>))}</div>
        <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask about a charge, a total, or what to do next" aria-label="Your question" maxLength={1500} />
        <div className="mt-3 flex items-center gap-3"><Button type="submit" busy={busy} disabled={!text.trim() || !state.settings.consentAi}><Send className="size-4" /> Ask</Button>{state.chat.length > 0 && <Button type="button" variant="ghost" onClick={() => dispatch({ type: "chat", messages: [] })}>Clear conversation</Button>}</div>
        <p className="mt-3 text-xs text-muted">The assistant can be wrong. Check anything important with your provider. It is not legal or financial advice.</p>
      </form>
      <Section title="Glossary (works without AI)">
        <dl className="grid gap-x-8 gap-y-4 md:grid-cols-2">{GLOSSARY.map((g) => (<div key={g.term}><dt className="font-semibold">{g.term}</dt><dd className="mt-0.5 text-sm leading-relaxed text-muted">{g.plain}</dd></div>))}</dl>
      </Section>
    </>
  );
}
