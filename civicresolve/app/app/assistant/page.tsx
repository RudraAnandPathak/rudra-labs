"use client";
import { useRef, useState } from "react";
import { Bot, Send, ShieldCheck, Trash2 } from "lucide-react";
import { Badge, Button, Check, Notice, PageHeader } from "../../../components/ui";
import { LinkOut } from "../../../components/service";
import { useI18n, useStore, type ChatMessage } from "../../../lib/client/store";
import { postJson, ApiError } from "../../../lib/client/api";

const EXAMPLES: [string, string][] = [["What documents do I need for an income certificate?", "आय प्रमाण पत्र के लिए कौन से दस्तावेज़ चाहिए?"], ["How do I complain about electricity supply?", "बिजली आपूर्ति की शिकायत कैसे करूँ?"], ["PM-KISAN क्या है?", "PM-KISAN क्या है?"]];
const MODE: Record<string, [string, string]> = { ai_with_verified_context: ["AI answer from verified data", "सत्यापित डेटा से AI उत्तर"], verified_data_only: ["Verified data only", "केवल सत्यापित डेटा"], no_verified_data: ["No verified data", "सत्यापित डेटा नहीं"] };

export default function Assistant() {
  const { tr, lang } = useI18n();
  const { state, dispatch } = useStore();
  const [text, setText] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const consent = state.settings.consentAi;
  const send = async (q: string) => {
    if (!q.trim() || busy) return; setErr(""); setBusy(true); setText("");
    const msgs: ChatMessage[] = [...state.chat, { role: "user", content: q.trim() }];
    dispatch({ type: "chat", messages: msgs });
    try {
      const r = await postJson("/api/assistant/chat", { messages: msgs.slice(-10).map((m) => ({ role: m.role, content: m.content.slice(0, 1500) })), lang, consent });
      dispatch({ type: "chat", messages: [...msgs, { role: "assistant", content: r.reply.answer, meta: { confidence: r.reply.mode, sources: r.reply.sources, needsOfficialCheck: r.reply.needsOfficialCheck } }] });
    } catch (e) { setErr(e instanceof ApiError ? e.message : tr("Something went wrong.", "कुछ गलत हुआ।")); dispatch({ type: "chat", messages: msgs }); }
    finally { setBusy(false); setTimeout(() => end.current?.scrollIntoView({ block: "end" }), 50); }
  };
  return (
    <>
      <PageHeader title={tr("AI assistant", "AI सहायक")} intro={tr("Ask in Hindi or English. The assistant looks up verified data first and never invents fees, deadlines, portals, phone numbers or eligibility.", "हिंदी या अंग्रेज़ी में पूछें। सहायक पहले सत्यापित डेटा देखता है और शुल्क, अंतिम तिथि, पोर्टल, फ़ोन नंबर या पात्रता नहीं गढ़ता।")} actions={state.chat.length > 0 ? <Button variant="secondary" onClick={() => dispatch({ type: "chat", messages: [] })}><Trash2 className="size-4" aria-hidden />{tr("Clear chat", "चैट साफ़ करें")}</Button> : undefined} />
      <div className="max-w-3xl">
        <div className="mb-4 rounded-xl border border-line bg-white p-4">
          <Check checked={consent} onChange={(e) => dispatch({ type: "settings", patch: { consentAi: e.target.checked } })} label={tr("Let the AI (Google Gemini) write the answer. If off, you still get the verified facts, shown as-is. When on, your question and the matching verified facts are sent to Google Gemini for this one answer. Nothing is stored by CivicResolve.", "AI (Google Gemini) को उत्तर लिखने दें। बंद होने पर भी आपको सत्यापित तथ्य जस के तस मिलेंगे। चालू होने पर आपका प्रश्न और मेल खाते सत्यापित तथ्य इस उत्तर के लिए Google Gemini को भेजे जाते हैं। सिविकरिज़ॉल्व कुछ संग्रहित नहीं करता।")} />
        </div>
        <div className="min-h-64 space-y-4" aria-live="polite" aria-busy={busy}>
          {state.chat.length === 0 && (
            <div className="rounded-xl border border-dashed border-[#aab3c8] bg-white/60 p-6"><Bot className="size-6 text-royal" aria-hidden /><p className="mt-2 font-bold text-navy">{tr("Try asking:", "पूछकर देखें:")}</p><ul className="mt-2 flex flex-wrap gap-2">{EXAMPLES.map(([en, hi]) => <li key={en}><Button variant="secondary" onClick={() => send(tr(en, hi))}>{tr(en, hi)}</Button></li>)}</ul></div>
          )}
          {state.chat.map((m, i) => (
            <div key={i} className={m.role === "user" ? "ml-auto max-w-[85%] rounded-2xl rounded-br-sm bg-royal px-4 py-3 text-white" : "max-w-[92%] rounded-2xl rounded-bl-sm border border-line bg-white px-4 py-3"}>
              <p className="whitespace-pre-wrap text-[15px] leading-relaxed">{m.content}</p>
              {m.role === "assistant" && m.meta && (
                <div className="mt-3 space-y-2 border-t border-hair pt-2 text-xs">
                  <div className="flex flex-wrap gap-2">{m.meta.confidence && MODE[m.meta.confidence] && <Badge tone={m.meta.confidence === "no_verified_data" ? "bad" : m.meta.confidence === "verified_data_only" ? "info" : "good"}>{tr(...MODE[m.meta.confidence])}</Badge>}{m.meta.needsOfficialCheck && <Badge tone="watch">{tr("Confirm on the official portal", "आधिकारिक पोर्टल पर पुष्टि करें")}</Badge>}</div>
                  {m.meta.sources && m.meta.sources.length > 0 && <ul className="space-y-0.5">{m.meta.sources.slice(0, 5).map((s) => <li key={s.id}><LinkOut href={s.url}>{s.title}</LinkOut></li>)}</ul>}
                </div>
              )}
            </div>
          ))}
          {busy && <p role="status" className="text-sm text-muted">{tr("Looking up verified data…", "सत्यापित डेटा देख रहे हैं…")}</p>}
          <div ref={end} />
        </div>
        {err && <div className="mt-3"><Notice tone="bad" title={tr("Could not get an answer", "उत्तर नहीं मिल सका")}>{err}</Notice></div>}
        <form onSubmit={(e) => { e.preventDefault(); send(text); }} className="sticky bottom-3 mt-4 flex gap-2 rounded-xl border border-line bg-white p-2 shadow-lg">
          <label className="sr-only" htmlFor="q">{tr("Your question", "आपका प्रश्न")}</label>
          <input id="q" value={text} onChange={(e) => setText(e.target.value)} maxLength={1500} placeholder={tr("Ask about a service, document or complaint", "किसी सेवा, दस्तावेज़ या शिकायत के बारे में पूछें")} className="min-h-11 flex-1 rounded-lg px-3 text-[15px] outline-none" />
          <Button type="submit" busy={busy} disabled={!text.trim()}><Send className="size-4" aria-hidden />{tr("Ask", "पूछें")}</Button>
        </form>
        <p className="mt-3 flex items-start gap-2 text-xs text-muted"><ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />{tr("This is information, not legal advice. Do not type Aadhaar, bank or password details.", "यह जानकारी है, कानूनी सलाह नहीं। आधार, बैंक या पासवर्ड विवरण न लिखें।")}</p>
      </div>
    </>
  );
}
