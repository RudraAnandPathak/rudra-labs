"use client";
import { useState } from "react";
import { Download, Plus, Trash2 } from "lucide-react";
import { Badge, Button, Empty, Field, Input, Notice, PageHeader, Panel, Select, Textarea } from "../../../components/ui";
import { ServicePicker } from "../../../components/service";
import { useI18n, useStore } from "../../../lib/client/store";
import { SERVICE_BY_ID } from "../../../lib/data";
import { STATUS_LABEL, type ApplicationRecord, type ApplicationStatus } from "../../../lib/engine/types";
import { applicationReport } from "../../../lib/engine/reportdoc";
import { renderPdf } from "../../../lib/client/pdfdoc";
import { downloadBlob } from "../../../lib/client/download";
import { postJson, ApiError } from "../../../lib/client/api";

const today = () => new Date().toISOString().slice(0, 10);

export default function Tracker() {
  const { tr, t, lang } = useI18n();
  const { state, dispatch } = useStore();
  const [f, setF] = useState({ title: "", serviceId: "", referenceNo: "", status: "planning" as ApplicationStatus, submittedOn: "", expectedBy: "", notes: "" });
  const [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const add = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(""); setBusy(true);
    try {
      const body = { title: f.title || (f.serviceId ? t(SERVICE_BY_ID[f.serviceId].name) : ""), serviceId: f.serviceId || null, referenceNo: f.referenceNo || undefined, status: f.status, submittedOn: f.submittedOn || undefined, expectedBy: f.expectedBy || undefined, notes: f.notes };
      const r = await postJson<{ record: ApplicationRecord }>("/api/applications/save", body);
      dispatch({ type: "saveApp", record: r.record }); setF({ title: "", serviceId: "", referenceNo: "", status: "planning", submittedOn: "", expectedBy: "", notes: "" });
    } catch (x) { setErr(x instanceof ApiError ? x.message.replace(/^[a-zA-Z.]+: /, "") : tr("Something went wrong.", "कुछ गलत हुआ।")); } finally { setBusy(false); }
  };
  const update = (r: ApplicationRecord, patch: Partial<ApplicationRecord>) => dispatch({ type: "saveApp", record: { ...r, ...patch } });
  const logStatus = (r: ApplicationRecord, status: ApplicationStatus) => update(r, { status, timeline: [...r.timeline, { id: crypto.randomUUID(), date: today(), label: `${STATUS_LABEL[status].en} / ${STATUS_LABEL[status].hi}` }] });
  const pdf = async (r: ApplicationRecord) => downloadBlob(`application-${r.id.slice(0, 8)}.pdf`, (await renderPdf(applicationReport(r, lang, today()), lang)) as BlobPart, "application/pdf");
  return (
    <>
      <PageHeader title={tr("My applications", "मेरे आवेदन")} intro={tr("A notebook for applications you filed yourself. You record the status; CivicResolve does not check any portal, so nothing here is a live status.", "आपके स्वयं दाखिल आवेदनों की नोटबुक। स्थिति आप दर्ज करते हैं; सिविकरिज़ॉल्व किसी पोर्टल की जाँच नहीं करता, इसलिए यहाँ कुछ भी लाइव स्थिति नहीं है।")} />
      <div className="grid gap-8 lg:grid-cols-[22rem_1fr]">
        <form onSubmit={add} className="space-y-3 self-start rounded-xl border border-line bg-white p-5">
          <h2 className="font-extrabold text-navy">{tr("Add an application", "आवेदन जोड़ें")}</h2>
          <ServicePicker value={f.serviceId} onChange={(v) => setF((o) => ({ ...o, serviceId: v }))} label={tr("Service (optional)", "सेवा (वैकल्पिक)")} />
          <Field label={tr("Title", "शीर्षक")}><Input value={f.title} onChange={(e) => setF((o) => ({ ...o, title: e.target.value }))} placeholder={tr("e.g. Income certificate for my son", "जैसे: बेटे का आय प्रमाण पत्र")} /></Field>
          <Field label={tr("Reference / acknowledgement number", "संदर्भ / पावती संख्या")}><Input value={f.referenceNo} onChange={(e) => setF((o) => ({ ...o, referenceNo: e.target.value }))} /></Field>
          <Field label={tr("Status", "स्थिति")}><Select value={f.status} onChange={(e) => setF((o) => ({ ...o, status: e.target.value as ApplicationStatus }))}>{(Object.keys(STATUS_LABEL) as ApplicationStatus[]).map((k) => <option key={k} value={k}>{t(STATUS_LABEL[k])}</option>)}</Select></Field>
          <Field label={tr("Date you submitted", "जमा करने की तिथि")}><Input type="date" value={f.submittedOn} onChange={(e) => setF((o) => ({ ...o, submittedOn: e.target.value }))} /></Field>
          <Field label={tr("Date you expect a result", "परिणाम की अपेक्षित तिथि")}><Input type="date" value={f.expectedBy} onChange={(e) => setF((o) => ({ ...o, expectedBy: e.target.value }))} /></Field>
          <Field label={tr("Notes", "टिप्पणियाँ")}><Textarea value={f.notes} onChange={(e) => setF((o) => ({ ...o, notes: e.target.value }))} className="min-h-20" /></Field>
          {err && <p role="alert" className="text-sm font-semibold text-bad">{err}</p>}
          <Button type="submit" busy={busy}><Plus className="size-4" aria-hidden />{tr("Save application", "आवेदन सहेजें")}</Button>
        </form>
        <div>
          {state.applications.length === 0 ? <Empty title={tr("No applications yet", "अभी कोई आवेदन नहीं")}>{tr("Add one when you start. Everything stays on this device; export a backup from Settings.", "शुरू करते समय एक जोड़ें। सब कुछ इसी डिवाइस पर रहता है; सेटिंग से बैकअप निकालें।")}</Empty> : (
            <ul className="space-y-4">
              {state.applications.map((r) => (
                <li key={r.id}><Panel>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div><h2 className="text-lg font-extrabold text-navy">{r.title}</h2>{r.serviceId && SERVICE_BY_ID[r.serviceId] && <p className="text-sm text-muted">{t(SERVICE_BY_ID[r.serviceId].name)}</p>}</div>
                    <Badge tone={r.status === "approved" ? "good" : r.status === "rejected" ? "bad" : "info"}>{t(STATUS_LABEL[r.status])}</Badge>
                  </div>
                  <dl className="num mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                    {r.referenceNo && <><dt className="text-muted">{tr("Reference", "संदर्भ")}</dt><dd className="font-semibold">{r.referenceNo}</dd></>}
                    {r.submittedOn && <><dt className="text-muted">{tr("Submitted", "जमा")}</dt><dd>{r.submittedOn}</dd></>}
                    {r.expectedBy && <><dt className="text-muted">{tr("Expected by", "अपेक्षित")}</dt><dd>{r.expectedBy}</dd></>}
                  </dl>
                  {r.notes && <p className="mt-2 whitespace-pre-wrap text-[15px]">{r.notes}</p>}
                  {r.timeline.length > 0 && <ol className="mt-3 space-y-1 border-l-2 border-line pl-3 text-sm">{r.timeline.map((x) => <li key={x.id}><span className="num text-muted">{x.date}</span> {x.label}</li>)}</ol>}
                  <div className="mt-4 flex flex-wrap items-end gap-2">
                    <label className="text-sm font-semibold">{tr("Update status", "स्थिति बदलें")}<Select value={r.status} onChange={(e) => logStatus(r, e.target.value as ApplicationStatus)} className="mt-1">{(Object.keys(STATUS_LABEL) as ApplicationStatus[]).map((k) => <option key={k} value={k}>{t(STATUS_LABEL[k])}</option>)}</Select></label>
                    <Button variant="secondary" onClick={() => pdf(r)}><Download className="size-4" aria-hidden />PDF</Button>
                    <Button variant="danger" onClick={() => { if (confirm(tr("Delete this application record from this device?", "इस आवेदन का रिकॉर्ड इस डिवाइस से हटाएँ?"))) dispatch({ type: "removeApp", id: r.id }); }}><Trash2 className="size-4" aria-hidden />{tr("Delete", "हटाएँ")}</Button>
                  </div>
                </Panel></li>
              ))}
            </ul>
          )}
          <div className="mt-6"><Notice title={tr("Why there is no live status", "लाइव स्थिति क्यों नहीं है")}>{tr("Government portals do not offer CivicResolve an official status feed, and we do not scrape them. Check your status on the official portal with your reference number.", "सरकारी पोर्टल सिविकरिज़ॉल्व को कोई आधिकारिक स्थिति फ़ीड नहीं देते, और हम उन्हें स्क्रैप नहीं करते। अपने संदर्भ नंबर से आधिकारिक पोर्टल पर स्थिति देखें।")}</Notice></div>
        </div>
      </div>
    </>
  );
}
