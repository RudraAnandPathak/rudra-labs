"use client";
import { useMemo, useState } from "react";
import { Copy, Download, ExternalLink, Phone } from "lucide-react";
import { Badge, Button, Field, Input, Notice, PageHeader, Panel, Select, Textarea } from "../../../components/ui";
import { Sources, T } from "../../../components/service";
import { useI18n } from "../../../lib/client/store";
import { GRIEVANCE_CATEGORIES } from "../../../lib/data";
import { classifyGrievance, generateComplaint, type Complaint } from "../../../lib/engine/grievance";
import { complaintReport } from "../../../lib/engine/reportdoc";
import { renderPdf } from "../../../lib/client/pdfdoc";
import { downloadBlob } from "../../../lib/client/download";
import { InputError } from "../../../lib/errors";

export default function Grievance() {
  const { tr, lang } = useI18n();
  const [problem, setProblem] = useState(""), [cat, setCat] = useState("");
  const [f, setF] = useState({ name: "", address: "", district: "", accountOrRef: "", dateOfIssue: "", previousComplaint: "", desiredResolution: "" });
  const [c, setC] = useState<Complaint | null>(null), [edited, setEdited] = useState(""), [err, setErr] = useState(""), [note, setNote] = useState(""), [busy, setBusy] = useState(false);
  const cls = useMemo(() => (problem.trim().length >= 6 ? classifyGrievance(problem) : null), [problem]);
  const chosen = GRIEVANCE_CATEGORIES.find((g) => g.id === (cat || cls?.category.id));
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((o) => ({ ...o, [k]: e.target.value }));
  const make = () => {
    setErr(""); if (!chosen) return setErr(tr("Describe the problem first.", "पहले समस्या बताएँ।"));
    try { const r = generateComplaint({ categoryId: chosen.id, lang, description: problem, ...Object.fromEntries(Object.entries(f).filter(([, v]) => v.trim())) } as never); setC(r); setEdited(r.text); }
    catch (e) { setErr(e instanceof InputError ? e.message : (e as Error).message.replace(/^.*?: /, "")); }
  };
  const pdf = async () => { if (!c) return; setBusy(true); try { downloadBlob("complaint.pdf", (await renderPdf(complaintReport({ ...c, text: edited }, lang, new Date().toISOString().slice(0, 10)), lang)) as BlobPart, "application/pdf"); } catch { setErr(tr("The PDF could not be created.", "PDF नहीं बन सका।")); } finally { setBusy(false); } };
  return (
    <>
      <PageHeader title={tr("Grievance assistant", "शिकायत सहायक")} intro={tr("Describe the problem. CivicResolve suggests where to complain and drafts the letter from your own words. You send it yourself: nothing is submitted for you.", "समस्या बताएँ। सिविकरिज़ॉल्व सुझाता है कि शिकायत कहाँ करें और आपके ही शब्दों से पत्र बनाता है। आप इसे स्वयं भेजते हैं: आपकी ओर से कुछ जमा नहीं होता।")} />
      <div className="grid gap-8 lg:grid-cols-2">
        <div className="space-y-4">
          <Field label={tr("What is the problem?", "समस्या क्या है?")} hint={tr("A few clear sentences: what happened, where and since when.", "कुछ स्पष्ट वाक्य: क्या हुआ, कहाँ और कब से।")}><Textarea value={problem} onChange={(e) => { setProblem(e.target.value); setC(null); }} maxLength={2000} /></Field>
          {cls && (
            <Panel>
              <p className="text-sm font-bold text-muted">{tr("Suggested complaint type", "सुझाया गया शिकायत प्रकार")}</p>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-lg font-extrabold text-navy"><T v={cls.category.name} /><Badge tone={cls.confidence === "high" ? "good" : cls.confidence === "medium" ? "info" : "watch"}>{cls.confidence === "high" ? tr("Confident match", "पक्का मिलान") : cls.confidence === "medium" ? tr("Likely match", "संभावित मिलान") : tr("Low confidence: please check", "कम भरोसा: कृपया जाँचें")}</Badge></p>
              <div className="mt-3"><Field label={tr("Change the type if this is wrong", "गलत हो तो प्रकार बदलें")}><Select value={cat || cls.category.id} onChange={(e) => { setCat(e.target.value); setC(null); }}>{GRIEVANCE_CATEGORIES.map((g) => <option key={g.id} value={g.id}>{lang === "hi" ? g.name.hi : g.name.en}</option>)}</Select></Field></div>
            </Panel>
          )}
          <fieldset className="space-y-3 rounded-xl border border-line bg-white p-4">
            <legend className="px-1 text-sm font-bold text-navy">{tr("Details for the letter (all optional)", "पत्र के विवरण (सभी वैकल्पिक)")}</legend>
            <Field label={tr("Your name", "आपका नाम")}><Input value={f.name} onChange={set("name")} autoComplete="off" /></Field>
            <Field label={tr("Address", "पता")}><Input value={f.address} onChange={set("address")} autoComplete="off" /></Field>
            <Field label={tr("District", "ज़िला")}><Input value={f.district} onChange={set("district")} /></Field>
            <Field label={tr("Account, consumer or reference number", "खाता, उपभोक्ता या संदर्भ संख्या")}><Input value={f.accountOrRef} onChange={set("accountOrRef")} /></Field>
            <Field label={tr("Date the problem began", "समस्या कब शुरू हुई")}><Input value={f.dateOfIssue} onChange={set("dateOfIssue")} placeholder="e.g. 25 Nov 2026" /></Field>
            <Field label={tr("Earlier complaint number, if any", "पहले की शिकायत संख्या, यदि हो")}><Input value={f.previousComplaint} onChange={set("previousComplaint")} /></Field>
            <Field label={tr("What outcome do you want?", "आप क्या समाधान चाहते हैं?")}><Input value={f.desiredResolution} onChange={set("desiredResolution")} /></Field>
            <p className="text-xs text-muted">{tr("Do not enter Aadhaar, bank or password details. This stays in your browser.", "आधार, बैंक या पासवर्ड विवरण न भरें। यह आपके ब्राउज़र में ही रहता है।")}</p>
          </fieldset>
          {err && <p role="alert" className="text-sm font-semibold text-bad">{err}</p>}
          <Button onClick={make} disabled={problem.trim().length < 10}>{tr("Draft my complaint", "मेरी शिकायत का मसौदा बनाएँ")}</Button>
        </div>

        <div aria-live="polite">
          {!c && chosen && (
            <Panel>
              <h2 className="font-extrabold text-navy">{tr("Where this usually goes", "यह आमतौर पर कहाँ जाती है")}</h2>
              <p className="mt-2"><T v={chosen.authority} /></p>
              <p className="mt-2 text-sm text-muted">{tr("Draft the complaint to see channels, contacts and escalation.", "चैनल, संपर्क और अपील देखने के लिए शिकायत का मसौदा बनाएँ।")}</p>
            </Panel>
          )}
          {c && (
            <div className="space-y-4">
              <Panel>
                <h2 className="text-lg font-extrabold text-navy"><T v={c.authority} /></h2>
                {c.caveat && <div className="mt-3"><Notice tone="warn" title={tr("Check this route", "यह रास्ता जाँच लें")}><T v={c.caveat} /></Notice></div>}
                <h3 className="mt-4 text-sm font-bold text-muted">{tr("How to file", "कैसे दर्ज करें")}</h3>
                <ul className="mt-1 space-y-1.5">{c.channels.map((ch, i) => <li key={i} className="text-[15px]"><T v={ch.label} />{ch.url && <> · <a className="inline-flex items-center gap-1 font-bold text-royal-deep underline" href={ch.url} target="_blank" rel="noopener noreferrer">{tr("open", "खोलें")}<ExternalLink className="size-3.5" aria-hidden /></a></>}</li>)}</ul>
                {c.contacts.length > 0 && <ul className="mt-3 space-y-1">{c.contacts.map((k) => <li key={k.value} className="flex items-center gap-2 text-[15px]"><Phone className="size-4 text-royal" aria-hidden /><T v={k.label} />: <a className="num font-bold underline" href={`tel:${k.value.replace(/[^\d+]/g, "")}`}>{k.value}</a></li>)}</ul>}
                {c.escalation && <p className="mt-3 text-sm"><b>{tr("If not resolved:", "समाधान न हो तो:")}</b> <T v={c.escalation} /></p>}
              </Panel>
              <Panel>
                <label htmlFor="complaint-text" className="font-extrabold text-navy">{tr("Your complaint (edit freely)", "आपकी शिकायत (स्वतंत्र रूप से बदलें)")}</label>
                {c.missing.length > 0 && <p className="mt-1 text-sm text-warn">{tr("Still to fill in:", "अभी भरना बाकी:")} {c.missing.join(", ")}. {tr("Look for [square brackets].", "[चौकोर कोष्ठक] देखें।")}</p>}
                <textarea id="complaint-text" value={edited} onChange={(e) => setEdited(e.target.value)} className="mt-2 min-h-72 w-full rounded-lg border border-[#aab3c8] p-3 text-[15px] leading-relaxed" />
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button onClick={pdf} busy={busy}><Download className="size-4" aria-hidden />{tr("Download PDF", "PDF डाउनलोड करें")}</Button>
                  <Button variant="secondary" onClick={() => { navigator.clipboard?.writeText(edited).then(() => setNote(tr("Copied.", "कॉपी हो गया।")), () => setNote(tr("Copy is not available here. Select the text and copy it.", "यहाँ कॉपी उपलब्ध नहीं है। पाठ चुनकर कॉपी करें।"))); }}><Copy className="size-4" aria-hidden />{tr("Copy text", "पाठ कॉपी करें")}</Button>
                  <Button variant="ghost" onClick={() => downloadBlob("complaint.txt", edited, "text/plain;charset=utf-8")}>{tr("Download text", "टेक्स्ट डाउनलोड करें")}</Button>
                </div>
                {note && <p role="status" className="mt-2 text-sm text-muted">{note}</p>}
                {c.checklist.length > 0 && <><h3 className="mt-4 text-sm font-bold text-muted">{tr("Attach if you have them", "हो तो संलग्न करें")}</h3><ul className="list-disc pl-5 text-[15px]">{c.checklist.map((x, i) => <li key={i}><T v={x} /></li>)}</ul></>}
              </Panel>
              <Notice title={tr("Not submitted", "जमा नहीं किया गया")}>{tr("CivicResolve has not sent this anywhere. File it yourself through the channel above and keep the acknowledgement number.", "सिविकरिज़ॉल्व ने इसे कहीं नहीं भेजा। ऊपर के चैनल से स्वयं दर्ज करें और पावती संख्या रखें।")}</Notice>
              {chosen && <Sources ids={chosen.sources} />}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
