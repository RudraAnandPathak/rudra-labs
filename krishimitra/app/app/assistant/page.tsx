"use client";
import { useEffect, useRef, useState } from "react";
import { Send } from "lucide-react";
import { useI18n, useStore, type ChatMessage } from "../../../lib/client/store";
import { postJson, ApiError } from "../../../lib/client/api";
import { Badge, Button, Check, Notice, PageHeader, Panel, Textarea } from "../../../components/ui";

const BASIS: Record<string, [string, string]> = { farm_profile: ["Your farm profile", "आपकी खेत प्रोफ़ाइल"], weather_data: ["Loaded weather", "लोड किया मौसम"], market_data: ["Loaded prices", "लोड किए भाव"], general_knowledge: ["General knowledge", "सामान्य जानकारी"] };
const CONF: Record<string, [string, string, "good" | "watch" | "bad"]> = { high: ["High confidence", "ऊँचा भरोसा", "good"], medium: ["Medium confidence", "मध्यम भरोसा", "watch"], low: ["Low confidence", "कम भरोसा", "bad"] };
const SUGGEST: [string, string][] = [["When should I irrigate wheat after sowing?", "बुवाई के बाद गेहूँ में सिंचाई कब करें?"], ["How do I read my Soil Health Card?", "अपना सॉइल हेल्थ कार्ड कैसे पढ़ूँ?"], ["What documents do I need for PM-KISAN?", "PM-KISAN के लिए कौन-से दस्तावेज़ चाहिए?"]];

