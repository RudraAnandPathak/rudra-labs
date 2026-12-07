"use client";
import { useState } from "react";
import { Sparkles, TriangleAlert } from "lucide-react";
import type { Analysis, Entry, TenderStatus } from "@/lib/core/types";
import { TENDER_STATUS_LABELS, FIELD_KEYS } from "@/lib/core/types";
import { formatDate } from "@/lib/core/dates";
import { formatRupees } from "@/lib/core/money";
import { api, type DocFull } from "@/lib/client/api";
import { getPrefs } from "@/lib/client/storage";
import { EvidenceTab } from "../evidence";
import { Notice, Spinner, useToast } from "../ui";
import { NotSpecified } from "../tender-bits";

const SEV = { high: "b-bad", medium: "b-warn", low: "b-info" } as const;

function EntryRow({ e }: { e: Entry }) {
  const money = e.amount !== undefined && !/₹|rs\.?|lakh|crore/i.test(e.text);
  return (
    <li className="grid gap-1.5 py-2.5 hairline first:border-0 first:pt-0">
      <div className="flex flex-wrap items-start gap-x-2 gap-y-1">
        <span className="break-words min-w-0">{e.text}</span>
        <EvidenceTab evidence={e.evidence} />
        {e.origin === "ai" && <span className="badge b-ai" title="Written by Gemini. Its supporting quote was found in your document.">AI-interpreted</span>}
      </div>
      <div className="flex flex-wrap gap-2 text-xs">
        {money && <span className="badge b-info">{formatRupees(e.amount!)}</span>}
        {e.pct !== undefined && <span className="badge b-info">{e.pct}%</span>}
        {e.iso && <span className="badge b-info">{formatDate(e.iso)}{e.hasTime ? "" : " (no time stated)"}</span>}
      </div>
    </li>
  );
}

