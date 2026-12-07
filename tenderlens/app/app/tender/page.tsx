"use client";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, RotateCw, Download } from "lucide-react";
import { api, downloadFrom, type DocFull } from "@/lib/client/api";
import type { CompanyProfile } from "@/lib/core/types";
import { collectDeadlines } from "@/lib/core/deadlines";
import { reanalyse, friendlyError } from "@/lib/client/pipeline";
import { getPrefs } from "@/lib/client/storage";
import { EvidenceProvider } from "@/components/evidence";
import { Busy, ErrorBox, Notice, Progress, useNow, useToast } from "@/components/ui";
import { DeadlineBadge } from "@/components/tender-bits";
import { Overview } from "@/components/tender/overview";
import { Eligibility } from "@/components/tender/eligibility";
import { BidDecision } from "@/components/tender/bid";
import { Checklist, useChecklist } from "@/components/tender/checklist";
import { Assistant } from "@/components/tender/assistant";
import { ReportTab } from "@/components/tender/report-tab";
import { DeadlineView } from "@/components/deadline-view";
import { formatRupees } from "@/lib/core/money";

const TABS = ["Overview", "Eligibility", "Bid decision", "Checklist", "Deadlines", "Assistant", "Report"] as const;
type Tab = (typeof TABS)[number];

function Workspace({ id }: { id: string }) {
  const toast = useToast();
  const [doc, setDoc] = useState<DocFull | null>(null);
  const [err, setErr] = useState("");
  const [profile, setProfile] = useState<CompanyProfile | null>(null);
  const [tab, setTab] = useState<Tab>("Overview");
  const [busy, setBusy] = useState<{ pct: number; label: string } | null>(null);
  const now = useNow();

  useEffect(() => {
    let live = true;
    api.getDoc(id).then((d) => live && setDoc(d)).catch((e: Error) => live && setErr(e.message));
    api.getProfile().then((p) => live && setProfile(p)).catch(() => undefined);
    const h = decodeURIComponent(location.hash.slice(1)) as Tab; if (TABS.includes(h)) setTab(h);
    return () => { live = false; };
  }, [id]);
  const go = (t: Tab) => { setTab(t); history.replaceState(null, "", `#${encodeURIComponent(t)}`); };

  const ck = useChecklist((doc ?? { id, analysis: null, kind: "pdf" }) as DocFull);
  const dls = useMemo(() => (doc?.analysis ? collectDeadlines([{ id: doc.id, title: doc.title || doc.name, analysis: doc.analysis }], now) : []), [doc, now]);

  if (err) return <div className="page"><Link href="/app/library/" className="btn btn-sm mb-5"><ArrowLeft size={14} /> Library</Link><ErrorBox message={err} /></div>;
  if (!doc) return <div className="page"><Busy label="Loading tender" /></div>;

  const rerun = async () => {
    setBusy({ pct: 5, label: "Starting" });
    try { setDoc(await reanalyse(doc.id, doc.name, doc.kind, getPrefs().aiEnabled && getPrefs().aiConsent, (p) => setBusy(p))); toast("Analysis updated", "ok"); } catch (e) { toast(friendlyError(e), "err"); } finally { setBusy(null); }
  };

  return (
    <EvidenceProvider>
      <div className="page">
        <Link href="/app/library/" className="btn btn-ghost btn-sm mb-4 -ml-3"><ArrowLeft size={14} /> Library</Link>
        <header className="grid gap-3 mb-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="grid gap-1.5 min-w-0"><h1 className="text-[1.7rem] md:text-[2rem] break-words">{doc.title || doc.name}</h1>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 t2 text-sm">{doc.authority && <span>{doc.authority}</span>}{doc.referenceNo && <span>Ref {doc.referenceNo}</span>}<span>{doc.estValue ? formatRupees(doc.estValue) : "Value not specified"}</span><span>{doc.pageCount} {doc.kind === "pdf" ? "pages" : "parts"}</span><DeadlineBadge iso={doc.deadline} now={now} /></div></div>
            <div className="flex flex-wrap gap-2"><button className="btn btn-sm" onClick={() => void downloadFrom(`/documents/${doc.id}/file`, doc.name).catch((e: Error) => toast(e.message, "err"))}><Download size={14} /> Original</button><button className="btn btn-sm" disabled={!!busy} onClick={rerun}><RotateCw size={14} /> Reanalyse</button></div>
          </div>
          {busy && <div className="grid gap-1"><Progress pct={busy.pct} label="Reanalysing" /><span className="hint">{busy.label}</span></div>}
        </header>

        {!doc.analysis ? (
          <div className="grid gap-4"><Notice tone="warn">This tender was uploaded but has not been analysed.</Notice><div><button className="btn btn-primary" onClick={rerun} disabled={!!busy}>Analyse now</button></div></div>
        ) : (
          <>
            <div className="tabs mb-6" role="tablist" aria-label="Tender sections">
              {TABS.map((t) => <button key={t} role="tab" id={`tab-${t}`} aria-selected={tab === t} aria-controls="panel" className="tab" onClick={() => go(t)}>{t}{t === "Deadlines" && dls.length ? ` (${dls.length})` : ""}</button>)}
            </div>
            <div id="panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="rise" key={tab}>
              {tab === "Overview" && <Overview doc={doc} onChange={setDoc} />}
              {tab === "Eligibility" && <Eligibility doc={doc} profile={profile} onProfile={setProfile} />}
              {tab === "Bid decision" && <BidDecision doc={doc} profile={profile} checklist={ck.items} />}
              {tab === "Checklist" && <Checklist doc={doc} ck={ck} />}
              {tab === "Deadlines" && <DeadlineView items={dls} />}
              {tab === "Assistant" && <Assistant doc={doc} />}
              {tab === "Report" && <ReportTab doc={doc} profile={profile} checklist={ck.items} onChange={setDoc} />}
            </div>
          </>
        )}
      </div>
    </EvidenceProvider>
  );
}

function Inner() {
  const id = useSearchParams().get("id");
  if (!id) return <div className="page"><ErrorBox message="No tender was chosen. Open one from the library." /></div>;
  return <Workspace id={id} />;
}
export default function TenderPage() { return <Suspense fallback={<div className="page"><Busy /></div>}><Inner /></Suspense>; }
