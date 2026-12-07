"use client";
import { useEffect, useState } from "react";
import { Copy, Download, FileText } from "lucide-react";
import { useStore } from "../../../../lib/client/store";
import { postJson, ApiError } from "../../../../lib/client/api";
import { downloadBlob } from "../../../../lib/client/download";
import { Button, Empty, Field, Input, LinkButton, Notice, PageHeader, Section, StatusBadge, Textarea, useServerResult } from "../../../../components/ui";
import type { VerificationResult } from "../../../../lib/schema";

export default function ComplaintPage() {
  const { activeBill: bill, activeTariff, state } = useStore();
  const { data } = useServerResult<{ verification: VerificationResult }>("/api/bills/verify", bill ? { bill, tariff: activeTariff, tolerance: state.settings.tolerance } : null, [bill, activeTariff, state.settings.tolerance]);
  const [picked, setPicked] = useState<string[] | null>(null);
  const [who, setWho] = useState({ name: "", address: "", contact: "" });
  const [provider, setProvider] = useState("");
  const [body, setBody] = useState("");
  const [subject, setSubject] = useState("");
  const [err, setErr] = useState("");
  const [copied, setCopied] = useState(false);
  const flagged = data?.verification.findings.filter((f) => ["verified_discrepancy", "potential_anomaly", "unverified_tariff_discrepancy"].includes(f.status)) ?? [];
  useEffect(() => { if (picked === null && data) setPicked(flagged.map((f) => f.id)); }, [data]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!state.hydrated) return <PageHeader title="Complaint draft" />;
  if (!bill) return (<><PageHeader title="Complaint draft" /><Empty title="No bill loaded" action={<LinkButton href="/app/upload/">Upload a bill</LinkButton>}>Load a bill to draft a request for review.</Empty></>);

  async function generate() {
    setErr("");
    try {
      const r = await postJson("/api/complaints/generate", { bill, tariff: activeTariff, includeIds: picked ?? [], providerName: provider || undefined, complainant: who });
      setBody(r.complaint.body);
      setSubject(r.complaint.subject);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "Could not draft the letter.");
    }
  }
  async function pdf() {
    const { complaintPdf } = await import("../../../../lib/report/pdf");
    downloadBlob("billsage-request-for-review.pdf", (await complaintPdf(subject, body)) as BlobPart, "application/pdf");
  }

  return (
    <>
      <PageHeader title="Complaint draft" intro="A written request asking your provider to explain or correct points on your bill. BillSage drafts it; you edit it and send it yourself. Nothing is submitted for you." />
      <Notice tone="info" title="How it is worded">The draft asks for a review and an explanation. It never says your provider overcharged you, because BillSage can show that numbers do not add up, not why.</Notice>
      <div className="mt-8 grid gap-10 lg:grid-cols-2">
        <div>
          <Section title="1. Choose what to raise">
            {flagged.length === 0 ? <p className="text-sm text-muted">No check found a problem. You can still ask for a detailed breakup of the bill.</p> : (
              <ul className="space-y-3">{flagged.map((f) => (
                <li key={f.id}><label className="flex items-start gap-3"><input type="checkbox" className="mt-1 size-5" checked={picked?.includes(f.id) ?? false} onChange={(e) => setPicked((p) => (e.target.checked ? [...(p ?? []), f.id] : (p ?? []).filter((x) => x !== f.id)))} /><span><span className="font-medium">{f.title}</span> <StatusBadge status={f.status} /><span className="mt-1 block text-sm text-muted">{f.message}</span></span></label></li>
              ))}</ul>
            )}
          </Section>
          <Section title="2. Your details">
            <div className="grid gap-3">
              <Field label="Provider or office"><Input value={provider} onChange={(e) => setProvider(e.target.value)} placeholder={bill.provider ?? "The billing department"} /></Field>
              <Field label="Your name"><Input value={who.name} onChange={(e) => setWho({ ...who, name: e.target.value })} /></Field>
              <Field label="Address"><Textarea value={who.address} onChange={(e) => setWho({ ...who, address: e.target.value })} className="min-h-20" /></Field>
              <Field label="Phone or email"><Input value={who.contact} onChange={(e) => setWho({ ...who, contact: e.target.value })} /></Field>
            </div>
            <Button className="mt-4" onClick={generate}><FileText className="size-4" /> Draft the letter</Button>
            {err && <p role="alert" className="mt-2 text-sm font-medium text-bad">{err}</p>}
          </Section>
        </div>
        <div>
          <Section title="3. Edit and send">
            {body ? (
              <>
                <Field label="Subject"><Input value={subject} onChange={(e) => setSubject(e.target.value)} /></Field>
                <div className="mt-3"><Field label="Letter (editable)"><Textarea value={body} onChange={(e) => setBody(e.target.value)} className="min-h-[26rem] font-mono text-[13px] leading-relaxed" /></Field></div>
                <div className="mt-4 flex flex-wrap gap-3">
                  <Button variant="secondary" onClick={async () => { await navigator.clipboard.writeText(`Subject: ${subject}\n\n${body}`); setCopied(true); setTimeout(() => setCopied(false), 2000); }}><Copy className="size-4" /> {copied ? "Copied" : "Copy text"}</Button>
                  <Button variant="secondary" onClick={() => downloadBlob("billsage-request-for-review.txt", `Subject: ${subject}\n\n${body}`, "text/plain")}><Download className="size-4" /> Download .txt</Button>
                  <Button variant="secondary" onClick={pdf}><Download className="size-4" /> Download PDF</Button>
                </div>
                <p className="mt-3 text-sm text-muted">Attach a copy of the bill. If your provider does not respond, your state electricity regulator or consumer forum may be the next step. Check their current process first.</p>
              </>
            ) : <p className="text-sm text-muted">Your draft appears here once you choose "Draft the letter".</p>}
          </Section>
        </div>
      </div>
    </>
  );
}
