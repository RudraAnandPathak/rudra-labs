import { Check, Copy, Loader2, MessageSquarePlus, Send, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { z } from "zod";
import { useData } from "../components/DataContext";
import { Markdown } from "../components/Markdown";
import { Notice, PageHeader } from "../components/ui";
import { useStored } from "../lib/storage";
import { askCounselor, CounselorError, fetchHealth, type CounselorScope, type Health } from "../services/counselor";

const msg = z.object({ id: z.string(), role: z.enum(["user", "assistant"]), text: z.string(), mode: z.enum(["gemini", "gemini_open", "records"]).optional(), notice: z.string().nullable().optional(), error: z.boolean().optional(),
  sources: z.array(z.object({ ref: z.string(), title: z.string(), organization: z.string(), url: z.string(), verifiedOn: z.string(), kind: z.enum(["official", "reference"]), tier: z.string().optional(), verificationStatus: z.string().optional() })).optional(),
  grounding: z.object({ tiers: z.array(z.object({ tier: z.string(), label: z.string(), refs: z.array(z.string()) })), cannotVerify: z.array(z.string()), generalGuidance: z.boolean() }).optional() });
const session = z.object({ id: z.string(), title: z.string(), messages: z.array(msg), updatedAt: z.string() });
type Msg = z.infer<typeof msg>; type Session = z.infer<typeof session>;
const rid = () => Math.random().toString(36).slice(2, 10);

export default function Counselor() {
  const { index } = useData();
  const [sessions, setSessions] = useStored<Session[]>("chats", [], z.array(session).max(30));
  const [activeId, setActiveId] = useState<string>(() => sessions[0]?.id ?? "");
  const [input, setInput] = useState(""); const [busy, setBusy] = useState(false); const [health, setHealth] = useState<Health | null | undefined>(undefined);
  const [scope, setScope] = useStored<CounselorScope>("counselor-scope", "open", z.enum(["records", "open"]));
  const [copied, setCopied] = useState(""); const [highlight, setHighlight] = useState<{ msg: string; ref: string } | null>(null); const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => { fetchHealth().then(setHealth); }, []);
  const active = sessions.find((s) => s.id === activeId);
  useEffect(() => { endRef.current?.scrollIntoView?.({ block: "end" }); }, [active?.messages.length, busy]);
  const suggestions = useMemo(() => {
    const withReq = index.data.universities.find((u) => (index.requirementsByUni.get(u.id) ?? []).some((r) => r.kind === "english_test"));
    const withTuition = index.data.universities.find((u) => (index.tuitionByUni.get(u.id) ?? []).length && u.id !== withReq?.id) ?? withReq;
    const sch = index.data.scholarships.find((s) => s.fundingType === "full");
    return [withReq && `What English test scores does ${withReq.name} accept?`, withTuition && `How much is tuition at ${withTuition.name} for international students?`, sch && `Who can apply for the ${sch.name}?`, "Which scholarships are fully funded?", "What deadlines are on record for this year?"].filter(Boolean) as string[];
  }, [index]);
  const update = (id: string, f: (s: Session) => Session) => setSessions((all) => all.map((s) => (s.id === id ? f(s) : s)));
  const newChat = () => { setActiveId(""); setInput(""); };
  const send = async (text: string) => {
    const q = text.trim(); if (!q || busy) return; setBusy(true); setInput("");
    let sid = activeId; const userMsg: Msg = { id: rid(), role: "user", text: q };
    if (!sid || !sessions.some((s) => s.id === sid)) { sid = rid(); const s: Session = { id: sid, title: q.slice(0, 48), messages: [userMsg], updatedAt: new Date().toISOString() }; setSessions((all) => [s, ...all].slice(0, 30)); setActiveId(sid); }
    else update(sid, (s) => ({ ...s, messages: [...s.messages, userMsg], updatedAt: new Date().toISOString() }));
    const history = (sessions.find((s) => s.id === sid)?.messages ?? []).filter((m) => !m.error).map((m) => ({ role: m.role, text: m.text }));
    try {
      const r = await askCounselor(index, q, history, fetch, 30000, scope);
      const reply: Msg = { id: rid(), role: "assistant", text: r.answer, mode: r.mode, notice: r.notice, sources: r.sources, grounding: r.grounding };
      update(sid, (s) => ({ ...s, messages: [...s.messages, reply].slice(-60), updatedAt: new Date().toISOString() }));
    } catch (e) {
      const m = e instanceof CounselorError ? e.message : "Something went wrong. Try again.";
      update(sid, (s) => ({ ...s, messages: [...s.messages, { id: rid(), role: "assistant", text: m, error: true }] }));
    } finally { setBusy(false); }
  };
  const copy = async (m: Msg) => { try { await navigator.clipboard.writeText(m.text + (m.sources?.length ? "\n\nSources:\n" + m.sources.map((s) => `[${s.ref}] ${s.organization}: ${s.title} ${s.url} (verified ${s.verifiedOn})`).join("\n") : "")); setCopied(m.id); setTimeout(() => setCopied(""), 1600); } catch { setCopied("failed"); } };
  const aiLine = health === undefined ? "Checking the AI service…" : health === null ? "The AI service is not reachable here. Answers come from the records in your browser." : health.ai.configured ? (scope === "open" ? `Gemini (${health.ai.model}) uses EduRoute's records first and its own general knowledge for the rest, and labels which is which.` : `Gemini (${health.ai.model}) answers from EduRoute's records and cites them.`) : "No Gemini key is set on this deployment. Answers come straight from the records.";
  return (
    <div>
      <PageHeader title="AI counselor" lead="Ask about universities, requirements, scholarships, or anything else. Facts from EduRoute's sourced records are cited. Anything Gemini adds from its own knowledge is labelled." />
      <div className="grid gap-6 lg:grid-cols-[250px_1fr]">
        <aside aria-label="Conversations" className="panel self-start">
          <div className="flex items-center justify-between border-b border-line p-3"><h2 className="text-base">Conversations</h2><button className="btn btn-sm" onClick={newChat}><MessageSquarePlus size={14} />New</button></div>
          {sessions.length === 0 ? <p className="p-3 text-sm text-muted">Your conversations are kept in this browser.</p> : <ul>{sessions.map((s) => <li key={s.id} className={`flex items-center gap-1 border-b border-line last:border-0 ${s.id === activeId ? "bg-blue-soft" : ""}`}><button className="min-w-0 flex-1 truncate px-3 py-2.5 text-left text-sm" onClick={() => setActiveId(s.id)} aria-current={s.id === activeId}>{s.title}</button><button className="px-2 text-faint hover:text-bad" aria-label={`Delete conversation ${s.title}`} onClick={() => { setSessions((all) => all.filter((x) => x.id !== s.id)); if (s.id === activeId) setActiveId(""); }}><Trash2 size={14} /></button></li>)}</ul>}
        </aside>
        <section className="panel flex min-h-[520px] flex-col" aria-label="Chat">
          <div className="border-b border-line px-4 py-2.5 text-[.82rem] text-muted" role="status"><span className={`mr-2 inline-block h-2 w-2 rounded-full ${health?.ai.configured ? "bg-violet" : "bg-faint"}`} aria-hidden />{aiLine}</div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-line px-4 py-2 text-[.82rem]" role="radiogroup" aria-label="What the counselor may use">
            <span className="text-muted">Answer using</span>
            <div className="seg">{([["open", "Records and general knowledge"], ["records", "EduRoute records only"]] as const).map(([v, label]) => <label key={v}><input type="radio" name="scope" value={v} checked={scope === v} onChange={() => setScope(v)} />{label}</label>)}</div>
          </div>
          <div className="flex-1 space-y-4 overflow-y-auto p-4" aria-live="polite" aria-busy={busy}>
            {!active || active.messages.length === 0 ? (
              <div><p className="mb-3 font-serif text-lg text-ink">What would you like to know?</p><ul className="flex flex-wrap gap-2">{suggestions.map((s) => <li key={s}><button className="btn btn-sm !h-auto !py-1.5 text-left" onClick={() => send(s)}>{s}</button></li>)}</ul></div>
            ) : active.messages.map((m) => (
              <div key={m.id} className={m.role === "user" ? "flex justify-end" : ""}>
                <div className={`max-w-[88%] rounded-[8px] px-4 py-3 ${m.role === "user" ? "bg-navy text-white" : m.error ? "border border-bad/40 bg-bad-soft" : "border border-line bg-[#fbfbfd]"} ${m.mode === "gemini_open" ? "bubble-open" : ""}`}>
                  {m.role === "user" ? <p className="whitespace-pre-wrap text-[.94rem]">{m.text}</p> : m.error ? <p role="alert" className="text-sm text-bad">{m.text}</p> : <>
                    <Markdown text={m.text} onRef={(ref) => setHighlight({ msg: m.id, ref })} />
                    {m.mode === "gemini_open" && <p className="mt-2 rounded bg-warn-soft px-2 py-1 text-xs text-warn">The part under “From Gemini's general knowledge” is not from EduRoute's records. It can be out of date or wrong. Check it on an official site before you rely on it.</p>}
                    {m.notice && <p className="mt-2 rounded bg-warn-soft px-2 py-1 text-xs text-warn">{m.notice}</p>}
                    {m.sources && m.sources.length > 0 && <ol className="mt-3 space-y-1 border-t border-line pt-2 text-xs">{m.sources.map((s) => <li key={s.ref} className={highlight?.msg === m.id && highlight.ref === s.ref ? "rounded bg-violet-soft px-1" : ""}><span className="mr-1 font-semibold text-violet">{s.ref.slice(1)}</span><a href={s.url} target="_blank" rel="noopener noreferrer">{s.organization}: {s.title}</a> <span className="text-muted">· verified {s.verifiedOn} · {s.tier === "verified_database" ? "verified record, official source" : "reference record, check the official page"}</span></li>)}</ol>}
                    {m.grounding && (m.grounding.tiers.length > 0 || m.grounding.cannotVerify.length > 0) && <div className="mt-2 border-t border-line pt-2 text-xs text-muted"><p className="font-medium text-ink">What this answer rests on</p><ul className="mt-1 list-disc space-y-0.5 pl-4">{m.grounding.tiers.map((t) => <li key={t.tier}>{t.label}{t.refs.length ? ` (${t.refs.map((r) => r.slice(1)).join(", ")})` : ""}</li>)}</ul>{m.grounding.cannotVerify.length > 0 && <p className="mt-1">Not recorded: {m.grounding.cannotVerify.join("; ")}.</p>}</div>}
                    <div className="mt-2 flex items-center gap-2 text-xs text-muted"><span className={`chip ${m.mode === "records" ? "" : "chip-violet"}`}>{m.mode === "gemini_open" ? "Gemini, general knowledge" : m.mode === "gemini" ? "Gemini, from records" : "Records only"}</span><button className="inline-flex items-center gap-1 underline" onClick={() => copy(m)}>{copied === m.id ? <Check size={13} /> : <Copy size={13} />}{copied === m.id ? "Copied" : "Copy answer"}</button></div></>}
                </div>
              </div>))}
            {busy && <div className="flex items-center gap-2 text-sm text-muted" role="status"><Loader2 className="animate-spin" size={16} aria-hidden />Looking through the records…</div>}
            <div ref={endRef} />
          </div>
          <form className="border-t border-line p-3" onSubmit={(e) => { e.preventDefault(); send(input); }}>
            <label htmlFor="ask" className="sr-only">Your question</label>
            <div className="flex gap-2"><textarea id="ask" className="field !min-h-[44px]" rows={1} value={input} maxLength={800} placeholder="Ask about a university, scholarship, visa, city, or anything else" onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input); } }} />
              <button type="submit" className="btn btn-violet" disabled={busy || input.trim().length < 2} aria-label="Send question"><Send size={16} /></button></div>
            <p className="mt-1.5 text-xs text-muted">Enter to send, Shift+Enter for a new line. Your question, recent messages and any matching records are sent to Google Gemini when the AI is on. Do not include personal or sensitive details.</p>
          </form>
        </section>
      </div>
      <div className="mt-4"><Notice>The counselor cannot say whether you will be admitted or whether you qualify. Cited facts come from EduRoute's records. Anything labelled general knowledge comes from Gemini and is not verified by EduRoute.</Notice></div>
    </div>
  );
}