export function Overview({ doc, onChange }: { doc: DocFull; onChange: (d: DocFull) => void }) {
  const toast = useToast();
  const a = doc.analysis as Analysis;
  const [notes, setNotes] = useState(doc.notes);
  const [savingNotes, setSavingNotes] = useState(false);
  const [sumBusy, setSumBusy] = useState(false);
  const prefs = typeof window === "undefined" ? null : getPrefs();
  const found = FIELD_KEYS.filter((k) => a.fields[k].entries.length).length;

  const summarise = async () => {
    setSumBusy(true);
    try { const s = await api.aiSummary(doc.id); onChange(await api.saveAnalysis(doc.id, { ...a, aiSummary: s })); toast("Summary added", "ok"); } catch (e) { toast((e as Error).message, "err"); } finally { setSumBusy(false); }
  };

  return (
    <div className="grid gap-6">
      {a.warnings.length > 0 && (
        <div className="grid gap-2">{a.warnings.map((w, i) => <Notice key={i} tone="warn">{w}</Notice>)}</div>
      )}

      <section className="grid gap-4 md:grid-cols-[1fr_320px]">
        <div className="card card-pad grid gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg">Summary</h2>
            <span className="hint">{found} of {FIELD_KEYS.length} details found · {a.mode === "rules+gemini" ? "rules + Gemini" : "rules only"}</span>
          </div>
          {a.aiSummary ? (
            <div className="grid gap-2"><p className="prose-narrow">{a.aiSummary.text}</p><div className="flex flex-wrap items-center gap-2 text-xs"><span className="badge b-ai">AI-written</span><span className="hint">Written from the extracted facts below, not from the raw document. Check the sources.</span></div></div>
          ) : (
            <div className="grid gap-2">
              <p className="t2">No AI summary yet. The details below are read directly from the document.</p>
              {prefs?.aiEnabled && prefs.aiConsent && <div><button className="btn btn-sm" onClick={summarise} disabled={sumBusy}>{sumBusy ? <Spinner /> : <Sparkles size={14} />} Write an AI summary</button></div>}
            </div>
          )}
        </div>
        <div className="card card-pad grid gap-3 content-start">
          <div className="field"><label htmlFor="st">Your status</label>
            <select id="st" className="input" value={doc.tenderStatus} onChange={async (e) => { try { onChange(await api.patchDoc(doc.id, { tenderStatus: e.target.value as TenderStatus })); } catch (er) { toast((er as Error).message, "err"); } }}>
              {Object.entries(TENDER_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select></div>
          <div className="field"><label htmlFor="nt">Notes</label><textarea id="nt" className="input" maxLength={10000} value={notes} onChange={(e) => setNotes(e.target.value)} />
            <button className="btn btn-sm justify-self-start" disabled={savingNotes || notes === doc.notes} onClick={async () => { setSavingNotes(true); try { onChange(await api.patchDoc(doc.id, { notes })); toast("Notes saved", "ok"); } catch (er) { toast((er as Error).message, "err"); } finally { setSavingNotes(false); } }}>Save notes</button></div>
        </div>
      </section>

      <section className="grid gap-3" aria-labelledby="fields">
        <h2 id="fields" className="text-lg">Extracted details</h2>
        <p className="hint prose-narrow">Amber tabs show the page each value came from. Select one to read the exact words. “Not specified” means the document does not state it, or TenderLens could not find it with confidence.</p>
        <div className="grid gap-4 md:grid-cols-2">
          {FIELD_KEYS.map((k) => {
            const f = a.fields[k];
            return (
              <div key={k} className="card card-pad grid gap-2 content-start">
                <h3 className="text-base">{f.label}</h3>
                {f.entries.length === 0 ? <NotSpecified /> : <ul className="list-none p-0 m-0 grid">{f.entries.slice(0, 8).map((e, i) => <EntryRow key={i} e={e} />)}{f.entries.length > 8 && <li className="hint pt-2">+ {f.entries.length - 8} more in the document</li>}</ul>}
              </div>
            );
          })}
        </div>
      </section>

      <section className="grid gap-3" aria-labelledby="risks">
        <h2 id="risks" className="text-lg flex items-center gap-2"><TriangleAlert size={18} style={{ color: "var(--warn)" }} /> Clauses to read carefully</h2>
        {a.risks.length === 0 ? <p className="mute">No clause matched the risk checks. That does not mean there are none. Read the full tender.</p> : (
          <div className="grid gap-3">{a.risks.map((r) => (
            <div key={r.id} className="card card-pad grid gap-2">
              <div className="flex flex-wrap items-center gap-2"><span className={`badge ${SEV[r.severity]}`}>{r.severity === "high" ? "High attention" : r.severity === "medium" ? "Medium attention" : "Low attention"}</span><h3 className="text-base">{r.title}</h3><EvidenceTab evidence={r.evidence} /></div>
              <p className="t2 text-sm">{r.interpretation}</p>
            </div>))}</div>
        )}
      </section>

      <section className="grid gap-3" aria-labelledby="reqs">
        <h2 id="reqs" className="text-lg">Eligibility clauses found ({a.requirements.length})</h2>
        {a.requirements.length === 0 ? <p className="mute">No eligibility clause was recognised. Check the qualification section of the tender yourself.</p> : (
          <div className="table-wrap"><table className="t"><thead><tr><th>Clause</th><th>Type</th><th>Strength</th><th>Source</th></tr></thead><tbody>
            {a.requirements.map((r) => <tr key={r.id}><td className="min-w-[260px]">{r.text}</td><td className="whitespace-nowrap">{r.label}</td><td><span className={`badge ${r.strength === "mandatory" ? "b-info" : ""}`}>{r.strength}</span></td><td><EvidenceTab evidence={r.evidence} /></td></tr>)}
          </tbody></table></div>
        )}
      </section>
      <p className="hint">Analysed {new Date(a.analysedAt).toLocaleString("en-IN")} · engine {a.engine}{doc.analysis?.mode === "rules+gemini" ? " + Gemini (verified)" : ""}</p>
    </div>
  );
}