export default function AssistantPage() {
  const { state, dispatch } = useStore();
  const { tr, lang } = useI18n();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [useCtx, setUseCtx] = useState(true);
  const end = useRef<HTMLDivElement>(null);
  const consent = state.settings.consentAi;
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [state.chat.length, busy]);

  async function send(msg: string) {
    const content = msg.trim(); if (!content || busy) return;
    const next: ChatMessage[] = [...state.chat, { role: "user", content }];
    dispatch({ type: "chat", messages: next }); setText(""); setBusy(true); setErr(null);
    const f = state.farm;
    const context = useCtx ? {
      farm: f ? { state: f.state || undefined, district: f.district || undefined, soilType: f.soilType !== "unknown" ? f.soilType : undefined, crops: f.crops.length ? f.crops : undefined } : undefined,
      weather: state.weather ? { place: state.weather.place, fetchedAt: state.weather.fetchedAt, source: state.weather.source, summary: state.weather.summary } : undefined,
      market: state.market ? { fetchedAt: state.market.fetchedAt, source: state.market.source, summary: state.market.summary.slice(0, 1500) } : undefined } : undefined;
    try {
      const r = await postJson("/api/assistant/chat", { consent: true, lang, messages: next.slice(-12).map((m) => ({ role: m.role, content: m.content })), context });
      dispatch({ type: "chat", messages: [...next, { role: "assistant", content: r.reply.answer, meta: { confidence: r.reply.confidence, basis: r.reply.basis, needsOfficialCheck: r.reply.needsOfficialCheck } }] });
    } catch (x) { setErr(x instanceof ApiError ? x.message : "Something went wrong."); } finally { setBusy(false); }
  }
  return (
    <div>
      <PageHeader title={tr("Farming assistant", "खेती सहायक")} intro={tr("Ask in Hindi or English. The assistant is an AI (Google Gemini). It does not know today's weather, prices or scheme rules unless this app sends them, and it can be wrong.", "हिंदी या अंग्रेज़ी में पूछें। सहायक एक AI (Google Gemini) है। जब तक ऐप न भेजे, यह आज का मौसम, भाव या योजना के नियम नहीं जानता, और गलत हो सकता है।")} actions={state.chat.length > 0 ? <Button variant="secondary" onClick={() => dispatch({ type: "chat", messages: [] })}>{tr("Clear chat", "चैट साफ़ करें")}</Button> : undefined} />
      {!consent ? (
        <Panel>
          <h2 className="text-lg font-bold text-forest">{tr("Before you chat", "चैट से पहले")}</h2>
          <p className="mt-2 text-sm">{tr("Your messages, and the farm, weather and price details you choose to include, are sent to Google Gemini to write a reply. They are not stored by KrishiMitra. Do not type phone numbers, Aadhaar or bank details.", "आपके संदेश, और जो खेत, मौसम व भाव का ब्योरा आप शामिल करें, जवाब लिखने के लिए Google Gemini को भेजे जाते हैं। कृषिमित्र इन्हें सहेजता नहीं। फ़ोन नंबर, आधार या बैंक विवरण न लिखें।")}</p>
          <Button className="mt-4" onClick={() => dispatch({ type: "settings", patch: { consentAi: true } })}>{tr("I understand, enable the assistant", "मैं समझता हूँ, सहायक चालू करें")}</Button>
        </Panel>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="min-h-64 space-y-4 rounded-xl border border-line bg-surface p-4" aria-live="polite" aria-label={tr("Conversation", "बातचीत")}>
            {state.chat.length === 0 && <div><p className="mb-3 text-sm text-muted">{tr("Try a question:", "कोई सवाल आज़माएँ:")}</p><div className="flex flex-wrap gap-2">{SUGGEST.map(([en, hi]) => <Button key={en} variant="secondary" onClick={() => void send(tr(en, hi))}>{tr(en, hi)}</Button>)}</div></div>}
            {state.chat.map((m, i) => (
              <div key={i} className={m.role === "user" ? "ml-auto max-w-[85%] rounded-xl bg-forest p-3 text-white" : "max-w-[92%] rounded-xl bg-leaf-wash p-3"}>
                <p className="whitespace-pre-wrap text-sm leading-relaxed">{m.content}</p>
                {m.meta && (
                  <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-line/60 pt-2">
                    {m.meta.confidence && CONF[m.meta.confidence] && <Badge tone={CONF[m.meta.confidence][2]}>{tr(CONF[m.meta.confidence][0], CONF[m.meta.confidence][1])}</Badge>}
                    {m.meta.basis?.map((b) => <Badge key={b} tone="info">{BASIS[b] ? tr(BASIS[b][0], BASIS[b][1]) : b}</Badge>)}
                    {m.meta.needsOfficialCheck && <Badge tone="watch">{tr("Check with KVK / official source", "KVK / आधिकारिक स्रोत से जाँचें")}</Badge>}
                  </div>)}
              </div>))}
            {busy && <p role="status" className="text-sm text-muted">{tr("Thinking…", "सोच रहा है…")}</p>}
            <div ref={end} />
          </div>
          {err && <Notice tone="bad" title={tr("The assistant could not answer", "सहायक जवाब नहीं दे सका")}>{err}</Notice>}
          <Check checked={useCtx} onChange={(e) => setUseCtx(e.target.checked)} label={tr("Include my farm profile, loaded weather and loaded prices in the question", "सवाल में मेरी खेत प्रोफ़ाइल, लोड किया मौसम और भाव शामिल करें")} />
          <form onSubmit={(e) => { e.preventDefault(); void send(text); }} className="flex items-end gap-2">
            <div className="flex-1"><label htmlFor="q" className="sr-only">{tr("Your question", "आपका सवाल")}</label><Textarea id="q" rows={2} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} placeholder={tr("Type your question", "अपना सवाल लिखें")} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(text); } }} /></div>
            <Button type="submit" busy={busy} aria-label={tr("Send", "भेजें")}><Send className="size-4" aria-hidden /></Button>
          </form>
          <p className="text-xs text-muted">{tr("For pesticide doses, use the product label or your KVK. Kisan Call Centre: 1800-180-1551.", "कीटनाशक की मात्रा के लिए उत्पाद का लेबल या अपना KVK देखें। किसान कॉल सेंटर: 1800-180-1551।")}</p>
        </div>)}
    </div>
  );
}
